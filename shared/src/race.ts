/**
 * The race: a pure function of a frozen recipe and the orders given so far.
 *
 * Every draw belongs to one car on one lap (`mix(seed, lap, car)`), and every
 * lap takes the same number of draws whatever happens. So an order given on
 * lap 30 changes laps 31 and later and leaves the first 30 as everybody saw
 * them; the server can run the whole race anew after each order and only show
 * what has already been driven.
 */
import { trackScore } from './car';
import { qualiPace, racePace } from './style';
import { trackOf } from './tracks';
import type { Track } from './tracks';
import { engineLoss, engineRisk } from './economy';
import { clamp, gauss, mix, rng, round2 } from './rng';
import type {
  CarAxes, Compound, Driver, DriverPlan, Entry, Flag, LapFrame, LapRow, Ledger, LiveOrder, PaceMode, QualiRow, RaceEvent, RaceRecipe, RaceResultRow, RaceSummary, Stint,
} from './types';

export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] as const;
/** When the teams have voted for points down to twelfth. */
export const POINTS_12 = [25, 18, 15, 12, 10, 8, 6, 5, 4, 3, 2, 1] as const;
export const COMPOUNDS: readonly Compound[] = ['soft', 'medium', 'hard', 'inter', 'wet'];
export const COMPOUND_LABEL: Record<Compound, string> = { soft: 'Yumuşak', medium: 'Orta', hard: 'Sert', inter: 'Geçiş', wet: 'Yağmur' };
export const PACE_LABEL: Record<PaceMode, string> = { save: 'Koru', normal: 'Dengeli', push: 'Saldır' };

// ── The numbers the race is made of ────────────────────────────────────────

/** Share of a lap that one point of car or driver is worth. */
export const K_CAR = 0.00078;
export const K_DRIVER = 0.00025;
/** Fresh tyre against a fresh soft one, share of a lap. */
const FRESH: Record<Compound, number> = { soft: 0, medium: 0.0055, hard: 0.0105, inter: 0.0, wet: 0.0 };
/** Loss per lap of age, share of a lap. */
const DEG: Record<Compound, number> = { soft: 0.00115, medium: 0.00068, hard: 0.00042, inter: 0.0007, wet: 0.0005 };
/** Laps of a 57-lap race before the tyre falls off. */
const LIFE: Record<Compound, number> = { soft: 17, medium: 27, hard: 40, inter: 32, wet: 38 };
const PACE_TIME: Record<PaceMode, number> = { save: 0.0032, normal: 0, push: -0.0024 };
const PACE_WEAR: Record<PaceMode, number> = { save: 0.74, normal: 1, push: 1.38 };
const PACE_RISK: Record<PaceMode, number> = { save: 0.6, normal: 1, push: 1.7 };
const FUEL = 0.00034;

export const isDry = (c: Compound): boolean => c === 'soft' || c === 'medium' || c === 'hard';

/** How fast this car and driver eat tyres here; 1 is usual. */
export function wearOf(track: Track, axes: CarAxes, driver: Driver, pace: PaceMode, tyreKnow: number): number {
  return (0.55 + track.wear * 0.9) * (1.28 - 0.0055 * axes.tyre) * (1.2 - 0.0028 * driver.skills.tyre) * PACE_WEAR[pace] * (1.06 - 0.06 * tyreKnow);
}

/** Laps a tyre holds before it falls off, for this car, driver and pace. */
export const lifeOf = (c: Compound, wear: number, laps: number): number => (LIFE[c] * (laps / 57)) / wear;

/** Share of a lap lost to the tyre at this age. `scale`: race length against 57 laps. */
export function tyreLoss(c: Compound, age: number, wear: number, scale: number): number {
  const life = (LIFE[c] * scale) / wear;
  const over = Math.max(0, age - life);
  return FRESH[c] + (DEG[c] * age * wear) / scale + over * over * 0.00042 + over * 0.0006;
}

/** Share of a lap the leader gains from driving in clean air, with nobody's turbulence on the wings and the tyres. */
const CLEAN_AIR = 0.0012;
/** Seconds a stop costs more when nobody looks where the car comes out. */
const TRAFFIC = 4.2;
/** A good strategist makes the tyres last: from 5% more wear without one to 5% less with the best. */
export const wallWear = (wall: number): number => 1 + (0.7 - wall) * 0.19;

