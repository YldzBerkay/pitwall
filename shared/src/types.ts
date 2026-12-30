/**
 * Everything a league is made of.
 *
 * A league is ONE plain JSON document. Every change goes through a pure
 * function in this package (`act` for people and bots, `advance` for the
 * clock), so the server, the tests and the balance simulator run exactly the
 * same game. Nothing here reads the clock or ambient randomness: time arrives
 * as a millisecond number, chance comes from the league's own seed.
 */

// ── Car ────────────────────────────────────────────────────────────────────

export type PartKey = 'frontWing' | 'floor' | 'sidepod' | 'rearWing' | 'suspension' | 'powerUnit';
export const PARTS: readonly PartKey[] = ['frontWing', 'floor', 'sidepod', 'rearWing', 'suspension', 'powerUnit'];

/** What the car is good at. Tracks ask for the first three; the last two decide how the race goes on. */
export type AxisKey = 'corner' | 'straight' | 'traction' | 'tyre' | 'reliability';
export const AXES: readonly AxisKey[] = ['corner', 'straight', 'traction', 'tyre', 'reliability'];
export type CarAxes = Record<AxisKey, number>;

export interface CarPart {
  /** 1..20; every four levels are one phase of the car ("Evre"), which is a new shape on the 3D model. */
  level: number;
  /** Development points collected towards the next level. */
  xp: number;
  /** -1..1: which of its two characters the part has been drawn towards (`SIDES` in car.ts). */
  lean: number;
  /** 0..100: how well proven it is. New work lowers it, laps bring it back; unproven parts break. */
  trust: number;
}
/** Where a part job pulls the part: towards the first character, the second, or neither. */
export type Lean = -1 | 0 | 1;
export type Car = Record<PartKey, CarPart>;

// ── People ─────────────────────────────────────────────────────────────────

export type SkillKey = 'pace' | 'craft' | 'tyre' | 'focus' | 'wet' | 'start';
export const SKILLS: readonly SkillKey[] = ['pace', 'craft', 'tyre', 'focus', 'wet', 'start'];

export interface Driver {
  id: string;
  kind: 'driver';
  name: string;
  /** Country code, three letters. */
  nat: string;
  /** Which portrait of the cast. */
  face: string;
  no: number;
  age: number;
  skills: Record<SkillKey, number>;
  /** The overall this driver can reach. */
  potential: number;
  /** 0-100. How the last races went; moves pace by a few hundredths. */
  form: number;
  /** 0-100. Races and training cost it, days give it back. */
  energy: number;
  /** Money per race. */
  wage: number;
  /** Progress of the skill being trained, in points of that skill (0..1). */
  growth: Partial<Record<SkillKey, number>>;
  /** Races this driver still sits out after a heavy crash. */
  injured: number;
  /** Has said that this season is the last one. */
  last?: true;
  /** The season in which this driver came up. */
  rookie?: number;
  /** Round in which the team got this driver: no resale in the same round. */
  since: number;
  stats: { races: number; wins: number; podiums: number; poles: number; points: number; dnf: number; /** Places gained on what the team was expected to do, all races together. */ beat?: number };
}

export type StaffRole = 'designer' | 'engineer' | 'coach' | 'chief';
export const ROLES: readonly StaffRole[] = ['designer', 'engineer', 'coach', 'chief'];

export interface Staff {
  id: string;
  kind: 'staff';
  role: StaffRole;
  name: string;
  nat: string;
  face: string;
  age: number;
  /** 1-100. */
  skill: number;
  wage: number;
  since: number;
}

// ── Facilities and jobs ────────────────────────────────────────────────────

export type FacilityKey = 'tunnel' | 'factory' | 'simulator' | 'pitHall' | 'marketing';
export const FACILITIES: readonly FacilityKey[] = ['tunnel', 'factory', 'simulator', 'pitHall', 'marketing'];

/** How a new part is made. Safe is slow and certain, bold is quick and a gamble, grey stands on the line of the rules. */
export type Approach = 'safe' | 'normal' | 'bold' | 'grey';
export const APPROACHES: readonly Approach[] = ['bold', 'normal', 'safe', 'grey'];

export type JobKind = 'part' | 'future' | 'train' | 'crew' | 'build' | 'spy' | 'repair' | 'test' | 'practice' | 'engine' | 'paint' | 'sale' | 'retire';
/** What a player's car is painted like. The team keeps its own colours everywhere else. */
export interface Look { primary: string; secondary: string; accent: string; pattern: string }

