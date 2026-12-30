/** Finding a seat, opening a league, leaving one. */
import { randomInt, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { LEAGUE_ADS, LEAGUE_ADS_HOURS, LEAGUE_PRICE, TEAM_KEYS, createLeague, join, leave, teamList } from '@pitwall/shared';
import type { League, LeagueLength, OpenLeague } from '@pitwall/shared';
import { query, withTransaction } from '../db/pool.ts';
import { moveJeton } from '../store/wallet.ts';
import { inLeague, insertLeague } from './store.ts';

export type ServiceError = 'no_slot' | 'taken' | 'member' | 'not_found' | 'poor' | 'closed' | 'invalid' | 'late';
export class LeagueError extends Error {
  readonly code: ServiceError;
  constructor(code: ServiceError) {
    super(code);
    this.code = code;
  }
}

/** A public seat may be taken until this share of the season is over. */
const OPEN_SHARE = 0.34;
const PUBLIC_HOUR = 21;

const code = (): string => {
  const letters = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
  return Array.from({ length: 6 }, () => letters[randomInt(letters.length)]).join('');
};
const NAMES = ['Gece Işıkları', 'Damalı', 'İlk Viraj', 'Kerb Kulübü', 'Son Tur', 'Yumuşak Hamur', 'Temiz Hava', 'Parc Ferme', 'Uzun Düzlük', 'Arka Kanat', 'Beş Işık', 'Slipstream', 'Mor Sektör', 'Undercut', 'Yağmur Lastiği', 'Grid Kızakları', 'Pit Tabelası', 'Şikan'];

async function slotFree(client: PoolClient, userId: string): Promise<void> {
  // The account row is locked first, so two joins at once cannot both see the last free slot.
  const { rows } = await client.query<{ slots: number }>('select slots from users where id = $1 for update', [userId]);
  const { rows: used } = await client.query<{ n: number }>('select count(*)::int as n from league_members where user_id = $1', [userId]);
  if (!rows[0] || used[0].n >= rows[0].slots) throw new LeagueError('no_slot');
}

async function sit(client: PoolClient, l: League, userId: string, name: string, team: string, now: number): Promise<void> {
  if (!TEAM_KEYS.includes(team)) throw new LeagueError('invalid');
  if (l.phase === 'closed') throw new LeagueError('closed');
  const mine = await client.query('select 1 from league_members where league_id = $1 and user_id = $2', [l.id, userId]);
  if (mine.rowCount) throw new LeagueError('member');
  if (!join(l, team, userId, name, now)) throw new LeagueError('taken');
}
const enrol = async (client: PoolClient, id: string, userId: string, team: string): Promise<void> => {
  await client.query('insert into league_members (league_id, user_id, team) values ($1, $2, $3)', [id, userId, team]);
  await client.query('insert into league_visits (user_id, league_id) values ($1, $2) on conflict do nothing', [userId, id]);
};

export interface Player { id: string; name: string }

/** The public leagues somebody may still walk into, the fullest first. Open to people without an account: no names in it, only how many. */
export async function openLeagues(utcOffset: number): Promise<OpenLeague[]> {
  const wish = (((PUBLIC_HOUR * 60 - utcOffset) % 1440) + 1440) % 1440;
  const { rows } = await query<{ code: string; name: string; humans: number; taken: string[]; round: number; rounds: number; next: { raceAt: number; track: string } | null; near: boolean }>(
    `select code, name, humans, taken, round, rounds, state->'rounds'->(round - 1) as next, least(abs(race_utc - $2), 1440 - abs(race_utc - $2)) <= 60 as near
       from leagues
      where phase = 'racing' and not is_private and season = 1 and round <= greatest(1, rounds * $1::float8) and humans < $3
      order by near desc, humans desc, round asc limit 24`,
    [OPEN_SHARE, wish, TEAM_KEYS.length],
  );
  return rows.filter((r) => r.next).map((r) => ({ code: r.code, name: r.name, humans: r.humans, free: TEAM_KEYS.filter((k) => !r.taken.includes(k)), round: r.round, rounds: r.rounds, raceAt: r.next!.raceAt, track: r.next!.track, near: r.near }));
}

/** The player picks a team; the server finds a league where it is free, with as many people as possible, or opens one. */
export async function quickJoin(player: Player, team: string, utcOffset: number, now: number): Promise<{ id: string; opened: boolean }> {
  if (!TEAM_KEYS.includes(team) || !Number.isInteger(utcOffset) || Math.abs(utcOffset) > 840) throw new LeagueError('invalid');
  return withTransaction(async (client) => {
    await slotFree(client, player.id);
    const wish = (((PUBLIC_HOUR * 60 - utcOffset) % 1440) + 1440) % 1440;
    const { rows } = await client.query<{ id: string }>(
      `select id from leagues l
        where phase = 'racing' and not is_private and season = 1 and round <= greatest(1, rounds * $1::float8) and not ($2 = any(taken))
          and least(abs(race_utc - $3), 1440 - abs(race_utc - $3)) <= 60
          and not exists (select 1 from league_members m where m.league_id = l.id and m.user_id = $4)
        order by humans desc, round asc limit 4`,
      [OPEN_SHARE, team, wish, player.id],
    );
    for (const { id } of rows) {
      const ok = await inLeague(client, id, now, async (l) => {
        if (l.phase !== 'racing' || l.teams[team].userId) return false;
        await sit(client, l, player.id, player.name, team, now);
        return true;
      });
      if (ok) {
        await enrol(client, id, player.id, team);
        return { id, opened: false };
      }
    }
    const l = createLeague({
      id: randomUUID(), seed: randomInt(2 ** 31), now, owner: null,
      config: { name: `${NAMES[randomInt(NAMES.length)]} ${randomInt(10, 99)}`, raceHour: PUBLIC_HOUR, utcOffset, length: 'normal', isPrivate: false, fair: false, language: 'tr' },
    });
    await sit(client, l, player.id, player.name, team, now);
    await insertLeague(client, l, code());
    await enrol(client, l.id, player.id, team);
    return { id: l.id, opened: true };
  });
}

export interface NewLeague { name: string; raceHour: number; utcOffset: number; length: LeagueLength; fair: boolean; team: string; pay: 'jeton' | 'ads' }

/** Ads watched for a league and not used yet. */
export async function leagueAds(client: PoolClient, userId: string, now: number): Promise<string[]> {
  const { rows } = await client.query<{ id: string }>(`select id from ad_views where user_id = $1 and placement = 'league' and done_at > $2 and used_at is null order by done_at limit $3`, [userId, new Date(now - LEAGUE_ADS_HOURS * 3_600_000), LEAGUE_ADS]);
  return rows.map((r) => r.id);
}

export async function openLeague(player: Player, input: NewLeague, now: number): Promise<{ id: string; code: string }> {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (name.length < 3 || name.length > 24 || !Number.isInteger(input.raceHour) || input.raceHour < 14 || input.raceHour > 23 || !Number.isInteger(input.utcOffset) || Math.abs(input.utcOffset) > 840 || !['sprint', 'normal', 'full'].includes(input.length)) throw new LeagueError('invalid');
  return withTransaction(async (client) => {
    await slotFree(client, player.id);
    const id = randomUUID();
    if (input.pay === 'ads') {
      const ads = await leagueAds(client, player.id, now);
      if (ads.length < LEAGUE_ADS) throw new LeagueError('poor');
      await client.query('update ad_views set used_at = now() where id = any($1)', [ads]);
    } else {
      const paid = await moveJeton(client, player.id, -LEAGUE_PRICE, 'league', id);
      if (!paid.ok) throw new LeagueError('poor');
    }
    const l = createLeague({ id, seed: randomInt(2 ** 31), now, owner: player.id, config: { name, raceHour: input.raceHour, utcOffset: input.utcOffset, length: input.length, isPrivate: true, fair: input.fair === true, language: 'tr' } });
    await sit(client, l, player.id, player.name, input.team, now);
    const c = code();
    await insertLeague(client, l, c);
    await enrol(client, id, player.id, input.team);
    return { id, code: c };
  });
}

export async function joinByCode(player: Player, by: string, team: string, now: number): Promise<{ id: string }> {
  return withTransaction(async (client) => {
    await slotFree(client, player.id);
    const { rows } = await client.query<{ id: string }>('select id from leagues where code = $1', [by.trim().toUpperCase()]);
    if (!rows[0]) throw new LeagueError('not_found');
    await inLeague(client, rows[0].id, now, (l) => sit(client, l, player.id, player.name, team, now));
    await enrol(client, rows[0].id, player.id, team);
    return { id: rows[0].id };
  });
}

const GONE = 'Eski patron';
/** Takes a name out of a league: the seat goes to a bot, and what was written about the person no longer names them. */
function forget(l: League, userId: string, now: number): void {
  const t = teamList(l).find((x) => x.userId === userId);
  const names = new Set<string>();
  if (t?.manager) names.add(t.manager);
  if (t) leave(l, t, now, 'left');
  for (const s of l.past) for (const c of s.constructors) if (c.userId === userId) { if (c.manager) names.add(c.manager); Object.assign(c, { userId: null, manager: GONE }); }
  const clean = (x: string) => [...names].reduce((s, n) => s.replaceAll(n, GONE), x);
  for (const n of l.news) Object.assign(n, { title: clean(n.title), body: n.body.map(clean) });
  l.grants = l.grants.filter((g) => g.userId !== userId);
  if (l.owner === userId) l.owner = null;
}
/** Deletes an account for good: seats, wallet, career, sign-ins. Purchases already made are lost with it; the app says so before it asks. */
export async function deleteAccount(userId: string, now: number): Promise<void> {
  await withTransaction(async (client) => {
    await client.query('select 1 from users where id = $1 for update', [userId]);
    // Also leagues this person has left: old tables still carry the name.
    const { rows } = await client.query<{ id: string }>('select league_id as id from league_visits where user_id = $1 order by league_id', [userId]);
    for (const { id } of rows) await inLeague(client, id, now, (l) => forget(l, userId, now));
    await client.query('delete from users where id = $1', [userId]);
  });
}

export async function leaveLeague(userId: string, id: string, now: number): Promise<void> {
  await withTransaction(async (client) => {
    const { rows } = await client.query<{ team: string }>('select team from league_members where league_id = $1 and user_id = $2', [id, userId]);
    if (!rows[0]) throw new LeagueError('not_found');
    await inLeague(client, id, now, (l) => leave(l, l.teams[rows[0].team], now, 'left'));
  });
}
