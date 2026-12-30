/** The car: six parts, five phases each, and what they are worth on a track. */
import { AXES, PARTS } from './types';
import type { AxisKey, Car, CarAxes, CarPart, Lean, PartKey } from './types';
import type { Track } from './tracks';
import { clamp, mix } from './rng';

export const MAX_LEVEL = 20;
export const PHASE_LEVELS = 4;

export const PART_LABEL: Record<PartKey, string> = {
  frontWing: 'Ön kanat', floor: 'Taban', sidepod: 'Yan gövde', rearWing: 'Arka kanat', suspension: 'Süspansiyon', powerUnit: 'Güç ünitesi',
};
export const PART_TEXT: Record<PartKey, string> = {
  frontWing: 'Havayı arabanın geri kalanına dağıtır. Virajda burnu tutar, ön lastiği korur.',
  floor: 'Yere basma kuvvetinin en büyük kaynağı. Viraj hızının yarısı buradan gelir.',
  sidepod: 'Soğutma ve hava akışı. Dar olursa düzlükte hızlı, iyi soğutursa dayanıklı.',
  rearWing: 'Düzlükte yatar, virajda kalkar. İkisi arasındaki dengeyi kurar.',
  suspension: 'Yavaş virajda çekiş ve lastiğin ömrü.',
  powerUnit: 'Motor ve batarya. Düzlük hızı ve yarışı bitirebilmek.',
};
export const AXIS_LABEL: Record<AxisKey, string> = { corner: 'Viraj', straight: 'Düzlük', traction: 'Çekiş', tyre: 'Lastik', reliability: 'Dayanıklılık' };

/** Every fourth level the part gets a new shape. It has no name of its own: the picture says it. */
export const PHASE_COUNT = 5;
export const phaseOf = (level: number): 1 | 2 | 3 | 4 | 5 => clamp(Math.ceil(level / PHASE_LEVELS), 1, 5) as 1 | 2 | 3 | 4 | 5;

/** Which part feeds which quality. Every row sums to 1. */
export const AXIS_PARTS: Record<AxisKey, Partial<Record<PartKey, number>>> = {
  corner: { floor: 0.45, frontWing: 0.35, rearWing: 0.2 },
  straight: { powerUnit: 0.5, rearWing: 0.3, sidepod: 0.2 },
  traction: { suspension: 0.6, floor: 0.2, powerUnit: 0.2 },
  tyre: { suspension: 0.45, frontWing: 0.35, sidepod: 0.2 },
  reliability: { sidepod: 0.5, powerUnit: 0.5 },
};

/** What one level is worth on the 0-100 scale. */
export const STEP = 3.4;
/** 0-100 for a level, with the progress inside the level counted. */
export const valueOf = (level: number, share = 0): number => 26 + STEP * (Math.min(MAX_LEVEL, level) + (level >= MAX_LEVEL ? 0 : clamp(share, 0, 1)));

/** Points from this level to the next one. It grows faster and faster: whoever is ahead runs uphill. */
export const need = (level: number): number => Math.round(100 + 22 * (level - 1) + 1.6 * (level - 1) ** 2);

/**
 * Every part has two characters, and a job may pull it towards one of them.
 * What it wins there it loses on the other side, so there is no best car:
 * only one that suits the next circuits.
 */
export const SIDES: Record<PartKey, [AxisKey, AxisKey]> = {
  frontWing: ['corner', 'tyre'], floor: ['corner', 'traction'], sidepod: ['straight', 'reliability'], rearWing: ['corner', 'straight'], suspension: ['traction', 'tyre'], powerUnit: ['straight', 'reliability'],
};
/** The two are called what they are everywhere else in the game. */
export const SIDE_LABEL = Object.fromEntries(Object.entries(SIDES).map(([p, [a, b]]) => [p, [AXIS_LABEL[a], AXIS_LABEL[b]]])) as Record<PartKey, [string, string]>;
/** Points of a quality at the end of the scale. Tyres and reliability decide less per point, so they move further. */
const SHIFT: Record<AxisKey, number> = { corner: 6.5, straight: 6.5, traction: 8, tyre: 17, reliability: 22 };
/** How far one job pulls. */
export const LEAN_STEP = 0.5;
/** What the lean of a part adds to a quality, negative on the other side. */
export function leanGain(p: CarPart, part: PartKey, axis: AxisKey): number {
  const [a, b] = SIDES[part];
  if (axis !== a && axis !== b) return 0;
  return SHIFT[axis] * (axis === b ? p.lean : -p.lean);
}

/** Below this the circuits do not care which way a part is drawn. */
export const LEAN_CARE = 0.25;
/** What one point of a quality is worth on a circuit, on the scale of the lap time. */
const worthOf = (axis: AxisKey, track: Track): number => (axis === 'tyre' ? track.wear * 0.2 : axis === 'reliability' ? 0.09 : track.demand[axis]);
/**
 * Which character of a part the coming circuits ask for: above 0 the second,
 * below 0 the first, near 0 neither. Near circuits count more.
 */
export function leanWish(part: PartKey, tracks: readonly Track[]): number {
  const [a, b] = SIDES[part];
  let s = 0;
  let w = 0;
  tracks.forEach((t, i) => {
    const k = 1 / (1 + i * 0.35);
    s += k * (worthOf(b, t) * SHIFT[b] - worthOf(a, t) * SHIFT[a]);
    w += k;
  });
  return w ? s / w : 0;
}