/** Share of a lap lost because the tyre does not fit the water on the road. */
export function wetLoss(c: Compound, w: number): number {
  if (c === 'inter') return w < 0.22 ? (0.22 - w) * 0.17 : w > 0.62 ? (w - 0.62) * 0.2 : 0;
  if (c === 'wet') return w < 0.66 ? 0.012 + (0.66 - w) * 0.085 : 0;
  return w < 0.06 ? 0 : (w - 0.06) * 0.26;
}
/** The best kind of tyre for this much water. */
export const tyreFor = (w: number): 'dry' | 'inter' | 'wet' => (w < 0.17 ? 'dry' : w < 0.7 ? 'inter' : 'wet');

/** The part of the lap time that does not change during the race, as a share above the ideal lap. */
export function basePace(e: Pick<Entry, 'axes' | 'driver' | 'setup' | 'condition'>, track: Track, pace = racePace(e.driver)): number {
  const d = e.driver;
  const tired = d.energy < 60 ? (60 - d.energy) * 0.00005 : 0;
  return K_CAR * (100 - trackScore(e.axes, track)) + K_DRIVER * (100 - pace) - (d.form - 50) * 0.000018 + (1 - e.setup) * 0.0062 + (100 - e.condition) * 0.00005 + tired;
}

/** New parts break more often than proven ones. 82, the usual trust of a car that has run a while, counts as one. */
export const trustRisk = (trust: number): number => clamp(1 + (82 - trust) * 0.017, 0.7, 2.1);

/** Some days the car is simply better or worse than on paper: tenths of a percent, the same in qualifying and the race. */
export const dayForm = (seed: number, e: Pick<Entry, 'car' | 'team'>): number => gauss(rng(mix(seed, 'day', e.team))) * 0.0014 + gauss(rng(mix(seed, 'day', e.car))) * 0.0008;

const interp = (list: number[], u: number): number => {
  const x = clamp(u, 0, 0.9999) * (list.length - 1);
  const i = Math.floor(x);
  return list[i] + ((list[i + 1] ?? list[i]) - list[i]) * (x - i);
};

export const lapWetness = (r: Pick<RaceRecipe, 'wetness' | 'laps'>, lap: number): number => interp(r.wetness, (lap - 1) / Math.max(1, r.laps - 1));

// ── Strategy ───────────────────────────────────────────────────────────────

export interface Suggestion {
  name: string;
  text: string;
  stints: Stint[];
  /** Seconds over the race against the best idea. */
  loss: number;
}

const planTime = (stints: Stint[], track: Track, wear: number, scale: number): number => {
  let t = 0;
  for (const s of stints) for (let a = 0; a < s.laps; a++) t += tyreLoss(s.compound, a, wear, scale) * track.lapSec;
  return t + (stints.length - 1) * (track.pitLoss + 2.6);
};

const SHAPES: { name: string; c: Compound[] }[] = [
  { name: 'Orta - Sert', c: ['medium', 'hard'] },
  { name: 'Yumuşak - Sert', c: ['soft', 'hard'] },
  { name: 'Sert - Orta', c: ['hard', 'medium'] },
  { name: 'Yumuşak - Orta', c: ['soft', 'medium'] },
  { name: 'Orta - Sert - Yumuşak', c: ['medium', 'hard', 'soft'] },
  { name: 'Yumuşak - Orta - Orta', c: ['soft', 'medium', 'medium'] },
  { name: 'Yumuşak - Sert - Orta', c: ['soft', 'hard', 'medium'] },
  { name: 'Orta - Orta - Yumuşak', c: ['medium', 'medium', 'soft'] },
  { name: 'Yumuşak - Orta - Yumuşak', c: ['soft', 'medium', 'soft'] },
  { name: 'Yumuşak - Orta - Sert - Yumuşak', c: ['soft', 'medium', 'hard', 'soft'] },
];

