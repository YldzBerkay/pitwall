/**
 * What one player may see of a league. The perfect settings, the rain to come
 * and the plans of the others stay on the server.
 */
import { axesOf, carRating, phaseOf } from './car';
import { nextMarket, wantedBy } from './market';
import { reasons } from './news';
import { lapAt, personOf, setupQuality, standings, yieldOf } from './league';
import { linesOf } from './commentary';
import type { Line } from './commentary';
import { runRace } from './race';
import { AXES, PARTS } from './types';
import type {
  Look, AxisKey, Bid, Car, CarAxes, Driver, Entry, League, LapFrame, LiveOrder, Listing, News, PartKey, QualiRow, RaceResultRow, RaceSummary, Round, RuleKey, SeasonRecord, Staff, TeamKey, TeamState, Wire,
} from './types';

export type OpenRound = Omit<Round, 'ideal' | 'wetness'>;
export interface OpenTeam {
  key: TeamKey;
  manager: string | null;
  human: boolean;
  bot: TeamState['bot'];
  expected: number;
  goal: number;
  points: number;
  /** The player's own paint, if there is one. */
  paint: Look | null;
  /** What everybody can see on the car: the shape of each part. */
  phases: Record<PartKey, 1 | 2 | 3 | 4 | 5>;
  /** What an experienced eye makes of it, 0 (weak) to 4 (very good). */
  look: Record<AxisKey, 0 | 1 | 2 | 3 | 4>;
  /** The truth, for one's own car and for garages somebody has looked into; `until`: the last round it holds. */
  known: { axes: CarAxes; parts: Car; engines: [number, number]; spares: [number, number]; jobs: { part?: PartKey; endsAt: number }[]; plans: string[]; until: number } | null;
  seats: [Driver, Driver];
  history: { round: number; pos: [number, number]; points: number }[];
  value: number;
}
export interface LeagueView {
  id: string;
  now: number;
  config: League['config'];
  owner: boolean;
  season: number;
  phase: League['phase'];
  step: League['step'];
  round: number;
  rounds: OpenRound[];
  me: TeamState;
  teams: OpenTeam[];
  /** Keys in championship order. */
  table: TeamKey[];
  /** `wanted`: how many other teams could use this driver and pay today. */
  market: (Listing & { wanted: number })[];
  /** When the next names come and the prices move. */
  marketAt: number;
  news: News[];
  results: League['results'];
  last: RaceSummary | null;
  quali: { rows: QualiRow[]; grid: { car: number; team: TeamKey; driver: string; face: string }[] } | null;
  race: { startAt: number; lapMs: number; laps: number; track: string } | null;
  past: SeasonRecord[];
  nextSeasonAt: number | null;
  /** What has been said, newest first. */
  /** How good each car is: at the start of the season, after every race, and now. */
  speed: Record<TeamKey, number[]>;
  wire: Wire[];
  /** Offers to this team and from it. */
  bids: Bid[];
  /** Who has voted is open; for what, only after the count. */
  vote: { round: number; options: RuleKey[]; closesAt: number; mine: RuleKey | null; voted: TeamKey[] } | null;
  rule: League['rule'];
  nextRule: League['nextRule'];
  /** The best of the grid, without a name. */
  best: { axes: CarAxes; parts: Record<PartKey, number> };
  /** Mean points of an ordinary job today: each part, and next season's car. */
  yields: Record<PartKey | 'future', number>;
  /** Why the last race went the way it did for this team. */
  why: { good: boolean; text: string }[];
}

/** An app that has not been updated yet still asks for the duels: there are none. */
const GONE = { duels: [], duelLog: [], h2h: {} } as object;

/** Eleven cars in five words: the first two, the next two, the middle three, two, two. */
const wordOf = (place: number): 0 | 1 | 2 | 3 | 4 => (place <= 2 ? 4 : place <= 4 ? 3 : place <= 7 ? 2 : place <= 9 ? 1 : 0);
export const LOOK_WORD = ['zayıf', 'geride', 'orta', 'iyi', 'çok iyi'] as const;

const openDriver = (d: Driver): Driver => ({ ...d, growth: {}, energy: 100 });

