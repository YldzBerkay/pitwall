/**
 * Prices, durations and payouts.
 *
 * Two currencies, and they never meet:
 *  - Bütçe (M): earned by racing, spent on the team, gone at the end of the
 *    season. It is never sold and cannot be bought with Jeton: a store may not
 *    sell money that expires, and nobody should buy a championship.
 *  - Jeton: kept for ever, on the account and not in the league. Bought, won at
 *    the end of a season, or earned with ads. It opens leagues and slots, buys
 *    clothes and paint, and shortens waiting within a daily limit.
 */
import type { Approach, Driver, FacilityKey, Job, JobKind, SkillKey, Staff, StaffRole, TeamKey, TeamState } from './types';
import { SKILLS } from './types';
import { clamp, round2 } from './rng';

export const HOUR = 3_600_000;
export const MIN = 60_000;
export const DAY = 24 * HOUR;

// ── People ─────────────────────────────────────────────────────────────────

export const SKILL_LABEL: Record<SkillKey, string> = { pace: 'Hız', craft: 'Mücadele', tyre: 'Lastik', focus: 'İstikrar', wet: 'Yağmur', start: 'Kalkış' };
export const SKILL_WEIGHT: Record<SkillKey, number> = { pace: 0.42, craft: 0.17, tyre: 0.14, focus: 0.14, wet: 0.07, start: 0.06 };
export const overall = (d: Pick<Driver, 'skills'>): number => Math.round(SKILLS.reduce((s, k) => s + d.skills[k] * SKILL_WEIGHT[k], 0));
const exact = (d: Pick<Driver, 'skills'>): number => SKILLS.reduce((s, k) => s + d.skills[k] * SKILL_WEIGHT[k], 0);

export const ROLE_LABEL: Record<StaffRole, string> = { designer: 'Tasarım şefi', engineer: 'Strateji şefi', coach: 'Sürücü koçu', chief: 'Baş mekanik' };
export const ROLE_TEXT: Record<StaffRole, string> = {
  designer: 'Araba daha çok gelişir.',
  engineer: 'Antrenman daha verimli, yarış kararları daha doğru.',
  coach: 'Sürücüler daha hızlı gelişir.',
  chief: 'Pit durağı ve onarım hızlanır.',
};

export function driverValue(d: Driver): number {
  const o = exact(d);
  const room = Math.max(0, d.potential - o);
  const young = d.age <= 21 ? 1 + room * 0.035 : d.age <= 25 ? 1 + room * 0.024 : d.age <= 29 ? 1 + room * 0.01 : 1;
  const old = d.age >= 40 ? 0.5 : d.age >= 37 ? 0.62 : d.age >= 34 ? 0.78 : d.age >= 31 ? 0.9 : 1;
  return round2(1.35 * Math.exp((o - 65) / 9.6) * young * old * (d.injured ? 0.85 : 1) * (d.last ? 0.8 : 1));
}
export const staffValue = (s: Staff): number => round2(0.55 * Math.exp((s.skill - 50) / 17));
export const valueOfPerson = (x: Driver | Staff): number => (x.kind === 'driver' ? driverValue(x) : staffValue(x));
export const driverWage = (d: Driver): number => round2(0.06 + driverValue(d) * 0.046);
export const staffWage = (s: Staff): number => round2(0.03 + staffValue(s) * 0.045);

// ── Facilities ─────────────────────────────────────────────────────────────

export const MAX_FACILITY = 5;
export const FACILITY_LABEL: Record<FacilityKey, string> = { tunnel: 'Rüzgâr tüneli', factory: 'Atölye', simulator: 'Simülatör', pitHall: 'Pit garajı', marketing: 'Pazarlama' };
export const FACILITY_TEXT: Record<FacilityKey, string> = {
  tunnel: 'Araba her seviyede %6 daha çok gelişir.',
  factory: 'Parçalar her seviyede %6 daha çabuk biter. 4. seviyede üçüncü mekanik gelir.',
  simulator: 'Sürücüler her seviyede %10 daha hızlı gelişir.',
  pitHall: 'Pit durağı ve onarım kısalır.',
  marketing: 'Her seviyede bir reklam alanı açılır, sponsorlar %7 fazla öder.',
};
export const buildCost = (to: number): number => [0, 2.2, 3.8, 5.8, 8.4, 11.5][to] ?? 99;
export const buildHours = (to: number): number => [0, 5, 9, 14, 20, 28][to] ?? 99;

