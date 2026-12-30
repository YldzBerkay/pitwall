/** The car: six parts, five phases each, and what they are worth on a track. */
import { AXES, PARTS } from './types';
import type { AxisKey, Car, CarAxes, PartKey } from './types';
import type { Track } from './tracks';
import { clamp } from './rng';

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

/** What the phases are called. A phase is a new shape on the car. */
export const PHASES = ['Tanıtım', 'İlk paket', 'Avrupa paketi', 'Yaz paketi', 'Son sürüm'] as const;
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

export const partValue = (car: Car, part: PartKey): number => valueOf(car[part].level, car[part].xp / need(car[part].level));

export function axesOf(car: Car): CarAxes {
  const out = {} as CarAxes;
  for (const a of AXES) {
    let v = 0;
    for (const [part, w] of Object.entries(AXIS_PARTS[a]) as [PartKey, number][]) v += partValue(car, part) * w;
    out[a] = v;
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

export function carAt(level: number, tilt: Partial<Record<PartKey, number>>): Car {
  const car = {} as Car;
  for (const part of PARTS) {
    const l = clamp(level + (tilt[part] ?? 0), 1, MAX_LEVEL);
    const whole = Math.floor(l);
    car[part] = { level: whole, xp: Math.round((l - whole) * need(whole)) };
  }
  return car;
}
