/**
 * The market lives through the day: every second hour from eight in the
 * morning to ten at night somebody new comes, whoever nobody wanted gets a
 * little cheaper, and after each race some move on. Waiting saves money and
 * risks the driver. Now and then somebody has a great year elsewhere and is
 * here for one evening only.
 */
import { HOUR, driverValue, overall, valueOfPerson } from './economy';
import { MAX_DRIVERS } from './act';
import { nextRand, seatDrivers } from './league';
import { between, clamp, mix, rng, round2 } from './rng';
import { SKILLS } from './types';
import type { Driver, League, Listing, Staff, TeamState } from './types';

export const MARKET_DRIVERS = 11;
export const MARKET_STAFF = 6;
/** League hours at which the market moves. */
export const MARKET_EVERY = 2;
export const MARKET_HOURS = [8, 10, 12, 14, 16, 18, 20, 22] as const;
/** What an unsold driver loses at each of them, and where it stops. */
const STEP = 0.975;
const FLOOR = 0.95;
/** Bots look at somebody new only after people have had the time to. */
export const HEAD_START = 2 * HOUR;

const hourOf = (l: Pick<League, 'config'>, at: number): number => (((Math.floor((at + l.config.utcOffset * 60_000) / HOUR) % 24) + 24) % 24);
export const isMarketHour = (l: Pick<League, 'config'>, at: number): boolean => (MARKET_HOURS as readonly number[]).includes(hourOf(l, at));
/** When it moves next: the first full hour after `now` that is one of its hours. */
export function nextMarket(l: Pick<League, 'config' | 'tick'>, now: number): number {
  let t = l.tick;
  while (t <= now) t += HOUR;
  while (!isMarketHour(l, t)) t += HOUR;
  return t;
}

const free = (l: League, kind: 'driver' | 'staff') => l.market.filter((m) => m.seller === null && m.person.kind === kind);

function put(l: League, person: Driver | Staff, at: number, ratio: number, stay: number, star?: true): void {
  const i = l.pool.indexOf(person);
  if (i >= 0) l.pool.splice(i, 1);
  if (person.kind === 'driver') Object.assign(person, { energy: 100, form: Math.round(between(nextRand(l), 42, 60)) });
  const value = valueOfPerson(person);
  const price = round2(Math.max(0.2, value * ratio));
  l.market.push({ id: `m${l.draws++}`, person, value, price, first: price, seller: null, at, until: l.now + stay, ...(star ? { star } : {}) });
}
/** Somebody from outside puts their name down. Who has just left waits a while before coming back. */
function arrive(l: League, kind: 'driver' | 'staff', at: number, aged = 0): boolean {
  const all = l.pool.filter((p) => p.kind === kind && !(p.kind === 'driver' && p.injured));
  if (!all.length) return false;
  const r = nextRand(l);
  const some = all.slice(0, Math.max(1, Math.ceil(all.length * 0.7)));
  // The later in the season, the better the names: the good ones have made theirs by then.
  const late = l.rounds.length ? l.now / l.rounds.length : 0;
  const weight = some.map((p) => Math.exp(((p.kind === 'driver' ? overall(p) : p.skill) - 70) * (0.05 + 0.09 * late)));
  let x = r() * weight.reduce((a, b) => a + b, 0);
  const person = some.find((_, i) => (x -= weight[i]) <= 0) ?? some[some.length - 1];
  put(l, person, at, Math.max(FLOOR, between(r, 1.08, 1.4) * STEP ** aged), 1 + Math.floor(r() * 3));
  return true;
}

/** A market with people of different days on it, for the first morning of a season. */
export function fillMarket(l: League, at: number): void {
  for (const [kind, want] of [['driver', MARKET_DRIVERS], ['staff', MARKET_STAFF]] as const) {
    for (let i = free(l, kind).length; i < want; i++) {
      const aged = 1 + ((i * 5) % 9);
      if (!arrive(l, kind, at - aged * 2 * HOUR, aged)) break;
    }
  }
}