export function viewOf(l: League, key: TeamKey, now: number, userId: string | null): LeagueView {
  const me = l.teams[key];
  const round = l.rounds[Math.min(l.now, l.rounds.length - 1)];
  const cars = Object.values(l.teams).map((t) => ({ key: t.key, axes: axesOf(t.car), t }));
  const best = <K extends string>(keys: readonly K[], of: (t: (typeof cars)[number], k: K) => number) => Object.fromEntries(keys.map((k) => [k, Math.max(...cars.map((c) => of(c, k)))])) as Record<K, number>;
  return {
    ...GONE, id: l.id, now, config: l.config, owner: l.owner !== null && l.owner === userId, season: l.season, phase: l.phase, step: l.step, round: round.n,
    rounds: l.rounds.map(({ ideal: _i, wetness: _w, ...open }) => open), me,
    teams: Object.values(l.teams).map((t): OpenTeam => {
      const find = (id: string) => t.drivers.find((d) => d.id === id) ?? t.drivers[0];
      return {
        key: t.key, manager: t.manager, human: t.userId !== null, bot: t.bot, expected: t.expected, goal: t.goal, points: t.points, paint: t.look ?? null,
        phases: Object.fromEntries(PARTS.map((p) => [p, phaseOf(t.car[p].level)])) as OpenTeam['phases'],
        look: Object.fromEntries(AXES.map((a) => [a, wordOf(cars.filter((c) => c.axes[a] > cars.find((x) => x.t === t)!.axes[a] + 1e-9).length + 1)])) as OpenTeam['look'],
        known: t === me || (me.intel[t.key] ?? 0) >= round.n ? { axes: axesOf(t.car), parts: t.car, engines: t.engines, spares: t.spares, jobs: t.jobs.filter((j) => j.kind === 'part').map((j) => ({ part: j.part, endsAt: j.endsAt })), plans: t.plan.drivers.map((d) => d.stints.map((s) => s.compound).join('-')), until: t === me ? 99 : me.intel[t.key]! } : null,
       
        seats: [openDriver(find(t.seats[0])), openDriver(find(t.seats[1]))], history: t.history.map(({ round: r, pos, points }) => ({ round: r, pos, points })), value: 0,
      };
    }),
    table: standings(l).map((t) => t.key),
    market: l.market.map((m) => ({ ...m, person: m.seller === key ? personOf(l, m) : m.person, wanted: wantedBy(l, m, key) })), marketAt: nextMarket(l, now), news: l.news.slice(0, 40), results: l.results, last: l.last,
    quali: l.race ? { rows: l.race.recipe.quali, grid: l.race.recipe.entries.map((e) => ({ car: e.car, team: e.team, driver: e.driver.name, face: e.driver.face })) } : null,
    race: l.race ? { startAt: l.race.recipe.startAt, lapMs: l.race.recipe.lapMs, laps: l.race.recipe.laps, track: l.race.recipe.track } : null,
    past: l.past, nextSeasonAt: l.nextSeasonAt, best: { axes: best(AXES, (c, a) => c.axes[a]), parts: best(PARTS, (c, p) => c.t.car[p].level) },
    yields: { ...(Object.fromEntries(PARTS.map((p) => [p, yieldOf(l, me, p)])) as Record<PartKey, number>), future: yieldOf(l, me, null) }, why: l.last ? reasons(l.last, l, key) : [],
    speed: Object.fromEntries(Object.values(l.teams).map((t) => [t.key, [...(l.speed?.[t.key] ?? []), Math.round(carRating(t.car) * 100) / 100]])) as LeagueView['speed'],
    wire: l.wire.slice(0, 40),
    bids: l.bids.filter((b) => b.from === key || b.to === key), rule: l.rule, nextRule: l.nextRule,
    vote: l.vote ? { round: l.vote.round, options: l.vote.options, closesAt: l.vote.closesAt, mine: l.vote.votes[key] ?? null, voted: Object.keys(l.vote.votes) } : null,
  };
}

export interface LiveView {
  round: number;
  track: string;
  laps: number;
  lapMs: number;
  startAt: number;
  now: number;
  lap: number;
  /** Frames after the lap the client already has. */
  frames: LapFrame[];
  lines: Line[];
  cars: { car: number; team: TeamKey; driver: string; face: string; no: number }[];
  orders: LiveOrder[];
  /** The rows of the finished race, once the flag has fallen. */
  rows: RaceResultRow[] | null;
  /** What has been said on the wire since the formation lap, newest first. */
  wire: Wire[];
}

const cache = new Map<string, { key: string; run: ReturnType<typeof runRace>; lines: Line[] }>();

/** The race as far as it has been driven at `now`. `from`: the last lap the client has. */
export function liveOf(l: League, now: number, from: number, team: TeamKey | null): LiveView | null {
  const race = l.race;
  if (!race || l.step < 1) return null;
  const { recipe, orders } = race;
  const lap = lapAt(l, now);
  const key = `${recipe.seed}:${l.step}:${orders.length}:${orders.reduce((s, o) => s + o.at, 0)}`;
  let hit = cache.get(l.id);
  if (!hit || hit.key !== key) {
    const run = runRace(recipe, orders);
    hit = { key, run, lines: linesOf(recipe, run.events) };
    if (cache.size > 300) cache.clear();
    cache.set(l.id, hit);
  }
  const started = l.step === 2 && now >= recipe.startAt;
  return {
    ...GONE, round: recipe.round, track: recipe.track, laps: recipe.laps, lapMs: recipe.lapMs, startAt: recipe.startAt, now, lap,
    frames: started ? hit.run.frames.filter((f) => f.lap > from && f.lap <= lap) : [],
    lines: started ? hit.lines.filter((x) => (from === 0 ? x.lap >= 0 : x.lap > from) && x.lap <= lap) : [],
    cars: recipe.entries.map((e: Entry) => ({ car: e.car, team: e.team, driver: e.driver.name, face: e.driver.face, no: e.driver.no })),
    orders: team ? orders.filter((o) => recipe.entries.some((e) => e.car === o.car && e.team === team)) : [],
    rows: started && lap >= recipe.laps ? hit.run.rows : null, wire: l.wire.filter((w) => w.at > recipe.startAt - 10 * 60_000).slice(0, 12),
  };
}

/** How close the settings are, in words the engineer would use; never the number itself. */
export function setupWord(l: League, key: TeamKey): 'bilinmiyor' | 'kusursuz' | 'iyi' | 'idare eder' | 'uzak' {
  // Before the first run nobody knows; saying it here would give the answer away.
  if (l.teams[key].knowledge.setup <= 0) return 'bilinmiyor';
  const q = setupQuality(l.teams[key].plan, l.rounds[Math.min(l.now, l.rounds.length - 1)]);
  return q > 0.95 ? 'kusursuz' : q > 0.85 ? 'iyi' : q > 0.7 ? 'idare eder' : 'uzak';
}
export type { Staff };
