/**
 * A league over time: how it begins, what the clock does to it, how a race is
 * paid out, and how one season becomes the next.
 *
 * `advance(league, now)` handles everything that was due since the last call,
 * in the order in which it was due. Calling it once a day or once a second
 * gives the same league.
 */
import { MAX_LEVEL, TRUST_PROGRAM, TRUST_RACE, addXp, axesOf, carAt, carRating, phaseOf, prove, pull, shake, signShare, trackScore, trustOf } from './car';
import {
  AD_SKIP_MS, DAY, HOUR, RACE_AD_SHARE, TARGET_BONUS, TESTS_PER_SEASON, TEST_XP, crewGain, driverWage, overall, partYield, pay, prizeOf, racePointsXp, raceTarget, seasonGoal, seasonJeton, seasonXp,
  GREY_RACES, INTEL_RACES, SPY_CHANCE, APPROACH, SPREAD, UPKEEP, VEIL_CHANCE, engineCount, engineLoss, engineWear, futureLevels, futureShield, startMoney, trainGain, valueOfPerson,
} from './economy';
import { nextInQueue } from './act';
import { ALONE, assistantTurn, botTurn, keepBusy } from './bot';
import { askQuestion } from './events';
import { announceLast, winterDrop, winterPeople } from './generations';
import { fillMarket, isMarketHour, leaveMarket, marketRound } from './market';
import { newsOf } from './news';
import { scrutiny, whispers } from './scrutiny';
import { allBotsVote, chatter, closeVote, openVote, paddockTick, ruleOn } from './paddock';
import { STAFF_MORE } from './people';
import type { Person } from './people';
import { DRIVER_POOL, STAFF_POOL, freeNumber, makeDriver, makeStaff, shuffled } from './roster';
import { POINTS_12, runQuali, runRace, summarise, threeIdeas, tyreFor } from './race';
import { between, clamp, gauss, mix, pick, rng, roll, round1, round2 } from './rng';
import { dealPays, makeOffers } from './sponsors';
import { TEAMS, teamInfo } from './teams';
import { TRACKS, calendarFor, trackOf } from './tracks';
import { FACILITIES, PARTS, ROLES, SETUP, SKILLS } from './types';
import type {
  Driver, DriverPlan, Entry, Grant, Job, JobResult, Knowledge, League, LeagueConfig, LeagueLength, Listing, PartKey, RaceSummary, Round, SetupKey, Staff, StaffRole, TeamKey, TeamPlan, TeamState,
} from './types';

export const ROUNDS: Record<LeagueLength, number> = { sprint: 10, normal: 18, full: 24 };
/** Every race lasts five minutes, whatever the circuit. */
export const RACE_MS = 5 * 60_000;
/** Formation lap and lights before the first lap counts. */
export const LIGHTS_MS = 20_000;
/** Hours before the race at which the three practice sessions open and qualifying runs. */
export const PRACTICE_BEFORE = [13, 8, 3] as const;
export const QUALI_BEFORE = 1;
/** Rounds without a sign of the player before a bot takes the team. */
export const ABSENT_ROUNDS = 4;
export const RAIN_LEVELS = 10;

// ── Small helpers ──────────────────────────────────────────────────────────

export const teamList = (l: League): TeamState[] => Object.values(l.teams);
/** Writes down how good every car is now; `fresh` begins a new season. */
export const noteSpeed = (l: League, fresh = false): void => {
  const was = fresh ? {} : l.speed ?? {};
  l.speed = Object.fromEntries(teamList(l).map((t) => [t.key, [...((was as Record<TeamKey, number[]>)[t.key] ?? []), Math.round(carRating(t.car) * 100) / 100]])) as Record<TeamKey, number[]>;
};
/** Whatever a request says: "constructor" is a key of every object, but not a team. */
export const isTeam = (l: Pick<League, 'teams'>, key: unknown): key is TeamKey => typeof key === 'string' && Object.hasOwn(l.teams, key);
export const roundNow = (l: League): Round => l.rounds[Math.min(l.now, l.rounds.length - 1)];
export const nextRand = (l: League) => rng(mix(l.seed, 'draw', l.draws++));

/** Constructors in order: points, then the best single results, then the pre-season order. */
export function standings(l: League): TeamState[] {
  const best = (t: TeamState) => t.history.reduce((m, h) => Math.min(m, h.pos[0], h.pos[1]), 99);
  return teamList(l).sort((a, b) => b.points - a.points || best(a) - best(b) || a.expected - b.expected);
}
export const standingOf = (l: League, key: TeamKey): number => standings(l).findIndex((t) => t.key === key) + 1;
/** Before the third race the table says little: the expected order counts until then. */
export const tunnelPlace = (l: League, t: TeamState): number => (l.now < 2 ? t.expected : standingOf(l, t.key));

export const dayStart = (at: number, utcOffset: number): number => Math.floor((at + utcOffset * 60_000) / DAY) * DAY - utcOffset * 60_000;

export const seatDrivers = (t: TeamState): [Driver, Driver] => {
  const find = (id: string) => t.drivers.find((d) => d.id === id);
  const a = find(t.seats[0]) ?? t.drivers[0];
  const b = find(t.seats[1]) ?? t.drivers.find((d) => d.id !== a.id) ?? a;
  return [a, b];
};

/** The test drivers who step in for the injured. */
const STAND_INS = ['Milan Hradec', 'Joel Ekström', 'Pedro Vasconcelos', 'Ruben Claes', 'Arne Tveit', 'Sam Holloway', 'Luca Ferrante', 'Deniz Akıncı', 'Hugo Marchand', 'Kofi Mensah', 'Ivo Dragan'];
const anybody = (l: League, id: string): Driver | undefined => [...teamList(l).flatMap((t) => t.drivers), ...l.pool, ...l.market.map((m) => m.person)].find((x): x is Driver => x.kind === 'driver' && x.id === id);

/** Who really drives: an injured driver gives the seat to the best healthy one on the bench, or to a stand-in. */
export function racingDrivers(l: League, t: TeamState): [Driver, Driver] {
  const [a, b] = seatDrivers(t);
  const bench = t.drivers.filter((d) => d.id !== a.id && d.id !== b.id && !d.injured).sort((x, y) => overall(y) - overall(x));
  const stand = (n: number): Driver => {
    const r = rng(mix(l.seed, 'standin', t.key, n));
    const d = makeDriver(r, { face: 'd43', name: STAND_INS[(TEAMS.findIndex((x) => x.key === t.key) * 2 + n) % STAND_INS.length], nat: teamInfo(t.key).nat, sex: 'm', age: 24 }, 64, 90 + n, 0, `x-${t.key}-${n}`);
    return d;
  };
  const one = a.injured ? bench.shift() ?? stand(0) : a;
  const two = b.injured ? bench.shift() ?? stand(1) : b;
  return [one, two];
}