export interface Job {
  id: string;
  kind: JobKind;
  startedAt: number;
  endsAt: number;
  cost: number;
  part?: PartKey;
  approach?: Approach;
  lean?: Lean;
  driverId?: string;
  skill?: SkillKey;
  facility?: FacilityKey;
  /** Spy: the team looked at. */
  target?: TeamKey;
  /** Repair and engine: which car, 0 or 1. */
  car?: 0 | 1;
  /** Practice: which session, driven for what. */
  session?: 0 | 1 | 2;
  program?: 'setup' | 'long' | 'parts';
  /** Paint: how the car will look; null is the team's own. */
  look?: Look | null;
  /** How many ads already shortened it. */
  ads: number;
  /** Idle mechanics chose it while the player was away. */
  own?: true;
}

/** What came out of a finished job. Applied at once; the player opens it later like a parcel. */
export interface JobResult {
  id: string;
  kind: JobKind;
  at: number;
  seen: boolean;
  part?: PartKey;
  approach?: Approach;
  driverId?: string;
  name?: string;
  skill?: SkillKey;
  facility?: FacilityKey;
  target?: TeamKey;
  car?: 0 | 1;
  session?: 0 | 1 | 2;
  program?: 'setup' | 'long' | 'parts';
  /** Who took the seat of a driver who has stopped. */
  next?: string;
  /** What a sold driver brought. */
  paid?: number;
  /** The mechanics chose this job themselves, for this much money. */
  own?: number;
  /** Points won, expected points, and the level before and after. */
  gain?: number;
  expected?: number;
  from?: number;
  to?: number;
  /** Trust of the part before and after. */
  trust?: [number, number];
  lean?: Lean;
  spy?: SpyReport;
}

export interface SpyReport {
  ok: boolean;
  target: TeamKey;
  axes?: CarAxes;
  setupHint?: string;
  strategies?: string[];
  /** The part whose drawings were brought home, and the points it is worth. */
  part?: PartKey;
  bonus?: number;
  /** The part that stood on the edge of the rules, if one did. */
  grey?: PartKey;
}

// ── Sponsors ───────────────────────────────────────────────────────────────

export type ZoneKey = 'sidepod' | 'nose' | 'rearWing' | 'engineCover' | 'frontWing' | 'halo' | 'endplate' | 'mirrors';
export const ZONES: readonly ZoneKey[] = ['sidepod', 'nose', 'rearWing', 'engineCover', 'frontWing', 'halo', 'endplate', 'mirrors'];

export type DealType = 'fixed' | 'points' | 'podium' | 'beat';

export interface SponsorDeal {
  id: string;
  brand: string;
  zone: ZoneKey;
  type: DealType;
  /** Paid after every race, whatever happens. */
  fee: number;
  /** Paid when the condition is met. */
  bonus: number;
  /** Paid on signing. */
  signing: number;
  /** Races left. */
  races: number;
  /** `beat`: the rival to finish ahead of. */
  rival?: TeamKey;
}

// ── Weekend ────────────────────────────────────────────────────────────────

export type Compound = 'soft' | 'medium' | 'hard' | 'inter' | 'wet';
export type PaceMode = 'save' | 'normal' | 'push';
export type QualiRisk = 'safe' | 'normal' | 'max';
/** What a practice run is for. */
export type Program = 'setup' | 'long' | 'parts';
export type SetupKey = 'wing' | 'ride' | 'gear';
export const SETUP: readonly SetupKey[] = ['wing', 'ride', 'gear'];

export interface Stint {
  compound: Compound;
  /** Laps planned; the last stint runs to the flag. */
  laps: number;
}

export interface DriverPlan {
  stints: Stint[];
  pace: PaceMode;
  /** Pit at once when the safety car comes and the stop is due soon. */
  scPit: boolean;
  /** How early to go to wet tyres. */
  rain: 'early' | 'normal' | 'late';
}

export interface TeamPlan {
  setup: Record<SetupKey, number>;
  quali: QualiRisk;
  /** One per car. */
  drivers: [DriverPlan, DriverPlan];
  /** The settings were moved by hand; otherwise they follow the engineer's advice. */
  hand: boolean;
  /** The team set or confirmed the plan itself this round. */
  own: boolean;
}

export interface PracticeRun {
  session: 0 | 1 | 2;
  program: Program;
  /** Done by the player (full value) or by the assistant (part of it). */
  own: boolean;
}

