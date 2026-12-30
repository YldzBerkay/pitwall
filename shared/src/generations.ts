/**
 * People come and go. A driver may race until forty-two; from thirty-four on
 * it is the year on the road that decides how much the winter takes. Whoever
 * is about to stop says so before the season, so nobody loses a driver
 * overnight; in the winter they hang up the helmet, the
 * empty seat goes to somebody a step below, and four new ones arrive who are
 * weak today and may be the best in three years.
 */
import { SKILL_WEIGHT, driverWage, overall } from './economy';
import { fixSeats, seatDrivers, standings, teamList } from './league';
import { newsOf } from './news';
import { DRIVER_POOL, NEWCOMERS, lastName } from './people';
import type { Person } from './people';
import { between, clamp, mix, rng } from './rng';
import type { Rand } from './rng';
import { freeNumber, makeDriver, shuffled } from './roster';
import { SKILLS } from './types';
import type { Driver, League, SkillKey, TeamKey } from './types';

export const NEWCOMERS_A_YEAR = 4;
/** So many drivers live around a league; the weakest without a team make room. */
export const PADDOCK = 44;

/** Nobody races a season older than this. */
export const LAST_AGE = 42;
/** Before this birthday nobody thinks of stopping. */
export const STOP_FROM = 38;
/** The winter in which a driver turns this old is the first that costs something. */
export const DECLINE_FROM = 34;

/**
 * How the year went, from -1 to 1: places gained on what the team was
 * expected to do. A driver without a race has nothing to show for it.
 */
export const yearOf = (d: Pick<Driver, 'stats'>): number => (d.stats.races < 3 ? -0.35 : clamp((d.stats.beat ?? 0) / d.stats.races / 6, -1, 1));
/** Speed goes first; what is experience stays much longer. */
const FADES: Record<SkillKey, number> = { pace: 1, start: 1.1, focus: 0.55, craft: 0.45, tyre: 0.4, wet: 0.35 };
/** What the coming winter takes from each skill. `age` is the age the driver turns. A strong year costs next to nothing, a poor one twice as much. */
export function winterDrop(d: Pick<Driver, 'age' | 'stats'>, age = d.age): Record<SkillKey, number> {
  const base = age < DECLINE_FROM ? 0 : 0.5 + (age - DECLINE_FROM) * 0.22;
  const k = base * clamp(1 - yearOf(d) * 1.1, 0.1, 2);
  return Object.fromEntries(SKILLS.map((s) => [s, k * FADES[s]])) as Record<SkillKey, number>;
}
/** The same for the page of a driver: how many points of strength the winter will take. */
export const winterCost = (d: Driver): number => { const x = winterDrop(d, d.age + 1); return Math.round(SKILLS.reduce((s, k) => s + x[k] * SKILL_WEIGHT[k], 0) * 10) / 10; };

/** How likely a driver says that this season is the last. Whoever keeps up goes on to forty-two. `level`: the weaker seats of the grid. */
export const lastChance = (age: number, strength: number, level: number): number => (age >= LAST_AGE ? 1 : age < STOP_FROM || strength >= level ? 0 : clamp(0.25 + (level - strength) * 0.08, 0, 0.9));

const waiting = (l: League): Driver[] => l.pool.filter((p): p is Driver => p.kind === 'driver');
const everybody = (l: League): Driver[] => [...teamList(l).flatMap((t) => t.drivers), ...waiting(l), ...l.market.filter((m) => m.seller === null).map((m) => m.person).filter((p): p is Driver => p.kind === 'driver')];
const drop = (l: League, d: Driver) => { l.pool = l.pool.filter((p) => p !== d); };

/** Before a season: who has decided that it is the last one. */
export function announceLast(l: League): void {
  const grid = teamList(l).flatMap((t) => seatDrivers(t)).map(overall).sort((a, b) => b - a);
  const level = grid[Math.min(15, grid.length - 1)] ?? 70;
  for (const d of everybody(l)) {
    if (rng(mix(l.seed, 'last', l.season, d.id))() < lastChance(d.age, overall(d), level)) d.last = true;
    else delete d.last;
    d.wage = driverWage(d);
  }
}

/** Once every new face has come, the families send the next ones: the same look, the same surname, a new first name. */
const FIRST = { m: ['Leo', 'Adam', 'Luca', 'Noah', 'Theo', 'Daniel', 'Elias', 'Milo', 'Aron', 'Samir'], f: ['Mia', 'Nora', 'Lea', 'Sara', 'Maya', 'Nina', 'Elena', 'Lara', 'Ada', 'Zoe'] } as const;
function nextFaces(l: League, r: Rand, n: number): { who: Person; id: string }[] {
  const born = new Set(l.born ?? []);
  const fresh = shuffled(rng(mix(l.seed, 'young')), NEWCOMERS).filter((p) => !born.has(p.face)).slice(0, n).map((who) => ({ who, id: who.face }));
  const used = new Set(everybody(l).map((d) => d.face));
  const names = new Set(everybody(l).map((d) => d.name));
  // Faces that can be eighteen: no beards, no grey. Family names that stand first (Baek Jin-ho) would come out wrong.
  const homes = shuffled(r, [...DRIVER_POOL, ...NEWCOMERS].filter((p) => p.age <= (p.sex === 'f' ? 30 : 26) && !used.has(p.face) && p.face !== 'd33' && !fresh.some((x) => x.id === p.face)));
  for (const p of homes) {
    if (fresh.length >= n) break;
    const first = shuffled(r, FIRST[p.sex]).find((x) => !names.has(`${x} ${lastName(p.name)}`));
    if (first) fresh.push({ who: { ...p, name: `${first} ${lastName(p.name)}`, age: 17 + Math.floor(r() * 3) }, id: `${p.face}-${l.season}` });
  }
  return fresh;
}