/** Every season begins with a new engine in each car and the rest on the shelf. */
const freshEngines = (rounds: number): Pick<TeamState, 'engines' | 'spares' | 'drop' | 'extra'> => ({ engines: [100, 100], spares: [engineCount(rounds) - 1, engineCount(rounds) - 1], drop: [0, 0], extra: [0, 0] });

const emptyKnowledge = (round: Round): Knowledge => ({ setup: 0, tyre: 0, runs: [], bands: bandsOf(round, 0) });

/** The band the engineer can name for each setting. It always holds the perfect value and closes in on it as knowledge grows. */
export function bandsOf(round: Round, setup: number): Record<SetupKey, [number, number]> {
  const out = {} as Record<SetupKey, [number, number]>;
  for (const k of SETUP) {
    const half = 27 * (1 - clamp(setup, 0, 100) / 100) + 1.5;
    const lean = (roll('band', round.n, round.track, k, round.day) - 0.5) * 1.3 * half;
    const mid = clamp(round.ideal[k] + lean, half, 100 - half);
    out[k] = [Math.round(mid - half), Math.round(mid + half)];
  }
  return out;
}
export const midOf = (b: [number, number]): number => Math.round((b[0] + b[1]) / 2);
export const setupQuality = (plan: TeamPlan, round: Round): number => clamp(1 - SETUP.reduce((s, k) => s + Math.abs(plan.setup[k] - round.ideal[k]), 0) / 3 / 42, 0, 1);

const defaultDriverPlan = (l: League, t: TeamState, d: Driver): DriverPlan => {
  const track = trackOf(roundNow(l).track);
  return { stints: threeIdeas(track, axesOf(t.car), d, t.knowledge.tyre / 100)[0].stints, pace: 'normal', scPit: true, rain: 'normal' };
};
export function freshPlan(l: League, t: TeamState): TeamPlan {
  const [a, b] = seatDrivers(t);
  const { bands } = t.knowledge;
  return { setup: { wing: midOf(bands.wing), ride: midOf(bands.ride), gear: midOf(bands.gear) }, quali: 'normal', drivers: [defaultDriverPlan(l, t, a), defaultDriverPlan(l, t, b)], hand: false, own: false };
}

// ── Beginning ──────────────────────────────────────────────────────────────

/** Wetness at tenths of the race: dry, a shower, rain that comes or goes, or a wet day. */
function weather(r: () => number, chance: number): { wetness: number[]; forecast: number } {
  const flat = (x: number) => Array.from({ length: RAIN_LEVELS }, () => x);
  if (r() >= chance) return { wetness: flat(0), forecast: round2(clamp(chance * 0.55 + r() * 0.32 - 0.05, 0, 0.6)) };
  const kind = r();
  const top = between(r, 0.35, 0.95);
  const wetness = flat(0).map((_, i) => {
    const u = i / (RAIN_LEVELS - 1);
    if (kind < 0.3) return top * (0.85 + 0.15 * Math.sin(i * 1.7));
    if (kind < 0.55) return clamp((u - 0.35) * 2.6, 0, 1) * top;
    if (kind < 0.75) return clamp((0.6 - u) * 2.2, 0, 1) * top;
    const mid = 0.3 + (kind - 0.75) * 1.6;
    return clamp(1 - Math.abs(u - mid) * 4.2, 0, 1) * top;
  });
  return { wetness: wetness.map(round2), forecast: round2(clamp(0.45 + r() * 0.45, 0, 0.95)) };
}

function makeRounds(l: Pick<League, 'seed' | 'config'>, season: number, firstDay: number): Round[] {
  const count = ROUNDS[l.config.length];
  const r = rng(mix(l.seed, 'calendar', season));
  const keys = calendarFor(count, shuffled(r, TRACKS.map((_, i) => i)));
  return keys.map((track, i) => {
    const day = firstDay + i * DAY;
    const raceAt = day + l.config.raceHour * HOUR;
    const t = trackOf(track);
    const w = weather(r, t.rain);
    const near = (x: number) => clamp(Math.round(x + gauss(r) * 9), 6, 94);
    return {
      n: i + 1, track, day, raceAt, qualiAt: raceAt - QUALI_BEFORE * HOUR, endAt: raceAt + LIGHTS_MS + RACE_MS + 12_000,
      practice: PRACTICE_BEFORE.map((h) => raceAt - h * HOUR) as [number, number, number],
      rainChance: w.forecast, wetness: w.wetness,
      ideal: { wing: near(10 + (t.demand.corner - 0.16) * 200), ride: near(25 + (1 - t.walls) * 45), gear: near(92 - (t.demand.straight - 0.08) * 145) },
    };
  });
}

/** The first day on which a race can still be prepared. */
export const firstDayFor = (config: LeagueConfig, now: number): number => {
  const today = dayStart(now, config.utcOffset);
  return now <= today + (config.raceHour - 3) * HOUR ? today : today + DAY;
};