/** After a race: whose time is up goes, and everybody who drives elsewhere has had a race too. */
export function leaveMarket(l: League): void {
  for (const m of l.market.filter((x) => x.seller === null && x.until <= l.now)) l.pool.push(m.person);
  l.market = l.market.filter((m) => m.seller !== null || m.until > l.now);
  for (const p of [...l.pool, ...free(l, 'driver').map((m) => m.person)]) if (p.kind === 'driver') learnElsewhere(l, p);
}
/** Whoever has room to grow grows in another series as well, about half as fast as with a coach here. */
function learnElsewhere(l: League, d: Driver): void {
  const gap = d.potential - overall(d);
  if (gap <= 0) return;
  const r = nextRand(l);
  const rate = gap * 0.03 * (d.age <= 22 ? 1.3 : d.age >= 31 ? 0.4 : 1);
  for (const k of SKILLS) {
    const sum = (d.growth[k] ?? 0) + rate * between(r, 0.5, 1.5);
    d.skills[k] = clamp(d.skills[k] + Math.floor(sum), 1, 99);
    d.growth[k] = round2(sum - Math.floor(sum));
  }
}

/** Every third race day, at an hour of its own, a driver who would strengthen most of the grid. */
const starHour = (l: League): number | null => {
  const r = rng(mix(l.seed, 'star', l.season, l.now));
  return l.now > 0 && (l.now + (l.seed % 3)) % 3 === 0 ? MARKET_HOURS[1 + Math.floor(r() * 5)] : null;
};
function star(l: League, at: number): void {
  const grid = Object.values(l.teams).flatMap((t) => seatDrivers(t).map(overall)).sort((a, b) => b - a);
  const goal = Math.round(between(nextRand(l), grid[13], grid[7]));
  const who = l.pool.filter((p): p is Driver => p.kind === 'driver' && !p.injured && p.age <= 36 && p.rookie !== l.season).sort((a, b) => b.potential - a.potential)[0];
  if (!who) return;
  const up = Math.max(0, goal - overall(who));
  for (const k of SKILLS) who.skills[k] = clamp(who.skills[k] + up, 1, 99);
  who.potential = clamp(Math.max(who.potential, overall(who) + 1), 1, 99);
  put(l, who, at, between(nextRand(l), 1.05, 1.2), 1, true);
}

/** One of the eight moments of the day. */
export function marketRound(l: League, at: number): void {
  for (const m of l.market) if (m.seller === null && at - m.at >= HOUR) m.price = round2(Math.max(0.2, Math.min(m.price, Math.max(m.value * FLOOR, m.price * STEP))));
  const hour = hourOf(l, at);
  const left = MARKET_HOURS.filter((h) => h >= hour).length;
  for (const [kind, want] of [['driver', MARKET_DRIVERS], ['staff', MARKET_STAFF]] as const) {
    const missing = want - free(l, kind).length;
    for (let i = 0; i < Math.ceil(missing / left); i++) if (!arrive(l, kind, at)) break;
  }
  if (starHour(l) === hour && !l.market.some((m) => m.star)) star(l, at);
}

/** How many other teams would be stronger with this driver and could pay for it today. */
export const wantedBy = (l: Pick<League, 'teams'>, m: Listing, me: string): number => {
  if (m.person.kind !== 'driver') return 0;
  const o = overall(m.person);
  const could = (t: TeamState): boolean => t.key !== me && t.key !== m.seller && t.drivers.length < MAX_DRIVERS && t.money - 4 >= m.price && o >= Math.min(...seatDrivers(t).map(overall)) + 2;
  return Object.values(l.teams).filter(could).length;
};

/** What an agent pays on the spot for whoever cannot wait for a buyer. */
export const QUICK_SALE = 0.7;
export const quickPrice = (d: Driver): number => round2(driverValue(d) * QUICK_SALE);