/** What practice has shown so far this round. */
export interface Knowledge {
  /** Width of the band the engineer can name for each setting, and its middle. */
  bands: Record<SetupKey, [number, number]>;
  setup: number;
  tyre: number;
  runs: PracticeRun[];
}

export type Sky = 'sun' | 'cloud' | 'light' | 'rain';

export interface Round {
  n: number;
  track: string;
  /** Local midnight that begins this race day, and its fixed moments. */
  day: number;
  practice: [number, number, number];
  qualiAt: number;
  raceAt: number;
  endAt: number;
  /** What the forecast says: chance of rain in the race, 0-1. */
  rainChance: number;
  /** Wetness at tenths of the race, 0-1; hidden from players. */
  wetness: number[];
  /** The perfect settings, 0-100; hidden from players. */
  ideal: Record<SetupKey, number>;
}

// ── Teams ──────────────────────────────────────────────────────────────────

export type TeamKey = string;

export type BotStyle = 'builder' | 'trader' | 'racer' | 'talent' | 'steady';

export interface Finance {
  at: number;
  round: number;
  kind: 'prize' | 'sponsor' | 'objective' | 'wages' | 'part' | 'train' | 'crew' | 'build' | 'spy' | 'repair' | 'buy' | 'sell' | 'signing' | 'start' | 'leader' | 'daily' | 'ad' | 'break' | 'rule' | 'event' | 'engine' | 'fine' | 'protest';
  amount: number;
  note?: string;
}

export interface TeamState {
  key: TeamKey;
  /** The player who runs it, or null: a bot does. */
  userId: string | null;
  manager: string | null;
  bot: BotStyle;
  /** 0..1: how well the bot thinks. */
  botSkill: number;
  /** Where the team was expected to finish when the season began, 1..11. */
  expected: number;
  /** Season goal: this position in the constructors' table or better. */
  goal: number;
  money: number;
  car: Car;
  /** 0-100, one per car: crash damage. */
  condition: [number, number];
  /** Health of the engine in each car, and how many new ones are left before it costs places on the grid. */
  engines: [number, number];
  spares: [number, number];
  /** Engines fitted this season beyond the allowance. */
  extra?: [number, number];
  /** Places each car starts further back in the next race. */
  drop: [number, number];
  /** Parts on the edge of the rules, open to the scrutineers until that round. */
  grey: { part: PartKey; points: number; until: number }[];
  /** Garages somebody has looked into: open until that round. */
  intel: Partial<Record<TeamKey, number>>;
  /** The curtain is drawn until that round. */
  veil: number;
  /** Protests made: target and round. */
  protests: { target: TeamKey; round: number }[];
  drivers: Driver[];
  /** Ids of the two who race. */
  seats: [string, string];
  staff: Partial<Record<StaffRole, Staff>>;
  /** Pit crew, 1-100. */
  crew: number;
  facilities: Record<FacilityKey, number>;
  jobs: Job[];
  /** Part jobs that start by themselves when a bench is free. */
  queue: { part: PartKey; approach: Approach; lean?: Lean }[];
  /** Work already done on next season's car. */
  future: number;
  /** The question of the day, and what was answered. */
  choice: Choice | null;
  /** Things said on the wire this round. */
  said: number;
  results: JobResult[];
  sponsors: Partial<Record<ZoneKey, SponsorDeal>>;
  offers: SponsorDeal[];
  plan: TeamPlan;
  knowledge: Knowledge;
  /** Points won for the part from a spy, used by the next job on it. */
  spyBonus: Partial<Record<PartKey, number>>;
  /** The player's own paint; without it the car wears the team's. */
  look?: Look | null;
  /** Secret tests left this season. */
  tests: number;
  points: number;
  /** Position in every finished round, best car first. */
  history: { round: number; pos: [number, number]; points: number; money: number }[];
  finance: Finance[];
  /** Last time the player did something here. */
  seenAt: number;
  /** Time skips bought and ads used since the last race. */
  skips: number;
  adSkips: number;
  /** Today's list of small tasks that are done. */
  tasks: string[];
  /** Wants to stay for the next season (asked in the winter break). */
  stay: boolean;
  joinedRound: number;
  /** Rounds in which the player did at least one thing, and whether this round counts already. */
  activeRounds: number;
  activeNow: boolean;
  /** Part jobs started today, for the daily list. */
  started: number;
  /** The bonus for watching an ad after the last race: money, or 0 once taken. */
  raceAd: number;
  /** The questions of the last days, so that none comes back too soon. */
  asked?: string[];
}