export function createLeague(input: { id: string; seed: number; config: LeagueConfig; now: number; owner: string | null }): League {
  const { id, seed, config, now, owner } = input;
  const r = rng(mix(seed, 'create'));
  const l: League = {
    v: 4, id, seed, draws: 0, config, createdAt: now, owner, season: 1, phase: 'racing', rounds: [], now: 0, teams: {}, market: [], pool: [], step: 0,
    tick: Math.ceil(now / HOUR) * HOUR, grants: [], race: null, last: null, results: [], news: [], past: [], wire: [], bids: [], deals: [], sold: [], vote: null, rule: null, nextRule: null, at: now, nextSeasonAt: null,
  };
  l.rounds = makeRounds(l, 1, firstDayFor(config, now));

  // Drivers: forty-four people, ranked by age and luck; the best twenty-two have seats.
  const curve = (age: number) => (age <= 19 ? -7 : age <= 21 ? -4 : age <= 23 ? 0 : age <= 32 ? 3 : age <= 36 ? 1 : 4);
  const ranked = DRIVER_POOL.map((who) => ({ who, s: curve(who.age) + gauss(r) * 4.2 })).sort((a, b) => b.s - a.s).map((x) => x.who);
  const numbers = new Set<number>();
  const number = () => {
    const n = freeNumber(r, numbers);
    numbers.add(n);
    return n;
  };
  const wanted = TEAMS.flatMap((t) => t.drivers.map((o, i) => ({ team: t.key, i, o }))).sort((a, b) => b.o - a.o);
  const local = ranked.findIndex((w, i) => i > 8 && w.nat === 'TUR');
  const home = wanted.findIndex((w) => w.team === 'erguvan');
  if (local >= 0) [ranked[home], ranked[local]] = [ranked[local], ranked[home]];
  const seats = new Map<string, Driver[]>();
  wanted.forEach((w, i) => {
    const d = makeDriver(r, ranked[i], w.o + Math.round(gauss(r) * 0.8), number(), 0, ranked[i].face);
    seats.set(w.team, [...(seats.get(w.team) ?? []), d]);
  });
  for (const who of ranked.slice(22)) l.pool.push(makeDriver(r, who, clamp(Math.round(70 + gauss(r) * 4.6), 60, 82), number(), 0, who.face));

  // Staff: every team begins with its designer and one more; the rest look for work.
  const people: Person[] = shuffled(r, [...STAFF_POOL, ...STAFF_MORE]);
  let next = 0;
  const hire = (role: StaffRole, skill: number): Staff => {
    const who = people[next];
    return makeStaff(r, who, role, skill, 0, `st${next++}`);
  };
  for (const info of TEAMS) {
    const drivers = seats.get(info.key)!.sort((a, b) => overall(b) - overall(a));
    const base = 74 - info.expected * 2.6;
    const staff: TeamState['staff'] = { designer: hire('designer', base + gauss(r) * 5) };
    if (info.expected <= 8) staff.engineer = hire('engineer', base + gauss(r) * 5);
    if (info.expected <= 4) staff.chief = hire('chief', base + gauss(r) * 6);
    const t: TeamState = {
      key: info.key, userId: null, manager: null, bot: info.bot, botSkill: info.botSkill, expected: info.expected, goal: seasonGoal(info.expected), money: 0, car: carAt(info.level, info.tilt),
      condition: [100, 100], drivers, seats: [drivers[0].id, drivers[1].id], staff, crew: info.crew, facilities: { ...info.facilities }, jobs: [], queue: [], results: [], sponsors: {}, offers: [],
      plan: null as unknown as TeamPlan, knowledge: emptyKnowledge(l.rounds[0]), spyBonus: {}, tests: TESTS_PER_SEASON, points: 0, history: [], finance: [], seenAt: now, skips: 0, adSkips: 0, tasks: [],
      stay: false, joinedRound: 0, activeRounds: 0, activeNow: false, started: 0, raceAd: 0, future: 0, choice: null, said: 0,
      ...freshEngines(l.rounds.length), grey: [], intel: {}, veil: 0, protests: [],
    };
    l.teams[info.key] = t;
    t.plan = freshPlan(l, t);
    pay(t, now, 0, 'start', info.money);
  }
  for (let i = next; i < people.length; i++) l.pool.push(makeStaff(r, people[i], ROLES[i % ROLES.length], clamp(54 + gauss(r) * 13, 28, 88), 0, `st${i}`));
  announceLast(l);
  fillMarket(l, now);
  noteSpeed(l, true);
  for (const t of teamList(l)) {
    t.offers = makeOffers(t, t.expected, 0, l.seed, rivalsOf(l, t));
    askQuestion(l, t, 1, now);
  }
  newsOf.preview(l, now);
  return l;
}

/** The teams around this one in the table: what a "beat them" deal may name. */
export const rivalsOf = (l: League, t: TeamState): TeamKey[] => {
  const place = l.now < 2 ? TEAMS.map((x) => l.teams[x.key]).sort((a, b) => a.expected - b.expected) : standings(l);
  const i = place.findIndex((x) => x.key === t.key);
  return [place[i - 1], place[i + 1], place[i - 2], place[i + 2]].filter(Boolean).map((x) => x.key);
};

// ── Market ─────────────────────────────────────────────────────────────────

/** Chance that a listed driver is sold within an hour. The closer to the value, the sooner; whoever waits long gets luckier, so nobody is stuck. */
const hourChance = (price: number, value: number, waited: number): number => Math.min(0.6, 0.105 * Math.exp(-(price / Math.max(0.1, value) - 1) * 7.2) * (1 + Math.max(0, waited / DAY - 1) * 0.8));
/** The same for a whole day: the number the market shows before you list somebody. */
export const saleChance = (price: number, value: number, waited = 0): number => 1 - (1 - hourChance(price, value, waited)) ** 24;

/** Somebody outside the league buys what teams have put up. */
function outsideBuyers(l: League, at: number): void {
  for (const m of l.market.slice()) if (m.seller && nextRand(l)() < hourChance(m.price, valueOfPerson(personOf(l, m)), at - m.at)) sell(l, m, null, at);
}

/** The person as they are today: somebody a team has listed goes on training and racing there. */
export const personOf = (l: League, m: Listing): Driver | Staff => (m.seller ? l.teams[m.seller].drivers.find((d) => d.id === m.person.id) : null) ?? m.person;

/** Moves a listed person to a buyer, or out of the league when there is none. */
export function sell(l: League, m: Listing, buyer: TeamState | null, at: number): void {
  const round = roundNow(l).n;
  m.person = personOf(l, m);
  l.market.splice(l.market.indexOf(m), 1);
  const from = m.seller ? l.teams[m.seller] : null;
  // Never the second driver of a team, whatever led here: the listing simply ends.
  if (from && from.drivers.length <= 2) return;
  if (from) {
    if (m.person.kind === 'driver') from.drivers = from.drivers.filter((d) => d.id !== m.person.id);
    pay(from, at, round, 'sell', m.price, m.person.name);
    from.jobs = from.jobs.filter((j) => j.driverId !== m.person.id);
    fixSeats(from);
  }
  if (buyer) {
    pay(buyer, at, round, 'buy', -m.price, m.person.name);
    const p = m.person;
    p.since = round;
    if (p.kind === 'driver') {
      p.wage = driverWage(p);
      buyer.drivers.push(p);
    } else {
      const old = buyer.staff[p.role];
      if (old) l.pool.push(old);
      buyer.staff[p.role] = p;
    }
  } else l.pool.push(m.person);
  // Whoever sold hears about it: it hangs in the garage like finished work.
  if (from?.userId) from.results.unshift({ id: `satis-${m.id}`, kind: 'sale', at, seen: false, name: m.person.name, paid: m.price, ...(buyer ? { target: buyer.key } : {}) });
  if (from || (buyer && m.price > 3)) newsOf.transfer(l, m, from, buyer, at);
}

export function fixSeats(t: TeamState): void {
  const has = (id: string) => t.drivers.some((d) => d.id === id);
  const rest = t.drivers.filter((d) => !t.seats.includes(d.id)).sort((a, b) => overall(b) - overall(a));
  if (!has(t.seats[0])) t.seats[0] = rest.shift()?.id ?? t.drivers[0].id;
  if (!has(t.seats[1]) || t.seats[1] === t.seats[0]) t.seats[1] = rest.find((d) => d.id !== t.seats[0])?.id ?? t.drivers.find((d) => d.id !== t.seats[0])!.id;
}

// ── Jobs ───────────────────────────────────────────────────────────────────