// ── Handicap: the wind tunnel table of the real sport ──────────────────────

/**
 * The lower a team stands, the more time it gets in the tunnel. 1st 58%,
 * 11th 125%. This is what lets the last team catch the first one, as long as
 * somebody works on the car every day.
 */
export const tunnelShare = (standing: number): number => [0.58, 0.68, 0.77, 0.85, 0.92, 0.98, 1.04, 1.1, 1.15, 1.2, 1.25][clamp(Math.round(standing), 1, 11) - 1];

/** Learning from others: for every level a part is behind the best one in the league, 3% more, at most 30%. */
export const copyShare = (behind: number): number => 1 + clamp(behind * 0.03, 0, 0.3);

// ── Jobs ───────────────────────────────────────────────────────────────────

/**
 * Three ways to make a part, for three kinds of day: a gamble that is ready at
 * once, an ordinary shift, and a long one for people who look in once a day.
 */
export const APPROACH: Record<Approach, { label: string; text: string; time: number; cost: number; lo: number; hi: number }> = {
  bold: { label: 'Hızlı', text: 'sonucu belirsiz', time: 0.66, cost: 0.9, lo: 0.2, hi: 1.66 },
  normal: { label: 'Normal', text: '', time: 1, cost: 1, lo: 0.78, hi: 1.24 },
  grey: { label: 'Riskli', text: '%17 ceza riski', time: 1, cost: 1, lo: 1.35, hi: 1.65 },
  safe: { label: 'Uzun', text: 'gece için ideal', time: 2.3, cost: 1.85, lo: 1.72, hi: 1.98 },
};

export const PART_XP = 140;
export const partCost = (level: number, a: Approach): number => round2((0.31 + 0.072 * level) * APPROACH[a].cost);
export const partHours = (level: number, a: Approach, factory: number): number => (1.1 + 0.3 * level) * APPROACH[a].time * (1 - 0.06 * factory);
/**
 * Work on next season's car. It takes a bench from this season and pays in the
 * winter: every new season begins with new drawings, and whoever has thought
 * about them early starts higher.
 */
export const FUTURE_FROM = 4;
export const futureLevels = (points: number): number => 1.9 * (1 - Math.exp(-Math.max(0, points) / 1900));
/** How much of the new rule's blow is taken out by the work done. */
export const futureShield = (points: number): number => 1 - Math.exp(-Math.max(0, points) / 1300);
export const partSlots = (factory: number): number => (factory >= 4 ? 3 : 2);
/** Mean points one job brings. */
/** `spread`: how far the wind tunnel table reaches; 1 is usual, the teams may vote for more or less. */
export const partYield = (tunnel: number, designer: number, standing: number, behind: number, spread = 1): number =>
  PART_XP * (1 + tunnel * 0.06) * (1 + designer * 0.0026) * Math.max(0.4, 1 + (tunnelShare(standing) - 1) * spread) * copyShare(behind);
export const SPREAD = { catchUp: 1.45, equal: 0.35 } as const;
/** Jobs that may wait for a free bench: one for everybody, so that whoever looks in once a day does not leave the benches cold; from the second level of the workshop one per bench. */
export const QUEUE_FACTORY = 0;
export const queueSize = (factory: number): number => (factory >= QUEUE_FACTORY ? partSlots(factory) : 1);

