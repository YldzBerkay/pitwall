/** Everything the app asks about leagues. Times are the server's; the app never decides what the clock says. */
import {
  DAILY_MONEY, ERROR_TEXT, LEAGUE_ADS, act, actPaid, advance, canSkip, lapAt, liveOf, roundNow, setupWord, standingOf, teamList, viewOf,
  overall, seatDrivers,
} from '@pitwall/shared';
import type { Command, League } from '@pitwall/shared';
import { loadUser } from '../auth/userRepo.ts';
import type { User } from '../auth/userRepo.ts';
import { verifySession } from '../auth/jwt.ts';
import { query, withTransaction } from '../db/pool.ts';
import type { RequestContext, RouteResult, Router } from '../http/router.ts';
import { moveJeton } from '../store/wallet.ts';
import { LeagueError, joinByCode, leagueAds, leaveLeague, openLeague, openLeagues, quickJoin } from './service.ts';
import type { NewLeague } from './service.ts';
import { inLeague, memberTeam, readLeague, withLeague } from './store.ts';

const err = (status: number, error: string, text?: string): RouteResult => ({ status, body: { error, ...(text ? { text } : {}) } });
export const signedIn = (fn: (ctx: RequestContext, user: User) => Promise<RouteResult>) => async (ctx: RequestContext): Promise<RouteResult> => {
  const id = await verifySession(ctx.bearer);
  const user = id ? await loadUser(id) : null;
  return user ? fn(ctx, user) : err(401, 'unauthorized');
};
const str = (x: unknown): string => (typeof x === 'string' ? x : '');
const isId = (x: string): boolean => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(x);
const playerOf = (u: User) => ({ id: u.id, name: u.nicknameBase });

const TEXT: Record<string, string> = {
  no_slot: 'Garajların dolu. Bir takımı bırak ya da yeni garaj aç.', taken: 'Bu takımı az önce biri aldı.', member: 'Bu ligde zaten bir takımın var.', not_found: 'Böyle bir lig yok.', poor: 'Jetonun yetmiyor.', closed: 'Bu lig kapandı.', invalid: 'Bilgiler eksik ya da hatalı.', late: 'Bu ligde sezonun üçte biri geçti.',
};
const guard = async (fn: () => Promise<RouteResult>): Promise<RouteResult> => {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof LeagueError) return err(e.code === 'not_found' ? 404 : 409, e.code, TEXT[e.code]);
    throw e;
  }
};

/** One card on the home screen. */
export function cardOf(l: League, code: string, team: string, now: number) {
  const t = l.teams[team];
  const round = roundNow(l);
  return {
    id: l.id, code, name: l.config.name, isPrivate: l.config.isPrivate, team, phase: l.phase, step: l.step, season: l.season, round: round.n, rounds: l.rounds.length, track: round.track,
    practice: round.practice, qualiAt: round.qualiAt, raceAt: round.raceAt, endAt: round.endAt, nextSeasonAt: l.nextSeasonAt, position: standingOf(l, team), points: t.points, goal: t.goal, money: t.money,
    parcels: t.results.filter((r) => !r.seen).length, tasks: t.tasks.filter((x) => x !== 'paid').length, planned: t.plan.own, humans: teamList(l).filter((x) => x.userId).length, look: t.look ?? null,
    jobs: t.jobs.map((j) => ({ id: j.id, kind: j.kind, endsAt: j.endsAt })), lap: lapAt(l, now),
  };
}

export async function cardsFor(userId: string, now: number) {
  const { rows } = await query<{ league_id: string; team: string }>('select league_id, team from league_members where user_id = $1 order by joined_at', [userId]);
  const out = [];
  for (const m of rows) {
    const row = await readLeague(m.league_id, now);
    if (row && row.state.teams[m.team].userId === userId) out.push(cardOf(row.state, row.code, m.team, now));
  }
  return out;
}

const body = (l: League, code: string, team: string, userId: string, now: number) => ({ code, setup: setupWord(l, team), dailyMoney: DAILY_MONEY, view: viewOf(l, team, now, userId) });

/** Who is at the pit wall right now: the team asked for the live race a moment ago. */
const watching = new Map<string, Map<string, number>>();
const WATCH_MS = 13_000;
function watchers(id: string, team: string, now: number): string[] {
  let m = watching.get(id);
  if (!m) watching.set(id, (m = new Map()));
  m.set(team, now);
  for (const [k, at] of m) if (now - at > WATCH_MS) m.delete(k);
  if (watching.size > 2000) for (const [k, v] of watching) if ([...v.values()].every((at) => now - at > WATCH_MS)) watching.delete(k);
  return [...m.keys()];
}
let crowd: { at: number; body: { managers: number; leagues: number } } | null = null;