/** Stint lengths that share the race fairly between the tyres, then improved lap by lap. */
function tune(c: Compound[], track: Track, wear: number, scale: number): { stints: Stint[]; time: number } {
  const total = c.reduce((s, x) => s + LIFE[x], 0);
  const stints = c.map((x) => ({ compound: x, laps: Math.max(3, Math.round((track.laps * LIFE[x]) / total)) }));
  stints[stints.length - 1].laps += track.laps - stints.reduce((s, x) => s + x.laps, 0);
  let best = planTime(stints, track, wear, scale);
  for (let step = 4; step >= 1; step = step === 4 ? 2 : step - 1) {
    for (let again = 0; again < 8; again++) {
      let better = false;
      for (let i = 0; i < stints.length; i++) {
        for (let j = 0; j < stints.length; j++) {
          if (i === j || stints[i].laps - step < 4) continue;
          stints[i].laps -= step;
          stints[j].laps += step;
          const t = planTime(stints, track, wear, scale);
          if (t < best - 1e-6) {
            best = t;
            better = true;
          } else {
            stints[i].laps += step;
            stints[j].laps -= step;
          }
        }
      }
      if (!better) break;
    }
  }
  return { stints, time: best };
}

/** All sensible strategies for this car, best first. */
export function strategies(track: Track, axes: CarAxes, driver: Driver, tyreKnow = 0.5, pace: PaceMode = 'normal'): Suggestion[] {
  const wear = wearOf(track, axes, driver, pace, tyreKnow);
  const scale = track.laps / 57;
  const list = SHAPES.map((s) => ({ ...s, ...tune(s.c, track, wear, scale) })).sort((a, b) => a.time - b.time);
  const best = list[0].time;
  return list.map((s) => {
    const stops = s.stints.length - 1;
    return { name: s.name, stints: s.stints, loss: round2(s.time - best), text: `${stops} duruş` };
  });
}

/** Three ideas a manager can choose from at a glance: the quickest, a different number of stops, and a bold start. */
export function threeIdeas(track: Track, axes: CarAxes, driver: Driver, tyreKnow = 0.5): (Suggestion & { label: string; why: string })[] {
  const all = strategies(track, axes, driver, tyreKnow);
  const first = all[0];
  const other = all.find((s) => s.stints.length !== first.stints.length) ?? all[1];
  const bold = all.find((s) => s !== first && s !== other && s.stints[0].compound !== first.stints[0].compound) ?? all[2];
  const stops = (s: Suggestion) => s.stints.length - 1;
  return [
    { ...first, label: 'Mühendisin önerisi', why: `En hızlı strateji, ${stops(first)} duruş.` },
    { ...other, label: stops(other) > stops(first) ? 'Taze lastik' : 'Uzun oyun', why: stops(other) > stops(first) ? 'Bir duruş fazla, lastikler hep taze.' : 'Bir duruş az, lastiği korumak gerekir.' },
    { ...bold, label: bold.stints[0].compound === 'soft' ? 'Hızlı başlangıç' : 'Geç duruş', why: bold.stints[0].compound === 'soft' ? 'Yumuşak lastikle başta sıra kazan.' : 'Rakiplerden geç pite gir.' },
  ];
}

// ── Qualifying ─────────────────────────────────────────────────────────────

const QUALI_TIME = { safe: 0.0016, normal: 0, max: -0.0014 } as const;
const QUALI_RISK = { safe: 0.006, normal: 0.022, max: 0.062 } as const;

export function runQuali(entries: Entry[], track: Track, seed: number, wet: number): QualiRow[] {
  const lap = (e: Entry, part: number): { time: number; crashed: boolean } => {
    const r = rng(mix(seed, 'q', part, e.car));
    const noise = gauss(r) * 0.0019 * (1.55 - e.driver.skills.focus / 100);
    const wetPart = wet * (0.1 + (100 - e.driver.skills.wet) * 0.0005);
    const crashed = r() < QUALI_RISK[e.quali] * (0.6 + track.walls * 0.8) * (1.5 - e.driver.skills.focus / 130) * (1 + wet);
    const time = track.lapSec * (0.965 + basePace(e, track, qualiPace(e.driver)) * 1.05 + dayForm(seed, e) + noise + QUALI_TIME[e.quali] + wetPart - part * 0.0016);
    return { time: crashed ? track.lapSec * 1.09 + e.car * 0.01 : time, crashed };
  };
  const out: QualiRow[] = [];
  let field = entries.slice();
  const left = [Math.min(16, field.length), Math.min(10, field.length)];
  const down = new Set<number>();
  for (let part = 1; part <= 3; part++) {
    const rows = field.map((e) => (down.has(e.car) ? { e, time: track.lapSec * 1.1 + e.car * 0.01, crashed: true } : { e, ...lap(e, part) })).sort((a, b) => a.time - b.time);
    for (const x of rows) if (x.crashed) down.add(x.e.car);
    const keep = part < 3 ? left[part - 1] : 0;
    rows.forEach((x, i) => {
      if (i >= keep) out.push({ car: x.e.car, pos: i + 1, time: Math.round(x.time * 1000) / 1000, out: part as 1 | 2 | 3, crashed: x.crashed });
    });
    field = rows.slice(0, keep).map((x) => x.e);
  }
  return out.sort((a, b) => a.pos - b.pos);
}