export const TRAIN_HOURS = 4;
export const TRAIN_ENERGY = 11;
export const trainCost = (d: Driver): number => round2(0.12 + Math.max(0, exact(d) - 60) * 0.006);
/** Points of one skill from one training, 0..1.4. */
export function trainGain(d: Driver, skill: SkillKey, simulator: number, coach: number): number {
  const age = d.age <= 20 ? 1.45 : d.age <= 23 ? 1.25 : d.age <= 27 ? 1 : d.age <= 31 ? 0.7 : d.age <= 34 ? 0.42 : 0.25;
  const room = clamp((d.potential - exact(d)) / 11, 0, 1.25);
  const top = clamp((99 - d.skills[skill]) / 14, 0, 1);
  return round2(0.72 * age * (0.12 + room) * top * (1 + simulator * 0.1) * (1 + coach * 0.004));
}

export const CREW_HOURS = 3;
export const crewCost = (crew: number): number => round2(0.08 + crew * 0.0016);
export const crewGain = (crew: number, pitHall: number, chief: number): number => round2(Math.max(0.12, (100 - crew) * 0.034) * (1 + pitHall * 0.09) * (1 + chief * 0.0032));

// ── On the edge of the rules ───────────────────────────────────────────────

/** Races a grey part stays open to the scrutineers, how often they find it in one race, and what it costs then. */
export const GREY_RACES = 3;
export const GREY_CHANCE = 0.06;
export const GREY_FINE = 2;
/** A protest against one part of a rival: the money comes back when it was right, with points for the career. */
export const PROTEST_COST = 0.6;
export const PROTEST_XP = 25;
export const PROTEST_REST = 3;
export const VEIL_COST = 0.4;
export const VEIL_CHANCE = 0.3;
/** Races for which a look into a garage stays true enough to be worth something. */
export const INTEL_RACES = 3;

// ── Engines ────────────────────────────────────────────────────────────────

/** Engines a car may use in a season; one more starts ten places back. */
export const engineCount = (rounds: number): number => (rounds <= 12 ? 2 : rounds <= 20 ? 3 : 4);
export const ENGINE_COST = 1.4;
/** Engines are shared out over the season: a tired one goes when the fresh ones reach the last flag, a dead one always. */
export const wantsEngine = (health: number, spares: number, rounds: number, left: number, tired = 26): boolean => spares > 0 && health < tired && (health < 12 || spares * (rounds / engineCount(rounds)) >= left);
/** Places lost on the grid for an engine beyond the allowance: ten for the first, five for every further one, as in the real rules. */
export const ENGINE_DROP = 10;
export const engineDrop = (extra: number): number => (extra > 0 ? 5 : ENGINE_DROP);
/** What a full race takes out of an engine: long straights hurt it, a calm race spares it. Changed in time, no engine has to go below a fifth. */
export const engineWear = (rounds: number, straight: number, pace: 'save' | 'normal' | 'push'): number => ((80 * engineCount(rounds)) / rounds) * (0.85 + 0.42 * straight) * (pace === 'push' ? 1.2 : pace === 'save' ? 0.8 : 1);
/** Below this an engine may fail in the next race. */
export const ENGINE_LOW = 12;
/** How many of the coming races an engine still carries. `straights`: how much each of them asks of it. */
export function engineRaces(health: number, rounds: number, straights: number[], pace: 'save' | 'normal' | 'push' = 'normal'): number {
  let n = 0;
  for (const s of straights) {
    health -= engineWear(rounds, s, pace);
    if (health < ENGINE_LOW) break;
    n++;
  }
  return n;
}
/** After how many more races the fresh engines on the shelf reach the last flag; null when there are none. */
export function engineFrom(spares: number, rounds: number, straights: number[]): number | null {
  if (spares <= 0) return null;
  for (let k = 0; k < straights.length; k++) {
    let at = k;
    for (let i = 0; i < spares && at < straights.length; i++) at += Math.max(1, engineRaces(100, rounds, straights.slice(at)));
    if (at >= straights.length) return k;
  }
  return straights.length;
}
/** Points of straight-line speed a tired engine has lost. */
export const engineLoss = (health: number): number => Math.max(0, 70 - health) * 0.14;
export const engineRisk = (health: number): number => 0.75 + 1.6 * ((100 - health) / 100) ** 2;

export const SPY_HOURS = 5;
export const SPY_COST = 0.55;
export const SPY_CHANCE = 0.72;