// ── Market ─────────────────────────────────────────────────────────────────

export interface Listing {
  id: string;
  person: Driver | Staff;
  price: number;
  value: number;
  seller: TeamKey | null;
  at: number;
  /** Gone after this round. */
  until: number;
  /** What was asked at first; it falls while nobody buys. */
  first?: number;
  /** Here for one race day only. */
  star?: true;
}

// ── Race ───────────────────────────────────────────────────────────────────

export interface Entry {
  car: number;
  team: TeamKey;
  driver: Driver;
  axes: CarAxes;
  crew: number;
  /** 0..1, how close the setup is to the perfect one. */
  setup: number;
  /** 0..100, how well proven the parts are together. */
  trust: number;
  tyreKnow: number;
  condition: number;
  /** 0..100, health of the engine. */
  engine: number;
  plan: DriverPlan;
  quali: QualiRisk;
  own: boolean;
  /** How well the pit wall of this car reads the race, 0..1. */
  wall: number;
}

export interface QualiRow {
  car: number;
  pos: number;
  /** Seconds. */
  time: number;
  out: 1 | 2 | 3;
  crashed: boolean;
}

export type OrderKind = 'pit' | 'pace' | 'cancel';
export interface LiveOrder {
  lap: number;
  car: number;
  kind: OrderKind;
  compound?: Compound;
  pace?: PaceMode;
  at: number;
}

export interface RaceRecipe {
  season: number;
  round: number;
  track: string;
  seed: number;
  startAt: number;
  lapMs: number;
  laps: number;
  wetness: number[];
  entries: Entry[];
  grid: number[];
  quali: QualiRow[];
  /** What the places pay, when the teams have voted for something else than usual. */
  points?: number[];
}

export interface RaceState {
  recipe: RaceRecipe;
  orders: LiveOrder[];
}

export type Flag = 'green' | 'yellow' | 'vsc' | 'sc' | 'red';

export type EventKind =
  | 'start' | 'launch' | 'overtake' | 'lead' | 'pit' | 'slowPit' | 'undercut' | 'crash' | 'heavy' | 'mechanical' | 'mistake'
  | 'sc' | 'vsc' | 'red' | 'green' | 'rainStart' | 'rainHeavy' | 'rainStop' | 'crossover' | 'cliff' | 'fastest' | 'battle'
  | 'final' | 'flag' | 'order' | 'stat';

export interface RaceEvent {
  lap: number;
  kind: EventKind;
  car?: number;
  other?: number;
  value?: number;
  text?: string;
  compound?: Compound;
}

/** One car on one lap: [car, gap to leader in s, lap time in s, compound index, tyre age, stops, state] */
export type LapRow = [number, number, number, number, number, number, number];
export interface LapFrame {
  lap: number;
  flag: Flag;
  wet: number;
  /** In running order. */
  rows: LapRow[];
}

export interface RaceResultRow {
  car: number;
  team: TeamKey;
  driverId: string;
  driver: string;
  face: string;
  grid: number;
  pos: number;
  /** Seconds behind the winner; null when out. */
  gap: number | null;
  laps: number;
  points: number;
  stops: Compound[];
  best: number;
  status: 'finished' | 'crash' | 'heavy' | 'mechanical';
  /** Seconds won (+) or lost (-) against the middle of the field; only for those who finished. */
  ledger?: Ledger;
}
/** What the pit wall's own decisions were worth: tyres, stops and tempo; the tyre in the rain; the crew's hands; the age of the engine. */
export interface Ledger { plan: number; wet: number; crew: number; engine: number }

export interface RaceSummary {
  season: number;
  round: number;
  track: string;
  rows: RaceResultRow[];
  quali: { car: number; pos: number; time: number }[];
  fastest: { car: number; time: number; lap: number } | null;
  events: RaceEvent[];
  /** Running order at every lap, for the position chart: car numbers. */
  order: number[][];
  overtakes: number;
  wet: boolean;
  sc: number;
}

// ── News ───────────────────────────────────────────────────────────────────

export type NewsKind = 'preview' | 'report' | 'transfer' | 'upgrade' | 'sponsor' | 'rumour' | 'season' | 'join' | 'quali' | 'leader' | 'vote' | 'rules' | 'scrutiny';
export interface News {
  id: string;
  at: number;
  round: number;
  kind: NewsKind;
  title: string;
  body: string[];
  /** Who tells it: one of the two presenters or the paddock reporter. */
  by: 'p1' | 'p2' | 'desk';
  teams: TeamKey[];
  drivers: string[];
  /** Whispers: who, and which part. */
  data?: { team: TeamKey; part: PartKey }[];
}