/** How many levels this part is behind the best one on the grid. */
export const behindBest = (l: League, t: TeamState, part: PartKey): number => Math.max(0, ...teamList(l).map((x) => x.car[part].level)) - t.car[part].level;
/** Mean points of one ordinary job on this part, today. */
export const yieldOf = (l: League, t: TeamState, part: PartKey | null): number => partYield(t.facilities.tunnel, t.staff.designer?.skill ?? 0, tunnelPlace(l, t), part ? behindBest(l, t, part) : 0, spreadOf(l)) * (part ? signShare(t.staff.designer?.id, part) : 1);
/** How far the tunnel table reaches under the rule in force. */
export const spreadOf = (l: Pick<League, 'rule' | 'now'>): number => (ruleOn(l, 'catchUp') ? SPREAD.catchUp : ruleOn(l, 'equal') ? SPREAD.equal : 1);

export function finishJob(l: League, t: TeamState, job: Job): void {
  t.jobs = t.jobs.filter((j) => j.id !== job.id);
  const r = rng(mix(l.seed, 'job', t.key, job.id));
  const res: JobResult = { id: job.id, kind: job.kind, at: job.endsAt, seen: t.userId === null, ...(job.own ? { own: job.cost } : {}) };
  if (job.kind === 'part') {
    const part = job.part!;
    const a = APPROACH[job.approach!];
    const mean = yieldOf(l, t, part);
    const points = mean * between(r, a.lo, a.hi) + (t.spyBonus[part] ?? 0);
    delete t.spyBonus[part];
    const from = t.car[part].level;
    addXp(t.car, part, points);
    pull(t.car[part], job.lean ?? 0);
    const care = (job.approach === 'bold' ? 1.5 : job.approach === 'safe' ? 0.7 : 1) * (ruleOn(l, 'proven') ? 0.5 : 1);
    res.trust = shake(t.car[part], t.car[part].level - from, phaseOf(t.car[part].level) > phaseOf(from), care);
    Object.assign(res, { part, lean: job.lean ?? 0, approach: job.approach, gain: Math.round(points), expected: Math.round(mean * ((a.lo + a.hi) / 2)), from, to: t.car[part].level });
    if (job.approach === 'grey') t.grey.push({ part, points: Math.round(points), until: roundNow(l).n + GREY_RACES - 1 });
    if (phaseOf(t.car[part].level) > phaseOf(from)) newsOf.upgrade(l, t, part, job.endsAt);
  } else if (job.kind === 'future') {
    const a = APPROACH[job.approach!];
    const mean = yieldOf(l, t, null);
    const points = Math.round(mean * between(r, a.lo, a.hi));
    Object.assign(res, { approach: job.approach, gain: points, expected: Math.round(mean * ((a.lo + a.hi) / 2)), from: t.future, to: t.future + points });
    t.future += points;
  } else if (job.kind === 'train') {
    const d = t.drivers.find((x) => x.id === job.driverId);
    if (!d) return;
    const skill = job.skill!;
    const mean = round2(trainGain(d, skill, t.facilities.simulator, t.staff.coach?.skill ?? 0) * (d.age <= 23 && ruleOn(l, 'youth') ? 1.4 : 1));
    const gain = round2(mean * between(r, 0.7, 1.35));
    const from = d.skills[skill];
    const sum = (d.growth[skill] ?? 0) + gain;
    d.skills[skill] = clamp(from + Math.floor(sum), 1, 99);
    d.growth[skill] = round2(sum - Math.floor(sum));
    Object.assign(res, { driverId: d.id, name: d.name, skill, gain, expected: mean, from, to: d.skills[skill] });
  } else if (job.kind === 'crew') {
    const from = t.crew;
    t.crew = round1(clamp(t.crew + crewGain(t.crew, t.facilities.pitHall, t.staff.chief?.skill ?? 0) * between(r, 0.75, 1.25), 1, 99));
    Object.assign(res, { from, to: t.crew, gain: round1(t.crew - from) });
  } else if (job.kind === 'build') {
    const f = job.facility!;
    Object.assign(res, { facility: f, from: t.facilities[f], to: t.facilities[f] + 1 });
    t.facilities[f]++;
  } else if (job.kind === 'repair') {
    const from = t.condition[job.car!];
    t.condition[job.car!] = 100;
    Object.assign(res, { car: job.car, from, to: 100 });
  } else if (job.kind === 'test') {
    const k = t.knowledge;
    const part = job.part!;
    const from = t.car[part].level;
    k.setup = 100;
    k.tyre = Math.min(100, k.tyre + 40);
    k.bands = bandsOf(roundNow(l), 100);
    if (!t.plan.hand) for (const s of SETUP) t.plan.setup[s] = midOf(k.bands[s]);
    addXp(t.car, part, TEST_XP);
    prove(t.car, 30);
    Object.assign(res, { part, gain: TEST_XP, from, to: t.car[part].level });
  } else if (job.kind === 'practice') {
    const k = t.knowledge;
    const key = job.program === 'long' ? 'tyre' : 'setup';
    const from = job.program === 'parts' ? trustOf(t.car) : k[key];
    practise(l, t, job.session!, job.program!, true);
    Object.assign(res, { session: job.session, program: job.program, from: Math.round(from), to: Math.round(job.program === 'parts' ? trustOf(t.car) : k[key]) });
  } else if (job.kind === 'engine') {
    const from = Math.round(t.engines[job.car!]);
    t.engines[job.car!] = 100;
    Object.assign(res, { car: job.car, from, to: 100 });
  } else if (job.kind === 'paint') {
    t.look = job.look ?? null;
  } else if (job.kind === 'spy') {
    const target = l.teams[job.target!];
    const veiled = target.veil >= roundNow(l).n;
    const ok = r() < (veiled ? VEIL_CHANCE : SPY_CHANCE);
    res.target = job.target;
    res.spy = { ok, target: job.target! };
    if (ok) {
      const ahead = PARTS.map((p) => ({ p, d: target.car[p].level - t.car[p].level })).filter((x) => x.d > 0).sort((a, b) => b.d - a.d);
      const part = ahead.length ? ahead[Math.min(ahead.length - 1, Math.floor(r() * 2))].p : pick(r, PARTS);
      const bonus = Math.round(40 + Math.max(0, target.car[part].level - t.car[part].level) * 9);
      t.spyBonus[part] = Math.max(t.spyBonus[part] ?? 0, bonus);
      t.intel[target.key] = roundNow(l).n + INTEL_RACES;
      const grey = target.grey[0]?.part;
      if (grey) res.spy.grey = grey;
      Object.assign(res.spy, { axes: axesOf(target.car), part, bonus, strategies: target.plan.drivers.map((d) => d.stints.map((s) => s.compound).join('-')) });
    } else if (veiled || target.userId || r() < 0.4) newsOf.spy(l, t, target, job.endsAt);
  }
  if (job.kind === 'part' || job.kind === 'future') nextInQueue(l, t, job.endsAt);
  if (!t.userId) return; // nobody will ever open it
  t.results.unshift(res);
  t.results = t.results.filter((x, i) => i < 24 || !x.seen).slice(0, 40);
}