export const repairCost = (condition: number): number => round2(0.05 + (100 - condition) * 0.013);
export const repairHours = (condition: number, pitHall: number, chief: number): number => (0.5 + (100 - condition) * 0.045) * (1 - pitHall * 0.06) * (1 - chief * 0.002);

export const TEST_COST = 1.4;
export const TESTS_PER_SEASON = 3;
/** Nothing on the road or in the garage is done at once. */
export const TEST_HOURS = 2;
export const TEST_XP = 70;
export const PRACTICE_HOURS = 1 / 6;
export const ENGINE_HOURS = 0.5;
export const PAINT_HOURS = 0.5;

/** A normal stop by this crew, seconds. */
export const stopTime = (crew: number): number => round2(3.35 - crew * 0.0125 + 0.17);

// ── Shortening the wait ────────────────────────────────────────────────────

/** Between two races. Everybody meets the same ceiling, paying or not. */
export const SKIPS_PER_RACE = 2;
export const AD_SKIPS_PER_RACE = 3;
export const AD_SKIP_MS = 30 * MIN;
export const skipPrice = (job: Pick<Job, 'endsAt'>, now: number): number => Math.max(5, Math.ceil((job.endsAt - now) / (12 * MIN)));

// ── Income ─────────────────────────────────────────────────────────────────

/** Per car, by finishing position. */
export const prizeOf = (pos: number, out: boolean): number => (out ? 1 : round2(1.15 + 1.35 * ((22 - pos) / 21) ** 1.4));
/** Paid when the better car reaches the target of the day. */
export const TARGET_BONUS = 1.1;
/** What the owner asks for in one race: the better car here or higher. */
export const raceTarget = (goal: number): number => clamp(goal * 2 - 1, 1, 20);

/** Money a team begins with, `season` 1 or later: later seasons start more even. */
export const startMoney = (base: number, expected: number, first: boolean): number => (first ? base : round2(42 - expected * 0.8));

/** What the owner expects at the end of the season: a little more than the paper says, most of all from small teams. */
export const seasonGoal = (expected: number): number => [1, 2, 3, 4, 4, 5, 6, 7, 7, 8, 9][clamp(expected, 1, 11) - 1];

/** Rent, power and people of the buildings, per level and race. */
export const UPKEEP = 0.05;

// ── Jeton ──────────────────────────────────────────────────────────────────

export interface Pack { sku: string; name: string; jeton: number; tl: string; usd: string; note?: string }
export const PACKS: readonly Pack[] = [
  { sku: 'com.yberkayarda.pitwall.jeton100', name: 'Cep', jeton: 100, tl: '₺59,99', usd: '$0.99' },
  { sku: 'com.yberkayarda.pitwall.jeton550', name: 'Pit', jeton: 550, tl: '₺249,99', usd: '$4.99', note: '%10 fazla' },
  { sku: 'com.yberkayarda.pitwall.jeton1200', name: 'Garaj', jeton: 1200, tl: '₺499,99', usd: '$9.99', note: '%20 fazla' },
  { sku: 'com.yberkayarda.pitwall.jeton2600', name: 'Fabrika', jeton: 2600, tl: '₺999,99', usd: '$19.99', note: '%30 fazla' },
];
export const START_JETON = 60;
export const LEAGUE_PRICE = 200;
export const LEAGUE_ADS = 5;
export const LEAGUE_ADS_HOURS = 72;
/** One free league a day at most: the network looks at who watches without end. */
export const LEAGUE_ADS_PER_DAY = LEAGUE_ADS;
export const SLOT_PRICE = 300;
export const FREE_SLOTS = 2;
export const MAX_SLOTS = 4;
export const JETON_PER_AD = 2;
export const JETON_ADS_PER_DAY = 3;
export const ADS_PER_DAY = 8;
/** Every seventh day in a row with the daily list done. */
export const STREAK_DAYS = 7;
export const STREAK_JETON = 30;
export const RACE_AD_SHARE = 0.5;