// ── The paddock: what teams do with and to each other ──────────────────────

/** One ready-made line on the league's wire. Free text would need a guard at every door. */
export interface Wire { id: string; at: number; round: number; from: TeamKey; key: string; to?: TeamKey }
/** Two teams against each other in one race: whose better car finishes first. */
/** An offer for somebody who is not on the market: money, and if wished a driver in return. */
export interface Bid { id: string; from: TeamKey; to: TeamKey; person: string; price: number; give?: string; at: number; until: number }
/** What the teams may vote into the rules for a few races. */
export type RuleKey = 'catchUp' | 'equal' | 'points12' | 'show' | 'practice' | 'youth' | 'pitPrize' | 'proven';
export const RULES: readonly RuleKey[] = ['catchUp', 'equal', 'points12', 'show', 'practice', 'youth', 'pitPrize', 'proven'];
export interface Vote { round: number; options: RuleKey[]; votes: Partial<Record<TeamKey, RuleKey>>; closesAt: number }
/** A question that lies on the desk in the morning. */
export interface Choice { key: string; round: number; driverId?: string; pick: number | null; /** the risk of the answer came true */ bad?: boolean; at: number }

// ── League ─────────────────────────────────────────────────────────────────

export type LeagueLength = 'sprint' | 'normal' | 'full';

export interface LeagueConfig {
  name: string;
  /** Hour of the race on the league's own clock, 0-23, and that clock's distance from UTC in minutes. */
  raceHour: number;
  utcOffset: number;
  length: LeagueLength;
  isPrivate: boolean;
  /** Only friends' leagues may turn paid time skips off. */
  fair: boolean;
  language: 'tr';
}

export type Phase = 'racing' | 'break' | 'closed';

export interface Grant {
  id: string;
  userId: string;
  at: number;
  kind: 'race' | 'quarter' | 'season' | 'daily' | 'protest';
  jeton: number;
  xp: number;
  season: number;
  round: number;
  team: TeamKey;
  /** Best position, points, wins and podiums, poles: for the career page. */
  data: Record<string, number>;
}

export interface SeasonRecord {
  season: number;
  constructors: { team: TeamKey; userId: string | null; manager: string | null; points: number; goal: number; expected: number }[];
  drivers: { name: string; team: TeamKey; points: number; wins: number }[];
  at: number;
}

export interface League {
  v: 4;
  id: string;
  seed: number;
  /** Counts every random draw that belongs to no other thing. */
  draws: number;
  config: LeagueConfig;
  createdAt: number;
  owner: string | null;
  season: number;
  phase: Phase;
  /** 0 before the first race day begins. */
  rounds: Round[];
  /** Index into `rounds` of the round now being prepared. */
  now: number;
  teams: Record<TeamKey, TeamState>;
  market: Listing[];
  /** Everybody without a team who is not on the market today. */
  pool: (Driver | Staff)[];
  /** 0 getting ready, 1 qualifying is over, 2 the race is on. */
  step: 0 | 1 | 2;
  /** The next full hour on which bots think and buyers call. */
  tick: number;
  /** What the league owes to accounts; the server pays it out and empties the list. */
  grants: Grant[];
  race: RaceState | null;
  last: RaceSummary | null;
  results: { round: number; track: string; podium: [string, string, string]; teams: [TeamKey, TeamKey, TeamKey]; pole: string; fastest: string }[];
  news: News[];
  past: SeasonRecord[];
  wire: Wire[];
  bids: Bid[];
  /** Pairs of people who have traded a driver this season (`pairKey`), and drivers who may not go back: `team:driver`. */
  deals: string[];
  sold: string[];
  /** How good every car was: at the start of the season and after each race (`carRating`). */
  speed?: Record<TeamKey, number[]>;
  /** The newcomers who have come up in this league so far. */
  born?: string[];
  vote: Vote | null;
  /** The rule in force and the last round it counts for. */
  rule: { key: RuleKey; until: number } | null;
  /** Next season this part is drawn anew by everybody; known from the middle of the season on. */
  nextRule: PartKey | null;
  /** The clock has been brought up to here. */
  at: number;
  /** When the next season starts (in the break). */
  nextSeasonAt: number | null;
}
