/**
 * What one player may see of a league. The perfect settings, the rain to come
 * and the plans of the others stay on the server.
 */
import { axesOf } from './car';
import { lapAt, personOf, setupQuality, standings } from './league';
import { linesOf } from './commentary';
import type { Line } from './commentary';
import { runRace } from './race';
import type {
  Bid, Car, CarAxes, Driver, Duel, DuelResult, Entry, League, LapFrame, LiveOrder, Listing, News, QualiRow, RaceResultRow, RaceSummary, Round, RuleKey, SeasonRecord, Staff, TeamKey, TeamState, Wire,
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
  axes: CarAxes;
  parts: Car;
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
  market: Listing[];
  news: News[];
  results: League['results'];
  last: RaceSummary | null;
  quali: { rows: QualiRow[]; grid: { car: number; team: TeamKey; driver: string; face: string }[] } | null;
  race: { startAt: number; lapMs: number; laps: number; track: string } | null;
  past: SeasonRecord[];
  nextSeasonAt: number | null;
  /** What has been said, newest first. */
  wire: Wire[];
  /** Duels that stand, and questions this team has asked or been asked. */
  duels: Duel[];
  duelLog: DuelResult[];
  h2h: Record<string, [number, number]>;
  /** Offers to this team and from it. */
  bids: Bid[];
  /** Who has voted is open; for what, only after the count. */
  vote: { round: number; options: RuleKey[]; closesAt: number; mine: RuleKey | null; voted: TeamKey[] } | null;
  rule: League['rule'];
  nextRule: League['nextRule'];
}

const openDriver = (d: Driver): Driver => ({ ...d, growth: {}, energy: 100 });

export function viewOf(l: League, key: TeamKey, now: number, userId: string | null): LeagueView {
  const me = l.teams[key];
  const round = l.rounds[Math.min(l.now, l.rounds.length - 1)];
  return {
    id: l.id, now, config: l.config, owner: l.owner !== null && l.owner === userId, season: l.season, phase: l.phase, step: l.step, round: round.n,
    rounds: l.rounds.map(({ ideal: _i, wetness: _w, ...open }) => open), me,
    teams: Object.values(l.teams).map((t): OpenTeam => {
      const find = (id: string) => t.drivers.find((d) => d.id === id) ?? t.drivers[0];
      return {
        key: t.key, manager: t.manager, human: t.userId !== null, bot: t.bot, expected: t.expected, goal: t.goal, points: t.points, axes: axesOf(t.car), parts: t.car,
        seats: [openDriver(find(t.seats[0])), openDriver(find(t.seats[1]))], history: t.history.map(({ round: r, pos, points }) => ({ round: r, pos, points })), value: 0,
      };
    }),
    table: standings(l).map((t) => t.key),
    market: l.market.map((m) => ({ ...m, person: m.seller === key ? personOf(l, m) : m.person })), news: l.news.slice(0, 40), results: l.results, last: l.last,
    quali: l.race ? { rows: l.race.recipe.quali, grid: l.race.recipe.entries.map((e) => ({ car: e.car, team: e.team, driver: e.driver.name, face: e.driver.face })) } : null,
    race: l.race ? { startAt: l.race.recipe.startAt, lapMs: l.race.recipe.lapMs, laps: l.race.recipe.laps, track: l.race.recipe.track } : null,
    past: l.past, nextSeasonAt: l.nextSeasonAt, wire: l.wire.slice(0, 40), duels: l.duels.filter((d) => d.state === 'on' || d.a === key || d.b === key), duelLog: l.duelLog.slice(0, 22), h2h: l.h2h,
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
  duels: Duel[];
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
    round: recipe.round, track: recipe.track, laps: recipe.laps, lapMs: recipe.lapMs, startAt: recipe.startAt, now, lap,
    frames: started ? hit.run.frames.filter((f) => f.lap > from && f.lap <= lap) : [],
    lines: started ? hit.lines.filter((x) => (from === 0 ? x.lap >= 0 : x.lap > from) && x.lap <= lap) : [],
    cars: recipe.entries.map((e: Entry) => ({ car: e.car, team: e.team, driver: e.driver.name, face: e.driver.face, no: e.driver.no })),
    orders: team ? orders.filter((o) => recipe.entries.some((e) => e.car === o.car && e.team === team)) : [],
    rows: started && lap >= recipe.laps ? hit.run.rows : null, wire: l.wire.filter((w) => w.at > recipe.startAt - 10 * 60_000).slice(0, 12), duels: l.duels,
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