// ── The race ───────────────────────────────────────────────────────────────

interface Runner {
  e: Entry;
  /** Race time in seconds. */
  t: number;
  pace: number;
  compound: Compound;
  age: number;
  wear: number;
  used: Compound[];
  stops: number;
  /** Laps after which the planned stops come, and what goes on. */
  queue: { lap: number; compound: Compound }[];
  mode: PaceMode;
  out: null | 'crash' | 'heavy' | 'mechanical';
  outLap: number;
  best: number;
  last: number;
  /** An order from the pit wall for the end of this lap. */
  call: Compound | null;
  cliffTold: boolean;
  held: number;
  /** Seconds each decision has cost so far. */
  cost: Ledger;
}

export interface RaceRun {
  frames: LapFrame[];
  events: RaceEvent[];
  rows: RaceResultRow[] | null;
  fastest: { car: number; time: number; lap: number } | null;
  overtakes: number;
  sc: number;
}

const queueOf = (plan: DriverPlan): { lap: number; compound: Compound }[] => {
  const q: { lap: number; compound: Compound }[] = [];
  let lap = 0;
  for (let i = 0; i < plan.stints.length - 1; i++) {
    lap += plan.stints[i].laps;
    q.push({ lap, compound: plan.stints[i + 1].compound });
  }
  return q;
};

/** The dry tyre that lasts for the laps that are left. */
const lasting = (left: number, wear: number, scale: number, used: Compound[]): Compound => {
  const order: Compound[] = ['soft', 'medium', 'hard'];
  const fits = order.filter((c) => (LIFE[c] * scale) / wear >= left * 0.92);
  const fresh = fits.find((c) => !used.includes(c));
  const onlyOne = new Set(used.filter(isDry)).size < 2;
  return (onlyOne ? fresh : undefined) ?? fits[0] ?? 'hard';
};