export function registerLeagueRoutes(router: Router): void {
  /** For the first screen, before anybody has signed in: how many real managers are on a grid. */
  router.get('/crowd', async () => {
    const now = Date.now();
    if (!crowd || now - crowd.at > 60_000) {
      const { rows } = await query<{ managers: number; leagues: number }>(`select coalesce(sum(humans), 0)::int as managers, count(*)::int as leagues from leagues where phase <> 'closed' and humans > 0`);
      crowd = { at: now, body: rows[0] };
    }
    return { status: 200, body: crowd.body };
  });

  router.get('/league', signedIn(async (ctx, user) => {
    const id = str(ctx.url.searchParams.get('id'));
    if (!isId(id)) return err(400, 'invalid');
    const now = Date.now();
    const team = await memberTeam(id, user.id);
    const row = team ? await readLeague(id, now) : null;
    if (!team || !row) return err(404, 'not_found', TEXT.not_found);
    return { status: 200, body: body(row.state, row.code, team, user.id, now) };
  }));

  router.post('/league/act', signedIn(async (ctx, user) => {
    const id = str(ctx.body.id);
    const cmd = ctx.body.cmd as Command | undefined;
    if (!isId(id) || !cmd || typeof cmd !== 'object' || typeof cmd.do !== 'string') return err(400, 'invalid');
    const team = await memberTeam(id, user.id);
    if (!team) return err(404, 'not_found', TEXT.not_found);
    const now = Date.now();
    const out = await withLeague(id, now, (l, row) => {
      if (l.teams[team].userId !== user.id) return err(404, 'not_found', TEXT.not_found);
      const res = act(l, team, cmd, now);
      return res.ok ? { status: 200, body: body(l, row.code, team, user.id, now) } : err(409, res.error, ERROR_TEXT[res.error]);
    });
    return out ?? err(404, 'not_found', TEXT.not_found);
  }));

  /** Shortens a wait for Jeton. The price is taken and the job ended in one transaction. */
  router.post('/league/skip', signedIn(async (ctx, user) => {
    const id = str(ctx.body.id);
    const job = str(ctx.body.job);
    const most = Number(ctx.body.price);
    const team = isId(id) ? await memberTeam(id, user.id) : null;
    if (!team) return err(404, 'not_found', TEXT.not_found);
    const now = Date.now();
    return withTransaction(async (client): Promise<RouteResult> => {
      const out = await inLeague(client, id, now, async (l, row): Promise<RouteResult> => {
        const can = canSkip(l, l.teams[team], job, now, false);
        if (!can.ok) return err(409, can.error, ERROR_TEXT[can.error]);
        // The app showed a price; time only makes it smaller. Never take more than was agreed.
        if (!(can.price! <= most)) return err(409, 'price', 'Fiyat değişti. Yeniden dene.');
        const paid = await moveJeton(client, user.id, -can.price!, 'skip', `${id}:${job}`);
        if (!paid.ok) return err(409, 'poor', TEXT.poor);
        actPaid(l, team, { do: 'skip', job }, now);
        advance(l, now);
        return { status: 200, body: { ...body(l, row.code, team, user.id, now), jeton: paid.jeton } };
      });
      return out ?? err(404, 'not_found', TEXT.not_found);
    });
  }));

  router.get('/league/live', signedIn(async (ctx, user) => {
    const id = str(ctx.url.searchParams.get('id'));
    const from = Math.max(0, Math.floor(Number(ctx.url.searchParams.get('from') ?? 0)) || 0);
    if (!isId(id)) return err(400, 'invalid');
    const now = Date.now();
    const team = await memberTeam(id, user.id);
    const row = team ? await readLeague(id, now) : null;
    if (!team || !row) return err(404, 'not_found', TEXT.not_found);
    const live = liveOf(row.state, now, from, team);
    return { status: 200, body: { live, step: row.state.step, round: roundNow(row.state).n, watching: live ? watchers(id, team, now) : [] } };
  }));

  router.post('/league/quick', signedIn((ctx, user) => guard(async () => ({ status: 200, body: await quickJoin(playerOf(user), str(ctx.body.team), Number(ctx.body.utcOffset), Date.now()) }))));

  /** The lobby's list. Open to everybody: a newcomer looks around before giving a name. */
  router.get('/league/open', async (ctx) => {
    const offset = Number(ctx.url.searchParams.get('utcOffset') ?? 180);
    if (!Number.isInteger(offset) || Math.abs(offset) > 840) return err(400, 'invalid', TEXT.invalid);
    return { status: 200, body: { leagues: await openLeagues(offset) } };
  });

  router.post('/league/create', signedIn((ctx, user) => guard(async () => ({ status: 201, body: await openLeague(playerOf(user), ctx.body as unknown as NewLeague & Record<string, unknown>, Date.now()) }))));

  /** Open to whoever has the code: the choice of a team comes before the name. */
  router.get('/league/peek', async (ctx) => {
    const { rows } = await query<{ id: string }>('select id from leagues where code = $1', [str(ctx.url.searchParams.get('code')).trim().toUpperCase()]);
    const row = rows[0] ? await readLeague(rows[0].id, Date.now()) : null;
    if (!row) return err(404, 'not_found', TEXT.not_found);
    const l = row.state;
    return {
      status: 200,
      body: {
        id: l.id, code: row.code, name: l.config.name, raceHour: l.config.raceHour, utcOffset: l.config.utcOffset, length: l.config.length, fair: l.config.fair, season: l.season, round: roundNow(l).n, rounds: l.rounds.length, phase: l.phase,
        raceAt: roundNow(l).raceAt, track: roundNow(l).track,
        teams: teamList(l).map((t) => ({ key: t.key, manager: t.manager, free: t.userId === null, expected: t.expected, goal: t.goal, position: standingOf(l, t.key), money: t.money, drivers: seatDrivers(t).map((d) => ({ name: d.name, face: d.face, overall: overall(d) })) })),
      },
    };
  });
  router.post('/league/join', signedIn((ctx, user) => guard(async () => ({ status: 200, body: await joinByCode(playerOf(user), str(ctx.body.code), str(ctx.body.team), Date.now()) }))));
  router.post('/league/leave', signedIn((ctx, user) => guard(async () => {
    if (!isId(str(ctx.body.id))) throw new LeagueError('not_found');
    await leaveLeague(user.id, str(ctx.body.id), Date.now());
    return { status: 200, body: {} };
  })));

  router.get('/league/ticket', signedIn(async (_ctx, user) => {
    const ads = await withTransaction((client) => leagueAds(client, user.id, Date.now()));
    return { status: 200, body: { ads: ads.length, of: LEAGUE_ADS } };
  }));
}