const SEASON_JETON = [150, 100, 70, 50, 40, 32, 26, 22, 20, 20, 20];
/** What a season pays into the account. */
export function seasonJeton(pos: number, goal: number, expected: number, humans: number, active: number): { total: number; place: number; goal: number; climb: number; scale: number } {
  // The same place is worth more in a weaker car: the easy seat must not be the best paid one.
  const place = Math.round((SEASON_JETON[pos - 1] ?? 20) * (0.6 + expected * 0.06));
  const met = pos <= goal ? 40 : 0;
  const climb = Math.max(0, expected - pos) * 12;
  const scale = active < 0.6 ? 0 : humans >= 6 ? 1 : humans >= 3 ? 0.7 : 0.4;
  return { total: Math.round((place + met + climb) * scale), place, goal: met, climb, scale };
}
/** Manager points of one race: the weaker the team was expected to be, the more a place is worth. */
export const racePointsXp = (bestPos: number, points: number, expected: number, met: boolean): number =>
  Math.round(10 + points * 0.8 + Math.max(0, expected * 2 - bestPos) * 2.2 + (met ? 12 : 0));
export const seasonXp = (pos: number, expected: number, goal: number): number => Math.round((12 - pos) * 22 + Math.max(0, expected - pos) * 40 + (pos <= goal ? 80 : 0) + (pos === 1 ? 250 : 0));

export interface Rank { key: string; name: string; from: number }
/** The career ladder of a manager. */
export const RANKS: readonly Rank[] = [
  { key: 'stajyer', name: 'Stajyer', from: 0 },
  { key: 'karting', name: 'Karting ustası', from: 200 },
  { key: 'telsiz', name: 'Telsizin sesi', from: 600 },
  { key: 'stratejist', name: 'Stratejist', from: 1300 },
  { key: 'pitduvari', name: 'Pit duvarı', from: 2400 },
  { key: 'mudur', name: 'Sportif direktör', from: 4000 },
  { key: 'patron', name: 'Takım patronu', from: 6500 },
  { key: 'sampiyon', name: 'Şampiyon yapan', from: 10000 },
  { key: 'hanedan', name: 'Hanedan', from: 15000 },
  { key: 'efsane', name: 'Efsane', from: 22000 },
];
export const rankOf = (xp: number): { rank: Rank; index: number; next: Rank | null; share: number } => {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].from) i++;
  const next = RANKS[i + 1] ?? null;
  return { rank: RANKS[i], index: i, next, share: next ? (xp - RANKS[i].from) / (next.from - RANKS[i].from) : 1 };
};

// ── Money moves ────────────────────────────────────────────────────────────

export function pay(team: TeamState, at: number, round: number, kind: TeamState['finance'][number]['kind'], amount: number, note?: string): void {
  if (!amount) return;
  team.money = round2(team.money + amount);
  team.finance.unshift({ at, round, kind, amount: round2(amount), ...(note ? { note } : {}) });
  const keep = team.userId ? 60 : 6;
  if (team.finance.length > keep) team.finance.length = keep;
}

export const JOB_LABEL: Record<JobKind, string> = { part: 'Parça', future: 'Gelecek sezonun arabası', train: 'Sürücü antrenmanı', crew: 'Pit antrenmanı', build: 'İnşaat', spy: 'Casus', repair: 'Onarım', test: 'Gizli test', practice: 'Antrenman', engine: 'Motor değişimi', paint: 'Boya', sale: 'Satış', retire: 'Veda' };
/** "1.234,5" - written by hand, because not every phone knows the Turkish way. */
export function num(x: number, digits = 0): string {
  const [whole, part] = Math.abs(x).toFixed(digits).split('.');
  return `${x < 0 && Number(Math.abs(x).toFixed(digits)) !== 0 ? '−' : ''}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${part ? `,${part}` : ''}`;
}
/** The same sum in a sentence: "38 milyon", "38,5 milyon". */
export const millions = (m: number): string => `${num(m, Number.isInteger(Math.round(m * 10) / 10) ? 0 : 1)} milyon`;
export const money = (m: number): string => `${num(m, Math.abs(m) >= 100 ? 0 : Math.abs(m) < 10 ? 2 : 1)} M`;
export type Standing = { key: TeamKey; points: number };