export function runRace(recipe: RaceRecipe, orders: readonly LiveOrder[] = [], upTo = recipe.laps): RaceRun {
  const track = trackOf(recipe.track);
  const { laps, seed } = recipe;
  const scale = laps / 57;
  const L = track.lapSec;
  const events: RaceEvent[] = [];
  const frames: LapFrame[] = [];
  let overtakes = 0;
  let scCount = 0;
  let fastest: RaceRun['fastest'] = null;

  const wet0 = lapWetness(recipe, 1);
  const startTyre = tyreFor(wet0);
  const byCar = new Map(recipe.entries.map((e) => [e.car, e]));
  let order: Runner[] = recipe.grid.map((car, i) => {
    const e = byCar.get(car)!;
    const r = rng(mix(seed, 'launch', car));
    const launch = gauss(r) * 0.42 - (e.driver.skills.start - 75) * 0.022;
    const compound = startTyre === 'dry' ? e.plan.stints[0].compound : startTyre === 'inter' ? 'inter' : 'wet';
    return {
      e, t: i * 0.27 + launch, pace: basePace(e, track) + dayForm(seed, e), compound, age: 0, wear: wearOf(track, e.axes, e.driver, e.plan.pace, e.tyreKnow) * wallWear(e.wall), used: [compound], stops: 0,
      queue: queueOf(e.plan), mode: e.plan.pace, out: null, outLap: 0, best: Infinity, last: 0, call: null, cliffTold: false, held: 0, cost: { plan: 0, wet: 0, crew: 0, engine: engineLoss(e.engine) * track.demand.straight * K_CAR * L * laps },
    };
  });
  events.push({ lap: 0, kind: 'start', value: round2(wet0) });

  let flag: Flag = 'green';
  let flagLeft = 0;
  let wasWet = wet0;
  let leader = order[0].e.car;
  const running = () => order.filter((x) => !x.out);

  for (let lap = 1; lap <= Math.min(laps, upTo); lap++) {
    const w = lapWetness(recipe, lap);
    const lapR = rng(mix(seed, 'lap', lap));
    const debris = lapR();
    const kind2 = lapR();
    const left = laps - lap;

    if (w >= 0.17 && wasWet < 0.17) events.push({ lap, kind: 'rainStart', value: round2(w) });
    else if (w >= 0.7 && wasWet < 0.7) events.push({ lap, kind: 'rainHeavy' });
    else if (w < 0.17 && wasWet >= 0.17) events.push({ lap, kind: 'rainStop' });
    wasWet = w;

    for (const o of orders) {
      if (o.lap !== lap) continue;
      const x = order.find((q) => q.e.car === o.car);
      if (!x || x.out) continue;
      if (o.kind === 'pit' && o.compound) x.call = o.compound;
      if (o.kind === 'pace' && o.pace) {
        x.mode = o.pace;
        x.wear = wearOf(track, x.e.axes, x.e.driver, x.mode, x.e.tyreKnow) * wallWear(x.e.wall);
      }
      if (o.kind === 'cancel' && x.queue[0]) x.queue[0] = { ...x.queue[0], lap: Math.max(x.queue[0].lap, lap) + 5 };
      events.push({ lap, kind: 'order', car: o.car, compound: o.compound, text: o.kind === 'pace' ? o.pace : o.kind });
    }

    const slow = flag === 'sc' ? 1.42 : flag === 'vsc' ? 1.34 : 1;
    const neutral = flag === 'sc' || flag === 'vsc';
    let crashNow: { car: number; heavy: boolean } | null = null;
    const pitted = new Map<string, number>();
    const stopped = new Set<Runner>();
    const before = new Map(order.map((x, i) => [x.e.car, i]));

    for (const x of order) {
      if (x.out) continue;
      const r = rng(mix(seed, lap, x.e.car));
      const d = [gauss(r), r(), r(), r(), r(), r(), r(), r()]; // noise, mistake, size, crash, heavy, mechanical, stop, stop size
      const { driver } = x.e;
      const { skills } = driver;
      const match = wetLoss(x.compound, w);
      let time = L * (1 + x.pace + PACE_TIME[x.mode] + tyreLoss(x.compound, x.age, x.wear, scale) + FUEL * left + w * (0.115 + (100 - skills.wet) * 0.00055) + match);
      if (!neutral) {
        x.cost.plan += L * (PACE_TIME[x.mode] + tyreLoss(x.compound, x.age, x.wear, scale));
        x.cost.wet += L * match;
      }
      if (!neutral && lap > 1 && x === order[0]) time -= L * CLEAN_AIR;
      time += L * d[0] * 0.0015 * (1.6 - skills.focus / 100);
      // A tyre that is driven past its end lets go sooner or later.
      const dead = isDry(x.compound) ? clamp((x.age - (LIFE[x.compound] * scale) / x.wear - 2) / 8, 0, 2) : 0;
      const risk = PACE_RISK[x.mode] * (1.75 - skills.focus / 100) * (1 + w * 1.1 + match * 14 + dead * 3.5);
      if (!neutral) {
        if (d[1] < 0.0062 * risk) {
          const lost = 1.2 + d[2] * 4.5;
          time += lost;
          if (lost > 3.2) events.push({ lap, kind: 'mistake', car: x.e.car, value: round2(lost) });
        }
        const first = lap === 1 ? 7 : 1;
        if (d[3] < (0.00068 / scale) * risk * (0.7 + track.walls * 0.75) * first) {
          x.out = d[4] < 0.22 ? 'heavy' : 'crash';
          x.outLap = lap;
          crashNow = { car: x.e.car, heavy: x.out === 'heavy' };
          events.push({ lap, kind: x.out, car: x.e.car });
        }
      }
      if (!x.out && d[5] < (0.066 / laps) * Math.max(0.25, 2.1 - x.e.axes.reliability / 50) * (1 + (100 - x.e.condition) / 90) * trustRisk(x.e.trust) * engineRisk(x.e.engine) * PACE_RISK[x.mode] ** 0.5) {
        x.out = 'mechanical';
        x.outLap = lap;
        events.push({ lap, kind: 'mechanical', car: x.e.car });
      }
      if (x.out) continue;
      time *= slow;

      // Does the pit wall bring this car in at the end of the lap?
      let on: Compound | null = x.call;
      const wall = x.e.wall;
      if (!on && left >= 1) {
        const nextWet = lapWetness(recipe, Math.min(laps, lap + 1));
        const eager = x.e.plan.rain === 'early' ? -0.05 : x.e.plan.rain === 'late' ? 0.07 : 0;
        const doubt = (1 - wall) * 0.12 * (((mix(seed, 'doubt', x.e.car) % 200) / 100) - 1);
        // What this wall believes the next lap will be like; a poor one is wrong, an eager one is early.
        const felt = clamp(nextWet - eager - doubt, 0, 1);
        const need = tyreFor(felt);
        const have = isDry(x.compound) ? 'dry' : x.compound;
        if (need !== have && left >= 3 && !(have === 'wet' && need === 'inter' && felt > 0.5) && x.age > 1) on = need === 'dry' ? lasting(left, x.wear, scale, x.used) : need;
        else if (have === 'dry') {
          const due = x.queue[0];
          const life = (LIFE[x.compound] * scale) / x.wear;
          if (due && lap >= due.lap) on = due.compound;
          else if (due && flag !== 'green' && flagLeft >= 1 && x.age > life * 0.3 && (x.e.plan.scPit ? due.lap - lap < 16 * scale + 6 : due.lap - lap <= 4)) on = left < 12 * scale ? 'soft' : due.compound;
          else if (!due && x.age > life + 4 && left > 7) on = lasting(left, x.wear, scale, x.used);
          else if (!due && left <= 2 && left >= 1 && new Set(x.used.filter(isDry)).size < 2 && !x.used.some((c) => !isDry(c))) on = 'soft';
          if (on && isDry(on) && left > (LIFE[on] * scale) / x.wear * 1.5 && x.queue.length <= 1) on = lasting(left, x.wear, scale, x.used);
        }
      }
      if (on) {
        const crew = x.e.crew;
        const base = 3.35 - crew * 0.0125;
        let stop = base + Math.abs(gauss(rng(mix(seed, 'stop', lap, x.e.car)))) * 0.22;
        const slip = d[6] < 0.11 - crew * 0.0009;
        if (slip) stop += 1.8 + d[7] * 6;
        const loss = track.pitLoss * (flag === 'sc' ? 0.46 : flag === 'vsc' ? 0.62 : 1);
        const same = pitted.get(x.e.team) ?? 0;
        // The strategist finds the gap in the traffic, or does not.
        time += loss + stop + (same ? 2.6 : 0) + (1 - wall) * TRAFFIC;
        x.cost.plan += loss + (same ? 2.6 : 0) + (1 - wall) * TRAFFIC;
        x.cost.crew += stop;
        pitted.set(x.e.team, same + 1);
        events.push({ lap, kind: slip ? 'slowPit' : 'pit', car: x.e.car, value: round2(stop), compound: on });
        x.compound = on;
        x.used.push(on);
        x.stops++;
        x.age = 0;
        x.call = null;
        x.cliffTold = false;
        stopped.add(x);
        while (x.queue[0] && (x.queue[0].lap <= lap + 3 * scale || !isDry(on))) x.queue.shift();
        if (x.queue[0] && x.queue[0].lap - lap < 6) x.queue.shift();
      } else {
        x.age++;
        const life = (LIFE[x.compound] * scale) / x.wear;
        if (!x.cliffTold && x.age > life + 2 && left > 3) {
          x.cliffTold = true;
          events.push({ lap, kind: 'cliff', car: x.e.car });
        }
      }
      x.last = time;
      if (!stopped.has(x) && !neutral && lap > 1 && time < x.best) x.best = time;
      if (!stopped.has(x) && !neutral && lap > 2 && (!fastest || time < fastest.time - 0.01)) {
        if (fastest && lap > laps * 0.55 && fastest.car !== x.e.car && time < fastest.time - 0.12) events.push({ lap, kind: 'fastest', car: x.e.car, value: round2(time) });
        fastest = { car: x.e.car, time: round2(time), lap };
      }
      x.t += time;
    }

    // ── Who passes whom ──
    const alive = order.filter((x) => !x.out);
    const free = !neutral;
    const done: Runner[] = [];
    for (const x of alive) {
      let i = done.length;
      const r = rng(mix(seed, 'pass', lap, x.e.car));
      while (i > 0) {
        const a = done[i - 1];
        const gapMin = 0.32;
        if (x.t >= a.t + gapMin) break;
        if (stopped.has(a) || stopped.has(x)) {
          if (x.t < a.t) {
            i--;
            continue;
          }
          x.t = a.t + gapMin;
          break;
        }
        const chance = r();
        if (!free) {
          x.t = Math.max(x.t, a.t + gapMin);
          break;
        }
        const quicker = (a.t - x.t + gapMin) / L; // what it gained and could not use
        const craft = (x.e.driver.skills.craft - a.e.driver.skills.craft) * 0.004;
        const easy = lap === 1 ? 0.45 : track.passing * 0.85 + 0.03;
        const p = clamp((easy + craft * 0.5) * (0.28 + quicker * 95) + x.held * 0.012 * track.passing, 0.004, lap === 1 ? 0.7 : 0.9);
        if (chance < p) {
          const loss = 0.12 + r() * 0.35;
          a.t = Math.max(a.t, x.t + gapMin) + loss * 0.4;
          x.held = 0;
          i--;
          continue;
        }
        x.t = a.t + gapMin + r() * 0.35;
        x.held++;
        break;
      }
      done.splice(i, 0, x);
    }
    done.sort((a, b) => a.t - b.t);
    // Gaps of cars that were pushed back must stay in order.
    for (let i = 1; i < done.length; i++) if (done[i].t < done[i - 1].t + 0.2) done[i].t = done[i - 1].t + 0.2;

    if (lap > 1) {
      done.forEach((x, i) => {
        const was = before.get(x.e.car)!;
        const ahead = done[i + 1];
        if (!ahead || stopped.has(x) || stopped.has(ahead)) return;
        const wasAhead = before.get(ahead.e.car)!;
        if (wasAhead < was) {
          overtakes++;
          events.push({ lap, kind: 'overtake', car: x.e.car, other: ahead.e.car, value: i + 1 });
        }
      });
    } else {
      const start = recipe.grid;
      let up = { car: -1, n: 0 };
      let down = { car: -1, n: 0 };
      done.forEach((x, i) => {
        const n = start.indexOf(x.e.car) - i;
        if (n > up.n) up = { car: x.e.car, n };
        if (-n > down.n) down = { car: x.e.car, n: -n };
      });
      events.push({ lap: 1, kind: 'launch', car: up.car, value: up.n, other: down.car });
    }

    order = [...done, ...order.filter((x) => x.out).sort((a, b) => b.outLap - a.outLap)];
    if (done[0] && done[0].e.car !== leader) {
      events.push({ lap, kind: 'lead', car: done[0].e.car, other: leader });
      leader = done[0].e.car;
    }

    // ── Race control for the next lap ──
    const now = flag;
    if (flagLeft > 0) {
      flagLeft--;
      if (flagLeft === 0) {
        flag = 'green';
        events.push({ lap, kind: 'green', text: now });
      }
    }
    const crashed = crashNow as { car: number; heavy: boolean } | null;
    if (crashed && left > 2 && now !== 'sc') {
      const wild = kind2;
      if (crashed.heavy && wild < 0.32 + track.red) {
        flag = 'green';
        flagLeft = 0;
        events.push({ lap, kind: 'red', car: crashed.car });
        const field = running();
        field.forEach((x, i) => {
          x.t = field[0].t + i * 0.45;
          const tyre = tyreFor(lapWetness(recipe, Math.min(laps, lap + 1)));
          const on = tyre === 'dry' ? lasting(left, x.wear, scale, x.used) : tyre;
          if (on !== x.compound) x.used.push(on);
          x.compound = on;
          x.age = 0;
          x.queue = x.queue.filter((q) => q.lap > lap + 14 * scale).slice(0, left > 34 * scale ? 1 : 0);
        });
      } else if (wild < 0.34 + track.sc * 0.7 || crashed.heavy) {
        flag = 'sc';
        scCount++;
        flagLeft = 3 + Math.floor(debris * 3);
        events.push({ lap, kind: 'sc', car: crashed.car });
      } else {
        flag = 'vsc';
        flagLeft = 2;
        events.push({ lap, kind: 'vsc', car: crashed.car });
      }
    } else if (flag === 'green' && now === 'green' && lap > 2 && left > 3 && debris < (track.vsc * 1.1) / laps) {
      flag = 'vsc';
      flagLeft = 2;
      events.push({ lap, kind: 'vsc' });
    }
    if (flag === 'sc') {
      const field = running();
      const pull = now === 'sc' ? 0.12 : 0.45;
      field.forEach((x, i) => {
        if (i > 0) x.t = Math.min(x.t, field[i - 1].t + Math.max(0.55, (x.t - field[i - 1].t) * pull));
      });
    }

    const field = running();
    const head = field[0]?.t ?? 0;
    if (left === 4 && field[1] && flag === 'green') events.push({ lap, kind: 'final', car: field[0].e.car, other: field[1].e.car, value: round2(field[1].t - head) });
    if (lap > 4 && lap % 6 === 0 && flag === 'green') {
      let best: [Runner, Runner, number] | null = null;
      for (let i = 1; i < Math.min(12, field.length); i++) if (field[i].held >= 3 && (!best || field[i].held > best[0].held)) best = [field[i], field[i - 1], i + 1];
      if (best) events.push({ lap, kind: 'battle', car: best[0].e.car, other: best[1].e.car, value: best[2] });
    }

    frames.push({
      lap, flag: now === 'green' && flag !== 'green' ? flag : now, wet: round2(w),
      rows: order.map((x): LapRow => [x.e.car, x.out ? -1 : round2(x.t - head), x.out ? 0 : round2(x.last), COMPOUNDS.indexOf(x.compound), x.age, x.stops, x.out ? (x.out === 'mechanical' ? 2 : 1) : stopped.has(x) ? 3 : 0]),
    });
    if (field.length === 0) break;
  }

  if (upTo < laps) return { frames, events, rows: null, fastest, overtakes, sc: scCount };

  const field = running();
  const win = field[0]?.t ?? 0;
  const gridOf = new Map(recipe.grid.map((c, i) => [c, i + 1]));
  // A usual stop belongs to the strategy, only what the crew was faster or slower belongs to the crew.
  const stopsMade = events.filter((x) => x.kind === 'pit' || x.kind === 'slowPit').map((x) => x.value ?? 0).sort((p, q) => p - q);
  const usual = stopsMade[stopsMade.length >> 1] ?? 0;
  for (const x of field) {
    x.cost.plan += usual * x.stops;
    x.cost.crew -= usual * x.stops;
  }
  const middle = (k: keyof Ledger): number => { const a = field.map((x) => x.cost[k]).sort((p, q) => p - q); return a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : 0; };
  const mid: Ledger = { plan: middle('plan'), wet: middle('wet'), crew: middle('crew'), engine: middle('engine') };
  const round1 = (x: number): number => Math.round(x * 10) / 10 + 0;
  const won = (c: Ledger): Ledger => ({ plan: round1(mid.plan - c.plan), wet: round1(mid.wet - c.wet), crew: round1(mid.crew - c.crew), engine: round1(mid.engine - c.engine) });
  const rows = [...field, ...order.filter((x) => x.out).sort((a, b) => b.outLap - a.outLap)].map((x, i): RaceResultRow => ({
    car: x.e.car, team: x.e.team, driverId: x.e.driver.id, driver: x.e.driver.name, face: x.e.driver.face, grid: gridOf.get(x.e.car)!, pos: i + 1,
    gap: x.out ? null : round2(x.t - win), laps: x.out ? x.outLap : laps, points: x.out ? 0 : (recipe.points ?? POINTS)[i] ?? 0, stops: x.used,
    best: x.best === Infinity ? 0 : round2(x.best), status: x.out ?? 'finished', ...(x.out ? {} : { ledger: won(x.cost) }),
  }));
  if (field[0]) events.push({ lap: laps, kind: 'flag', car: field[0].e.car, other: field[1]?.e.car, value: round2((field[1]?.t ?? win) - win) });
  return { frames, events, rows, fastest, overtakes, sc: scCount };
}

export function summarise(recipe: RaceRecipe, orders: readonly LiveOrder[]): RaceSummary {
  const run = runRace(recipe, orders);
  return {
    season: recipe.season, round: recipe.round, track: recipe.track, rows: run.rows!, quali: recipe.quali.map((q) => ({ car: q.car, pos: q.pos, time: q.time })),
    fastest: run.fastest, events: run.events, order: run.frames.map((f) => f.rows.map((r) => r[0])), overtakes: run.overtakes, wet: recipe.wetness.some((x) => x >= 0.17), sc: run.sc,
  };
}