/** What is known about the setup becomes the bands on the page, and the car follows them unless a hand is on it. */
function narrow(l: League, t: TeamState): void {
  const k = t.knowledge;
  k.bands = bandsOf(roundNow(l), k.setup);
  if (!t.plan.hand) for (const s of SETUP) t.plan.setup[s] = midOf(k.bands[s]);
}
export function learnSetup(l: League, t: TeamState, by: number): void {
  t.knowledge.setup = clamp(t.knowledge.setup + by, 0, 100);
  if (l.step === 0) narrow(l, t);
}

// ── Practice ───────────────────────────────────────────────────────────────

/** One practice session for both cars. By the assistant it is worth a little more than half. */
export function practise(l: League, t: TeamState, session: 0 | 1 | 2, program: 'setup' | 'long' | 'parts', own: boolean): void {
  const k = t.knowledge;
  if (k.runs.some((x) => x.session === session)) return;
  const worth = (own ? 1 : 0.55) * (ruleOn(l, 'practice') ? 1.33 : 1) * (1 + t.facilities.simulator * 0.05) * (1 + (t.staff.engineer?.skill ?? 0) * 0.0035);
  k.runs.push({ session, program, own });
  if (program === 'setup') k.setup = Math.min(100, Math.round(k.setup + 40 * worth));
  else k.setup = Math.min(100, Math.round(k.setup + 13 * worth));
  k.tyre = Math.min(100, Math.round(k.tyre + (program === 'long' ? 52 : 14) * worth));
  if (program === 'parts') {
    const busy = t.jobs.find((j) => j.kind === 'part')?.part;
    const part = busy ?? PARTS.slice().sort((a, b) => t.car[a].level - t.car[b].level)[0];
    // The road proves what the drawing board only claims.
    prove(t.car, TRUST_PROGRAM * worth);
    addXp(t.car, part, Math.round(30 * worth * (1 + (12 - tunnelPlace(l, t)) * -0.02 + 0.2)));
  }
  narrow(l, t);
  // What was learnt about the tyres also moves the plan nobody has touched yet.
  if (!t.plan.own) t.plan.drivers = freshPlan(l, t).drivers;
}

// ── Weekend ────────────────────────────────────────────────────────────────

export function entriesOf(l: League): Entry[] {
  const round = roundNow(l);
  const out: Entry[] = [];
  TEAMS.forEach((info, ti) => {
    const t = l.teams[info.key];
    const axes = axesOf(t.car);
    const setup = setupQuality(t.plan, round);
    racingDrivers(l, t).forEach((driver, i) => {
      out.push({
        car: ti * 2 + i, team: t.key, driver: structuredCopy(driver), axes: { ...axes, straight: Math.max(1, axes.straight - engineLoss(t.engines[i])) }, trust: trustOf(t.car), engine: t.engines[i], crew: clamp(t.crew + (t.staff.chief?.skill ?? 0) * 0.07, 1, 100), setup, tyreKnow: t.knowledge.tyre / 100, condition: t.condition[i],
        plan: structuredCopy(t.plan.drivers[i]), quali: t.plan.quali, own: t.plan.own, wall: clamp(0.42 + (t.staff.engineer?.skill ?? 25) * 0.0055 + (t.userId ? 0 : t.botSkill * 0.08), 0, 1),
      });
    });
  });
  return out;
}
const structuredCopy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function qualify(l: League, at: number): void {
  const round = roundNow(l);
  allBotsVote(l);
  closeVote(l, at);
  l.bids = [];
  for (const t of teamList(l)) {
    for (const s of [0, 1, 2] as const) practise(l, t, s, s === 2 && t.userId ? 'long' : 'setup', false);
    // The mechanics never let a wreck out: what was not repaired is patched up.
    t.condition = t.condition.map((c, i) => (c < 62 && !t.jobs.some((j) => j.kind === 'repair' && j.car === i) ? Math.min(72, c + 18) : c)) as [number, number];
  }
  const track = trackOf(round.track);
  const entries = entriesOf(l);
  const seed = mix(l.seed, 'race', l.season, round.n);
  const wet = roll(seed, 'qualiwet') < 0.5 ? round.wetness[0] : 0;
  const quali = runQuali(entries, track, seed, wet);
  l.race = {
    recipe: { season: l.season, round: round.n, track: round.track, seed, startAt: round.raceAt + LIGHTS_MS, laps: track.laps, lapMs: Math.floor(RACE_MS / track.laps), wetness: round.wetness, entries, grid: dropped(quali.map((q) => q.car), entries, l), quali, ...(ruleOn(l, 'points12') ? { points: [...POINTS_12] } : {}) },
    orders: [],
  };
  for (const q of quali) if (q.crashed) {
    const e = entries[q.car];
    const i = (q.car % 2) as 0 | 1;
    l.teams[e.team].condition[i] = Math.max(40, l.teams[e.team].condition[i] - 14);
  }
  l.step = 1;
  newsOf.quali(l, at);
}

/** The grid after the penalties for engines: whoever has one goes back that many places, the others move up. */
function dropped(order: number[], entries: Entry[], l: League): number[] {
  const back = new Map(entries.map((e) => [e.car, l.teams[e.team].drop[e.car % 2]]));
  return order.map((car, i) => ({ car, at: i + (back.get(car) ? back.get(car)! + 0.5 : 0) })).sort((a, b) => a.at - b.at).map((x) => x.car);
}

function lightsOut(l: League): void {
  // Strategies stay open until the lights go out; car and setup were sealed at qualifying.
  for (const e of l.race!.recipe.entries) {
    const t = l.teams[e.team];
    e.plan = structuredCopy(t.plan.drivers[(e.car % 2) as 0 | 1]);
    e.own = t.plan.own;
  }
  l.step = 2;
}

/** The lap that is being driven at this moment, 0 before the start. */
export const lapAt = (l: League, now: number): number => {
  const r = l.race?.recipe;
  return !r || now < r.startAt ? 0 : Math.min(r.laps, Math.floor((now - r.startAt) / r.lapMs));
};

