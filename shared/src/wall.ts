/**
 * What the pit wall knows during a race and a player should not have to work
 * out: how long a tyre still holds, where a car comes back after a stop, and
 * the one question worth asking right now.
 */
import { COMPOUNDS, isDry, lifeOf, tyreFor, tyreLoss, wearOf } from './race';
import { ek } from './tr';
import type { Track } from './tracks';
import type { CarAxes, Compound, Driver, DriverPlan, LapFrame, PaceMode } from './types';

export interface WallCar { car: number; axes: CarAxes; driver: Driver; plan: DriverPlan; pace: PaceMode; /** 0..1 */ tyreKnow: number; /** already called in */ called: boolean }
export interface TyreView { compound: Compound; age: number; /** laps before it falls off */ left: number; /** 1 fresh, 0 gone */ share: number; /** does not suit the water on the road */ wrong: boolean }

export function tyreView(c: WallCar, frame: LapFrame, track: Track, laps: number): TyreView | null {
  const row = frame.rows.find((r) => r[0] === c.car);
  if (!row || row[1] < 0) return null;
  const compound = COMPOUNDS[row[3]];
  const life = lifeOf(compound, wearOf(track, c.axes, c.driver, c.pace, c.tyreKnow), laps);
  const need = tyreFor(frame.wet);
  return { compound, age: row[4], left: Math.max(0, Math.round(life - row[4])), share: Math.max(0, Math.min(1, 1 - row[4] / life)), wrong: need === 'dry' ? !isDry(compound) : compound !== need && !(need === 'inter' && compound === 'wet') };
}

/** The place a car comes back to when it stops now. */
export function placeAfterStop(frame: LapFrame, car: number, track: Track): number {
  const me = frame.rows.find((r) => r[0] === car);
  if (!me || me[1] < 0) return frame.rows.length;
  const slow = frame.flag === 'sc' ? 0.46 : frame.flag === 'vsc' ? 0.62 : 1;
  const back = me[1] + track.pitLoss * slow + 2.6;
  return 1 + frame.rows.filter((r) => r[0] !== car && r[1] >= 0 && r[1] < back).length;
}

/** The lap of the next stop in the plan, or null. */
export function plannedStop(plan: DriverPlan, stops: number): { lap: number; compound: Compound } | null {
  if (stops >= plan.stints.length - 1) return null;
  return { lap: plan.stints.slice(0, stops + 1).reduce((n, s) => n + s.laps, 0), compound: plan.stints[stops + 1].compound };
}

/** The dry tyre that gets this car to the flag, or as near to it as one can. */
export function tyreToEnd(c: WallCar, track: Track, laps: number, left: number, not?: Compound): Compound {
  const wear = wearOf(track, c.axes, c.driver, c.pace, c.tyreKnow);
  const fits = (['soft', 'medium', 'hard'] as Compound[]).filter((x) => lifeOf(x, wear, laps) >= left * 0.92);
  return fits.find((x) => x !== not) ?? fits[0] ?? 'hard';
}

export interface WallAsk { key: string; text: string; /** the stops the first answer orders */ stops: { car: number; compound: Compound; back: number }[]; yes: string; no: string; /** seconds a lap that waiting costs, when that can be said */ cost?: number }

/** One question at a time, and none at all when the plan already has the answer. */
export function wallAsk(cars: WallCar[], frame: LapFrame, track: Track, laps: number, name: (car: number) => string): WallAsk | null {
  const left = laps - frame.lap;
  if (left < 5) return null;
  const free = cars.filter((c) => !c.called).map((c) => ({ c, t: tyreView(c, frame, track, laps), row: frame.rows.find((r) => r[0] === c.car)! })).filter((x) => x.t && x.row[6] !== 3) as { c: WallCar; t: TyreView; row: LapFrame['rows'][number] }[];
  // Wet tyres are the crew's own business: they never wait for an answer when the rain comes.
  if (frame.wet >= 0.12 || free.some((x) => !isDry(x.t.compound))) return null;
  const order = (x: (typeof free)[number]) => ({ car: x.c.car, compound: tyreToEnd(x.c, track, laps, left, x.t.compound), back: placeAfterStop(frame, x.c.car, track) });
  if (frame.flag === 'sc' || frame.flag === 'vsc') {
    const worn = free.filter((x) => x.t.share < 0.62 && x.t.age > 3);
    if (worn.length) return { key: `sc${frame.lap - (frame.lap % 6)}`, text: 'Güvenlik aracı çıktı, pit şimdi ucuz.', stops: worn.map(order), yes: worn.length > 1 ? 'İkisi de gelsin' : `${name(worn[0].c.car)} gelsin`, no: 'Pistte kal' };
  }
  const tired = free.filter((x) => x.t.left <= 2).sort((a, b) => a.t.left - b.t.left).find((x) => { const p = plannedStop(x.c.plan, x.row[5]); return !p || p.lap - frame.lap > 2; });
  if (!tired) return null;
  const wear = wearOf(track, tired.c.axes, tired.c.driver, tired.c.pace, tired.c.tyreKnow);
  const at = (age: number) => tyreLoss(tired.t.compound, age, wear, laps / 57) * track.lapSec;
  return { key: `lastik${tired.c.car}-${tired.row[5]}`, text: `${ek(name(tired.c.car), 'in')} lastiği bitiyor.`, stops: [order(tired)], yes: 'Pite gelsin', no: 'Biraz daha', cost: Math.max(0.1, Math.round((at(tired.t.age + 3) - at(tired.t.age)) * 10) / 10) };
}