/** How the parts share the question whether the car holds together. */
const TRUST_SHARE: Record<PartKey, number> = { powerUnit: 0.34, suspension: 0.2, sidepod: 0.16, floor: 0.1, rearWing: 0.1, frontWing: 0.1 };
export const trustOf = (car: Car): number => Object.entries(TRUST_SHARE).reduce((s, [p, w]) => s + car[p as PartKey].trust * w, 0);
/** What a part loses when it has been changed, and what the road gives back. */
export const TRUST_LOSS = { work: 7, level: 13, phase: 8 } as const;
export const TRUST_RACE = 17;
export const TRUST_PROGRAM = 24;
export function shake(p: CarPart, levels: number, fresh: boolean, k: number): [number, number] {
  const from = p.trust;
  p.trust = clamp(Math.round(p.trust - (TRUST_LOSS.work + levels * TRUST_LOSS.level + (fresh ? TRUST_LOSS.phase : 0)) * k), 10, 100);
  return [from, p.trust];
}
export const prove = (car: Car, by: number): void => { for (const p of Object.values(car)) p.trust = clamp(Math.round(p.trust + by), 0, 100); };
export const pull = (p: CarPart, lean: Lean): void => { if (lean) p.lean = Math.round(clamp(p.lean + lean * LEAN_STEP, -1, 1) * 100) / 100; };

export const partValue = (car: Car, part: PartKey): number => valueOf(car[part].level, car[part].xp / need(car[part].level));

export function axesOf(car: Car): CarAxes {
  const out = {} as CarAxes;
  for (const a of AXES) {
    let v = 0;
    for (const [part, w] of Object.entries(AXIS_PARTS[a]) as [PartKey, number][]) v += partValue(car, part) * w;
    for (const part of Object.keys(SIDES) as PartKey[]) v += leanGain(car[part], part, a);
    out[a] = clamp(v, 1, 100);
  }
  return out;
}

/** 0-100: how good this car is on this track. */
export const trackScore = (axes: CarAxes, track: Track): number =>
  axes.corner * track.demand.corner + axes.straight * track.demand.straight + axes.traction * track.demand.traction;

/** 0-100 over all tracks, for tables. */
export const carRating = (car: Car): number => {
  const a = axesOf(car);
  return a.corner * 0.37 + a.straight * 0.36 + a.traction * 0.27;
};

/** How much one more level of a part adds to the score on a track. */
export function partGain(part: PartKey, track: Track): number {
  let g = 0;
  for (const a of ['corner', 'straight', 'traction'] as const) g += (AXIS_PARTS[a][part] ?? 0) * track.demand[a];
  return g * STEP;
}

/** Puts points into a part. Returns how many levels it rose. */
export function addXp(car: Car, part: PartKey, points: number): number {
  const p = car[part];
  let up = 0;
  p.xp += points;
  while (p.level < MAX_LEVEL && p.xp >= need(p.level)) {
    p.xp -= need(p.level);
    p.level++;
    up++;
  }
  if (p.level >= MAX_LEVEL) p.xp = 0;
  p.xp = Math.round(p.xp * 10) / 10;
  return up;
}

/** Takes points out of a part again, down through its levels if need be. */
export function takeXp(car: Car, part: PartKey, points: number): void {
  const p = car[part];
  p.xp -= points;
  while (p.xp < 0 && p.level > 1) {
    p.level--;
    p.xp += need(p.level);
  }
  p.xp = Math.max(0, Math.round(p.xp * 10) / 10);
}

/** What a chief designer likes to draw: two parts come out better, one worse. It hangs on the person, not on the day. */
export function signatureOf(id: string): { good: [PartKey, PartKey]; weak: PartKey } {
  const list = PARTS.map((p) => ({ p, x: mix(id, p, 'imza') })).sort((a, b) => a.x - b.x).map((x) => x.p);
  return { good: [list[0], list[1]], weak: list[5] };
}
export const SIGN_GOOD = 1.15;
export const SIGN_WEAK = 0.9;
export const signShare = (id: string | undefined, part: PartKey): number => {
  if (!id) return 1;
  const s = signatureOf(id);
  return s.good.includes(part) ? SIGN_GOOD : s.weak === part ? SIGN_WEAK : 1;
};

export function carAt(level: number, tilt: Partial<Record<PartKey, number>>): Car {
  const car = {} as Car;
  for (const part of PARTS) {
    const l = clamp(level + (tilt[part] ?? 0), 1, MAX_LEVEL);
    const whole = Math.floor(l);
    car[part] = { level: whole, xp: Math.round((l - whole) * need(whole)), lean: 0, trust: 82 };
  }
  return car;
}

/** What a step on this part brings on the coming circuits, for the work it takes. Near circuits count more. */
export function partWorth(car: Car, part: PartKey, tracks: readonly Track[]): number {
  const gain = tracks.reduce((s, t, i) => s + partGain(part, t) / (1 + i * 0.2), 0);
  const { level } = car[part];
  return (gain + (AXIS_PARTS.reliability[part] ?? 0) * 1.4) / (need(level) * (0.4 + level * 0.05));
}

/** What that much work is worth, in levels: the one number a player has to compare. */
export function levelsOf(p: Pick<CarPart, 'level' | 'xp'>, gain: number): number {
  let { level } = p;
  let xp = p.xp + gain;
  while (level < MAX_LEVEL && xp >= need(level)) xp -= need(level++);
  return level + (level >= MAX_LEVEL ? 0 : xp / need(level)) - (p.level + p.xp / need(p.level));
}