function settle(l: League, at: number): void {
  const round = roundNow(l);
  const s = summarise(l.race!.recipe, l.race!.orders);
  l.last = s;
  const orderBefore = standings(l).map((t) => t.key);
  const r = rng(mix(l.seed, 'settle', l.season, round.n));
  const bestOf = new Map<TeamKey, number>();
  for (const row of s.rows) bestOf.set(row.team, Math.min(bestOf.get(row.team) ?? 99, row.pos));
  const pole = s.quali[0].car;
  const quickest = ruleOn(l, 'pitPrize') ? s.events.filter((e) => e.kind === 'pit').sort((a, b) => a.value! - b.value!)[0] : undefined;

  for (const t of teamList(l)) {
    const mine = s.rows.filter((x) => x.team === t.key).sort((a, b) => a.car - b.car);
    const best = bestOf.get(t.key)!;
    const points = mine.reduce((sum, x) => sum + x.points, 0);
    const target = raceTarget(t.goal);
    const met = best <= target;
    let income = 0;
    const get = (kind: 'prize' | 'objective' | 'sponsor', amount: number, note?: string) => {
      income += amount;
      pay(t, at, round.n, kind, amount, note);
    };
    get('prize', round2(mine.reduce((sum, x) => sum + prizeOf(x.pos, x.status !== 'finished'), 0)));
    if (met) get('objective', TARGET_BONUS);
    if (ruleOn(l, 'show')) {
      const up = mine.reduce((sum, x) => sum + (x.status === 'finished' ? Math.max(0, x.grid - x.pos) : 0), 0);
      if (up) pay(t, at, round.n, 'rule', round2(up * 0.08), 'show');
    }
    if (quickest && mine.some((x) => x.car === quickest.car)) pay(t, at, round.n, 'rule', 1, 'pitPrize');
    for (const [zone, deal] of Object.entries(t.sponsors) as [keyof typeof t.sponsors, NonNullable<TeamState['sponsors'][keyof TeamState['sponsors']]>][]) {
      const won = dealPays(deal, best, deal.rival ? bestOf.get(deal.rival) ?? 99 : 99);
      get('sponsor', round2(deal.fee + (won ? deal.bonus : 0)), deal.brand);
      if (--deal.races <= 0) delete t.sponsors[zone];
    }
    t.raceAd = t.userId ? round2(income * RACE_AD_SHARE * 0.5) : 0;
    pay(t, at, round.n, 'wages', -round2(t.drivers.reduce((sum, d) => sum + d.wage, 0) + Object.values(t.staff).reduce((sum, x) => sum + (x?.wage ?? 0), 0) + Object.values(t.facilities).reduce((sum, x) => sum + x, 0) * UPKEEP));
    t.points += points;
    t.history.push({ round: round.n, pos: [mine[0].pos, mine[1].pos], points, money: t.money });

    mine.forEach((row, i) => {
      // Racing itself no longer has to be paid for with a tap every morning: only a crash breaks a car, and the engine ages by itself.
      const hit = row.status === 'heavy' ? between(r, 48, 62) : row.status === 'crash' ? between(r, 26, 40) : 0;
      t.condition[i] = Math.max(15, Math.round(t.condition[i] - hit));
      // A repair that was under way was for smaller damage: it stops, and its money comes back.
      const under = hit ? t.jobs.find((j) => j.kind === 'repair' && j.car === i) : undefined;
      if (under) {
        t.jobs = t.jobs.filter((j) => j !== under);
        pay(t, at, round.n, 'repair', under.cost ?? 0);
      }
      const share = Math.min(1, row.laps / l.race!.recipe.laps);
      t.engines[i] = Math.max(0, Math.round((t.engines[i] - engineWear(l.rounds.length, trackOf(round.track).demand.straight, t.plan.drivers[i].pace) * share - (row.status === 'mechanical' ? 22 : 0)) * 10) / 10);
      t.drop[i] = 0;
      // Sold between qualifying and the flag, a driver still takes the race along.
      const d = t.drivers.find((x) => x.id === row.driverId) ?? anybody(l, row.driverId);
      if (!d) return;
      d.stats.races++;
      d.stats.points += row.points;
      if (row.pos === 1) d.stats.wins++;
      if (row.pos <= 3) d.stats.podiums++;
      if (row.car === pole) d.stats.poles++;
      if (row.status !== 'finished') d.stats.dnf++;
      const hoped = t.expected * 2 - 0.5;
      // Where the two cars of such a team usually end, crashes and all: nobody can beat "first" every time.
      d.stats.beat = round1((d.stats.beat ?? 0) + clamp(11.5 + (t.expected - 6) * 1.45 - row.pos, -12, 12));
      d.form = Math.round(clamp(50 + (d.form - 50) * 0.72 + clamp((hoped - row.pos) * 1.9, -13, 16), 5, 98));
      d.energy = Math.max(10, d.energy - 14);
      if (row.status === 'heavy' && r() < 0.45) d.injured = 1 + Math.floor(r() * 2) + 1;
    });
    // Laps are the best test: a car that sees the flag comes home better known.
    prove(t.car, TRUST_RACE * (mine.reduce((sum, x) => sum + Math.min(1, x.laps / l.race!.recipe.laps), 0) / 2));
    for (const d of t.drivers) {
      d.energy = Math.min(100, d.energy + 22);
      if (d.injured) d.injured--;
      if (!mine.some((m) => m.driverId === d.id)) d.form = Math.round(50 + (d.form - 50) * 0.9);
    }
    if (t.userId) {
      const g: Grant = {
        id: `${l.id}-${l.season}-${round.n}-${t.key}`, userId: t.userId, at, kind: 'race', jeton: 0, xp: racePointsXp(best, points, t.expected, met), season: l.season, round: round.n, team: t.key,
        data: { best, points, wins: mine.filter((x) => x.pos === 1).length, podiums: mine.filter((x) => x.pos <= 3).length, poles: mine.some((x) => x.car === pole) ? 1 : 0, fastest: mine.some((x) => x.car === s.fastest?.car) ? 1 : 0, met: met ? 1 : 0 },
      };
      l.grants.push(g);
    }
  }

  for (const p of [...l.pool, ...l.market.filter((m) => m.seller === null).map((m) => m.person)]) if (p.kind === 'driver' && p.injured) p.injured--;

  const top = s.rows.slice(0, 3);
  l.results.push({ round: round.n, track: round.track, podium: top.map((x) => x.driver) as [string, string, string], teams: top.map((x) => x.team) as [string, string, string], pole: nameOf(s, pole), fastest: s.fastest ? nameOf(s, s.fastest.car) : '' });
  newsOf.report(l, s, orderBefore, at);
  noteSpeed(l);
  scrutiny(l, round.n, at);
  chatter(l, top[0].team, at);
  quarter(l, round.n, at);

  dropAbsent(l, at, ABSENT_ROUNDS * DAY, (t) => t.userId === l.owner);

  l.race = null;
  l.step = 0;
  l.now++;
  if (l.now >= l.rounds.length) endSeason(l, at);
  else nextRound(l, at);
}
const nameOf = (s: RaceSummary, car: number): string => s.rows.find((x) => x.car === car)?.driver ?? '';