export interface Winter {
  /** Who has stopped, and which garage they left. */
  gone: { name: string; age: number; from: TeamKey | null }[];
  hired: { team: TeamKey; out: string; in: Driver }[];
  young: Driver[];
  /** Teamless ones who race somewhere else from now on. */
  away: string[];
}

/** The helmets that are hung up, before anybody gets a year older. */
export function retire(l: League): Pick<Winter, 'gone'> {
  const gone: Winter['gone'] = [];
  for (const t of teamList(l)) {
    for (const d of t.drivers.filter((x) => x.last)) gone.push({ name: d.name, age: d.age, from: t.key });
    t.drivers = t.drivers.filter((x) => !x.last);
  }
  for (const d of waiting(l).filter((x) => x.last)) {
    gone.push({ name: d.name, age: d.age, from: null });
    drop(l, d);
  }
  return { gone };
}

/** The new ones, and the seats that stand empty. `before`: how strong the ones were who left them. */
export function newBlood(l: League, r: Rand, gone: Winter['gone'], before: ReadonlyMap<string, number>, at: number): Winter {
  const grid = teamList(l).flatMap((t) => t.drivers).map(overall).sort((a, b) => b - a);
  const low = grid[Math.min(19, grid.length - 1)] ?? 70;
  const numbers = new Set(everybody(l).map((d) => d.no));
  const young = nextFaces(l, r, NEWCOMERS_A_YEAR).map(({ who, id }, i) => {
    const no = freeNumber(r, numbers);
    numbers.add(no);
    const d = makeDriver(r, who, clamp(Math.round(low - between(r, 1, 8)), 58, 80), no, 0, id);
    // One in every year may become a champion.
    if (i === 0) d.potential = Math.max(d.potential, Math.round(between(r, 90, 96)));
    d.rookie = l.season;
    l.pool.push(d);
    return d;
  });
  l.born = [...(l.born ?? []), ...young.map((d) => d.id)];

  const hired: Winter['hired'] = [];
  for (const t of standings(l)) {
    const left = gone.filter((g) => g.from === t.key);
    while (t.drivers.length < 2) {
      const out = left[hired.filter((h) => h.team === t.key).length];
      const want = (out ? before.get(out.name) ?? low : low) - 3;
      const all = waiting(l).filter((d) => !d.injured).sort((a, b) => overall(b) - overall(a));
      const d = all.find((x) => overall(x) <= want) ?? all[all.length - 1];
      if (!d) break;
      drop(l, d);
      Object.assign(d, { since: 0, wage: driverWage(d) });
      t.drivers.push(d);
      hired.push({ team: t.key, out: out?.name ?? '', in: d });
    }
    fixSeats(t);
    if (!t.userId) continue;
    // Whoever plays this team finds it on a hook in the first morning.
    for (const g of left) t.results.unshift({ id: `veda-${l.season}-${g.name}`, kind: 'retire', at, seen: false, name: g.name, ...(hired.find((h) => h.team === t.key && h.out === g.name) ? { next: hired.find((h) => h.team === t.key && h.out === g.name)!.in.name } : {}) });
  }

  // Without a team and without a future: they go first. A strong old hand still finds a seat.
  const use = (d: Driver) => Math.max(overall(d), d.potential - 4) - Math.max(0, d.age - 28) * 0.5;
  const away: string[] = [];
  const spare = waiting(l).filter((d) => d.rookie !== l.season).sort((a, b) => use(a) - use(b));
  while (everybody(l).length > PADDOCK && spare.length) {
    const d = spare.shift()!;
    drop(l, d);
    away.push(d.name);
  }
  return { gone, hired, young, away };
}

/** The whole winter of the drivers; `older` gives everybody a year. */
export function winterPeople(l: League, r: Rand, older: (d: Driver) => void, at: number): void {
  const before = new Map(teamList(l).flatMap((t) => t.drivers.map((d) => [d.name, overall(d)] as const)));
  const { gone } = retire(l);
  for (const d of everybody(l)) older(d);
  const w = newBlood(l, r, gone, before, at);
  announceLast(l);
  newsOf.winter(l, w, teamList(l).flatMap((t) => seatDrivers(t).filter((d) => d.last).map((d) => ({ name: d.name, team: t.key }))), at);
}
