/**
 * The edge of the rules: grey parts, the scrutineers who may find them, the
 * whispers of the paddock, and rivals who put money on a suspicion.
 *
 * A race result is never taken back: five minutes that were watched stay as
 * they were. What is found costs the part and money.
 */
import type { ActResult } from './act';
import { takeXp } from './car';
import { GREY_CHANCE, GREY_FINE, PROTEST_COST, PROTEST_REST, PROTEST_XP, pay } from './economy';
import { isTeam, roundNow, standings, teamList } from './league';
import { newsOf } from './news';
import { mix, rng } from './rng';
import { PARTS } from './types';
import type { League, PartKey, TeamKey, TeamState } from './types';

const no = (error: Extract<ActResult, { ok: false }>['error']): ActResult => ({ ok: false, error });

function caught(l: League, t: TeamState, part: PartKey, by: TeamState | null, at: number): void {
  const g = t.grey.find((x) => x.part === part)!;
  t.grey = t.grey.filter((x) => x !== g);
  takeXp(t.car, part, g.points);
  t.car[part].trust = Math.max(10, t.car[part].trust - 20);
  pay(t, at, roundNow(l).n, 'fine', -GREY_FINE, part);
  newsOf.caught(l, t, part, by, at);
}

/** After every race the scrutineers look at a few cars. */
export function scrutiny(l: League, round: number, at: number): void {
  for (const t of teamList(l)) {
    for (const g of t.grey.slice()) if (rng(mix(l.seed, 'scrutiny', l.season, round, t.key, g.part))() < GREY_CHANCE) caught(l, t, g.part, null, at);
    t.grey = t.grey.filter((g) => g.until > round);
  }
}

/** Every morning two names go round. When somebody really stands on the edge, one of the two is right. */
export function whispers(l: League, at: number): void {
  const r = rng(mix(l.seed, 'whisper', l.season, l.now));
  const real = teamList(l).flatMap((t) => t.grey.map((g) => ({ t, part: g.part })));
  if (!real.length && r() > 0.25) return;
  const one = real.length ? real[Math.floor(r() * real.length)] : null;
  const others = teamList(l).filter((t) => t !== one?.t && !t.grey.length);
  const pickOther = () => ({ t: others.splice(Math.floor(r() * others.length), 1)[0], part: PARTS[Math.floor(r() * PARTS.length)] });
  const two = one ? [one, pickOther()] : [pickOther(), pickOther()];
  if (two.some((x) => !x.t)) return;
  if (r() < 0.5) two.reverse();
  newsOf.whisper(l, two.map((x) => ({ team: x.t.key, part: x.part })), at);
}

/** One suspicion a race, and the same team only every third one. */
export function protest(l: League, t: TeamState, target: TeamKey, part: PartKey, at: number): ActResult {
  if (!isTeam(l, target)) return no('invalid');
  const o = l.teams[target];
  if (!o || o === t || !PARTS.includes(part)) return no('invalid');
  if (l.step !== 0) return no('late');
  const n = roundNow(l).n;
  if (t.protests.some((p) => p.round === n) || t.protests.some((p) => p.target === target && n - p.round < PROTEST_REST)) return no('limit');
  if (teamList(l).some((x) => x.protests.some((p) => p.round === n && p.target === target))) return no('busy');
  if (t.money < PROTEST_COST) return no('money');
  t.protests = [...t.protests.filter((p) => n - p.round < PROTEST_REST), { target, round: n }];
  pay(t, at, n, 'protest', -PROTEST_COST, target);
  if (!o.grey.some((g) => g.part === part)) {
    newsOf.cleared(l, t, o, part, at);
    return { ok: true };
  }
  caught(l, o, part, t, at);
  pay(t, at, n, 'protest', PROTEST_COST, target);
  if (t.userId) l.grants.push({ id: `${l.id}-${l.season}-${n}-${t.key}-itiraz`, userId: t.userId, at, kind: 'protest', jeton: 0, xp: PROTEST_XP, season: l.season, round: n, team: t.key, data: {} });
  return { ok: true };
}

/** A bot protests only when a neighbour in the table is being talked about. */
export function botSuspects(l: League, t: TeamState, at: number): void {
  const news = l.news.find((x) => x.kind === 'scrutiny' && x.round === roundNow(l).n && x.data);
  if (!news?.data) return;
  const r = rng(mix(l.seed, 'suspect', l.season, l.now, t.key));
  if (r() > 0.2) return;
  const table = standings(l);
  for (const s of news.data) if (s.team !== t.key && Math.abs(table.indexOf(l.teams[s.team]) - table.indexOf(t)) <= 1) return void protest(l, t, s.team, s.part, at);
}