/** Four times a season the leader and the team furthest above its expectation get a small prize for the account. */
function quarter(l: League, n: number, at: number): void {
  const total = l.rounds.length;
  if (![0.25, 0.5, 0.75].some((q) => Math.round(total * q) === n)) return;
  const table = standings(l);
  const lead = table[0];
  const climber = table.map((t, i) => ({ t, up: t.expected - (i + 1) })).sort((a, b) => b.up - a.up)[0];
  for (const [t, why] of [[lead, 0], [climber.t, climber.up]] as const) {
    if (t.userId) l.grants.push({ id: `${l.id}-${l.season}-q${n}-${t.key}-${why}`, userId: t.userId, at, kind: 'quarter', jeton: 10, xp: 40, season: l.season, round: n, team: t.key, data: { leader: why === 0 ? 1 : 0, up: why } });
  }
  newsOf.leader(l, lead, climber.t, climber.up, at);
}

function nextRound(l: League, at: number): void {
  leaveMarket(l);
  for (const t of teamList(l)) {
    t.knowledge = emptyKnowledge(roundNow(l));
    const old = t.plan;
    t.plan = freshPlan(l, t);
    t.plan.quali = old.quali;
    t.skips = 0;
    t.adSkips = 0;
    t.tasks = [];
    t.started = 0;
    t.activeNow = false;
    t.offers = makeOffers(t, l.now < 2 ? t.expected : standingOf(l, t.key), l.now, l.seed + l.season, rivalsOf(l, t));
    t.said = 0;
    askQuestion(l, t, l.now + 1, at);
  }
  if (l.rule && l.now + 1 > l.rule.until) l.rule = null;
  openVote(l);
  whispers(l, at);
  // Halfway the rules of the next season are made known, so that everybody can weigh this one against it.
  if (l.nextRule === null && l.now + 1 >= Math.ceil(l.rounds.length / 2)) {
    l.nextRule = PARTS[mix(l.seed, 'newrule', l.season) % PARTS.length];
    newsOf.rules(l, l.nextRule, at);
  }
  newsOf.preview(l, at);
}

export function leave(l: League, t: TeamState, at: number, why: 'absent' | 'left'): void {
  newsOf.left(l, t, why, at);
  t.userId = null;
  t.manager = null;
  t.stay = false;
  t.queue = [];
  t.look = null;
  t.jobs = t.jobs.filter((j) => j.kind !== 'paint');
  l.bids = l.bids.filter((b) => b.from !== t.key);
}

/**
 * Players who have not been seen for longer than `limit` hand over to a bot; the seat opens for
 * somebody else. The last player keeps the seat however long they are away: absence never empties
 * a league, and so never closes one.
 */
function dropAbsent(l: League, at: number, limit: number, spare: (t: TeamState) => boolean): void {
  // Longest away first: when everybody is gone, the one seen last is the one who stays.
  const held = teamList(l).filter((t) => t.userId).sort((a, b) => a.seenAt - b.seenAt);
  let left = held.length;
  for (const t of held) {
    if (left < 2) break;
    if (at - t.seenAt <= limit || spare(t)) continue;
    leave(l, t, at, 'absent');
    left--;
  }
}

export function join(l: League, key: TeamKey, userId: string, manager: string, at: number): boolean {
  const t = l.teams[key];
  if (!t || t.userId || teamList(l).some((x) => x.userId === userId) || l.phase === 'closed') return false;
  Object.assign(t, { userId, manager, seenAt: at, joinedRound: l.now, activeRounds: 0, activeNow: false, results: t.results.map((x) => ({ ...x, seen: true })), tasks: [], started: 0, raceAd: 0 });
  t.plan.own = false;
  // The bot has answered today's question; whoever sits down now answers it anew.
  if (t.choice) t.choice = { ...t.choice, pick: null };
  newsOf.join(l, t, at);
  return true;
}

// ── From one season to the next ────────────────────────────────────────────

function endSeason(l: League, at: number): void {
  const table = standings(l);
  const humans = table.filter((t) => t.userId).length;
  const drivers = teamList(l).flatMap((t) => t.drivers.map((d) => ({ name: d.name, team: t.key, points: d.stats.points, wins: d.stats.wins }))).sort((a, b) => b.points - a.points || b.wins - a.wins);
  l.past.push({ season: l.season, at, constructors: table.map((t) => ({ team: t.key, userId: t.userId, manager: t.manager, points: t.points, goal: t.goal, expected: t.expected })), drivers: drivers.slice(0, 10) });
  table.forEach((t, i) => {
    if (!t.userId) return;
    const pos = i + 1;
    const share = t.activeRounds / Math.max(1, l.rounds.length - t.joinedRound);
    const j = seasonJeton(pos, t.goal, t.expected, humans, share);
    const whole = (l.rounds.length - t.joinedRound) / l.rounds.length;
    l.grants.push({ id: `${l.id}-${l.season}-end-${t.key}`, userId: t.userId, at, kind: 'season', jeton: Math.round(j.total * Math.min(1, whole * 1.25)), xp: Math.round(seasonXp(pos, t.expected, t.goal) * whole), season: l.season, round: l.rounds.length, team: t.key, data: { pos, goal: t.goal, expected: t.expected, met: pos <= t.goal ? 1 : 0, points: t.points } });
  });
  newsOf.season(l, table, at);
  // The till is emptied in the winter: there is nothing left to double.
  for (const t of table) t.raceAd = 0;
  l.phase = 'break';
  l.now = l.rounds.length - 1;
  // One quiet day, then the first practice morning of the new season.
  l.nextSeasonAt = dayStart(at, l.config.utcOffset) + 2 * DAY + (l.config.raceHour - PRACTICE_BEFORE[0] - 1) * HOUR;
}

function newSeason(l: League, at: number): void {
  const table = standings(l);
  dropAbsent(l, at, 2 * DAY, (t) => t.stay);
  if (!table.some((t) => t.userId)) {
    l.phase = 'closed';
    return;
  }
  const r = rng(mix(l.seed, 'winter', l.season));
  l.season++;
  l.phase = 'racing';
  l.nextSeasonAt = null;
  l.now = 0;
  l.step = 0;
  l.results = [];
  l.last = null;
  Object.assign(l, { bids: [], deals: [], sold: [], vote: null, rule: null });
  const redraw = l.nextRule;
  l.nextRule = null;
  // Whoever opens the season late in the day still gets the whole first race day.
  const today = dayStart(at, l.config.utcOffset);
  l.rounds = makeRounds(l, l.season, at > today + (l.config.raceHour - PRACTICE_BEFORE[0]) * HOUR ? today + DAY : today);
  const winter = (d: Driver) => {
    d.age++;
    const rise = d.age <= 22 ? between(r, 0.6, 2.2) : d.age <= 25 ? between(r, 0, 1.2) : 0;
    // From thirty-four on the year itself decides: who drove above the car stays sharp.
    const drop = winterDrop(d);
    for (const k of SKILLS) d.skills[k] = clamp(Math.round(d.skills[k] + rise - drop[k] * between(r, 0.8, 1.2)), 35, 99);
    d.potential = clamp(Math.max(overall(d), Math.round(d.potential - drop.pace)), 1, 99);
    Object.assign(d, { energy: 100, injured: 0, since: 0, form: 50, growth: {}, stats: { races: 0, wins: 0, podiums: 0, poles: 0, points: 0, dnf: 0 } });
    d.wage = driverWage(d);
  };
  // Their days were counted in last season's races: everybody goes home and the market opens afresh.
  for (const m of l.market) if (m.seller === null) l.pool.push(m.person);
  l.market = [];
  table.forEach((t, i) => {
    // New rules every year: the car starts over, a part of what was learnt stays.
    // The board remembers where the team came from: one good year does not make it a favourite.
    t.goal = seasonGoal(Math.max(i + 1, Math.round((i + 1) * 0.4 + t.expected * 0.6)));
    t.expected = i + 1;
    const mean = PARTS.reduce((s, p) => s + t.car[p].level, 0) / PARTS.length;
    // The champion starts ahead, but not a season ahead: who thought about the new car stands beside it.
    const level = clamp(2 + (11 - t.expected) * 0.36 + mean * 0.08 + futureLevels(t.future), 1, MAX_LEVEL);
    const tilt = Object.fromEntries(PARTS.map((p) => [p, clamp((t.car[p].level - mean) * 0.2, -1.5, 1.5)])) as Record<PartKey, number>;
    if (redraw) tilt[redraw] = -2 * (1 - futureShield(t.future));
    t.future = 0;
    t.car = carAt(level, tilt);
    t.condition = [100, 100];
    for (const j of t.jobs) if (j.kind === 'paint') t.look = j.look ?? null;
    t.jobs = [];
    t.queue = [];
    t.results = [];
    for (const f of FACILITIES) t.facilities[f] = Math.max(0, t.facilities[f] - (t.facilities[f] >= 4 ? 2 : t.facilities[f] >= 2 ? 1 : 0));
    t.crew = round1(50 + (t.crew - 50) * 0.6);
    t.sponsors = {};
    t.money = 0;
    t.finance = [];
    pay(t, at, 0, 'start', startMoney(0, t.expected, false));
    Object.assign(t, { points: 0, history: [], tests: TESTS_PER_SEASON, spyBonus: {}, ...freshEngines(l.rounds.length), grey: [], intel: {}, veil: 0, protests: [], stay: false, joinedRound: 0, activeRounds: 0, seenAt: Math.max(t.seenAt, at - DAY) });
  });
  winterPeople(l, r, winter, at);
  noteSpeed(l, true);
  nextRound(l, at);
  fillMarket(l, at);
}

/** A league that was begun with an older version of the game gets what is new and goes on. */
export function upgrade(l: League): void {
  // Duels are gone from the game.
  for (const k of ['duels', 'duelLog', 'h2h']) delete (l as unknown as Record<string, unknown>)[k];
  if (!l.speed) noteSpeed(l, true);
  if (l.v >= 4) return;
  const old = l as Partial<League>;
  if (!old.wire) Object.assign(l, { wire: [], bids: [], vote: null, rule: null, nextRule: null });
  l.v = 4;
  Object.assign(l, { deals: old.deals ?? [], sold: old.sold ?? [] });
  for (const t of teamList(l)) {
    if (!(t as Partial<TeamState>).engines) Object.assign(t, freshEngines(l.rounds.length), { engines: [70, 70], grey: [], intel: {}, veil: 0, protests: [] });
    for (const p of Object.values(t.car)) Object.assign(p, { lean: p.lean ?? 0, trust: p.trust ?? 82 });
    if ((t as Partial<TeamState>).future !== undefined) continue;
    Object.assign(t, { future: 0, choice: null, said: 0 });
    if (l.phase === 'racing' && l.step === 0) askQuestion(l, t, l.now + 1, l.at);
  }
  for (const e of l.race?.recipe.entries ?? []) Object.assign(e, { trust: e.trust ?? 82, engine: e.engine ?? 70 });
}

// ── The clock ──────────────────────────────────────────────────────────────

/** Brings the league up to `now`. Returns true when something happened. */
export function advance(l: League, now: number): boolean {
  upgrade(l);
  let did = false;
  for (let guard = 0; guard < 200_000; guard++) {
    if (l.phase === 'closed') break;
    let at = Infinity;
    let what: 'job' | 'tick' | 'quali' | 'lights' | 'flag' | 'season' = 'tick';
    let who: { t: TeamState; j: Job } | null = null;
    for (const t of teamList(l)) for (const j of t.jobs) if (j.endsAt < at) [at, what, who] = [j.endsAt, 'job', { t, j }];
    const round = roundNow(l);
    if (l.phase === 'racing') {
      const next = l.step === 0 ? round.qualiAt : l.step === 1 ? round.raceAt : round.endAt;
      if (next < at) [at, what] = [next, l.step === 0 ? 'quali' : l.step === 1 ? 'lights' : 'flag'];
    } else if (l.nextSeasonAt !== null && l.nextSeasonAt < at) [at, what] = [l.nextSeasonAt, 'season'];
    if (l.tick < at) [at, what] = [l.tick, 'tick'];
    if (at > now) break;
    did = true;
    if (what === 'job') finishJob(l, who!.t, who!.j);
    else if (what === 'quali') qualify(l, at);
    else if (what === 'lights') lightsOut(l);
    else if (what === 'flag') settle(l, at);
    else if (what === 'season') newSeason(l, at);
    else {
      l.tick += HOUR;
      if (l.phase === 'racing') {
        if (isMarketHour(l, at)) marketRound(l, at);
        outsideBuyers(l, at);
        // Pay day fills the till without any job ending: what waited for money starts now.
        for (const t of teamList(l)) if (t.queue.length) nextInQueue(l, t, at);
        paddockTick(l, at);
        for (const t of teamList(l)) {
          if (!t.userId) botTurn(l, t, at);
          // Two days without a sign: the assistant keeps the team alive, but touches neither people nor plans.
          else {
            if (at - t.seenAt > 1.5 * DAY) assistantTurn(l, t, at);
            if (at - t.seenAt > ALONE) keepBusy(l, t, at);
          }
        }
      }
    }
  }
  l.at = Math.max(l.at, now);
  return did;
}

/** When the next thing happens by itself: the server sleeps until then. */
export function nextDue(l: League): number {
  if (l.phase === 'closed') return Infinity;
  const round = roundNow(l);
  const fixed = l.phase === 'break' ? l.nextSeasonAt ?? Infinity : l.step === 0 ? round.qualiAt : l.step === 1 ? round.raceAt : round.endAt;
  return Math.min(l.tick, fixed, ...teamList(l).flatMap((t) => t.jobs.map((j) => j.endsAt)));
}

export { AD_SKIP_MS, carRating, runRace, trackScore, tyreFor };
