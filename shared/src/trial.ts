/**
 * One minute of racing for somebody who has just arrived: the last laps of a
 * race that hangs on one call from the pit wall. Everything is computed on the
 * phone; nothing of it counts.
 */
import { createLeague, advance, roundNow } from './league';
import { linesOf } from './commentary';
import { runRace } from './race';
import type { LiveOrder, RaceRecipe, TeamKey } from './types';
import type { LiveView } from './view';

/** Found by trying: a race in which the call decides, and staying out is not a disgrace either. */
export const TRIAL = { seed: 127, team: 'erguvan' as TeamKey, laps: 10, lapMs: 5800, /** laps from the beginning until the rain is there; the good call comes one before */ rainIn: 5 } as const;

export function trialRecipe(seed: number = TRIAL.seed, team: TeamKey = TRIAL.team): RaceRecipe {
  const now = Date.UTC(2027, 2, 6, 6);
  const l = createLeague({ id: `deneme${seed}`, seed, now, owner: null, config: { name: 'Deneme', raceHour: 21, utcOffset: 180, length: 'sprint', isPrivate: true, fair: true, language: 'tr' } });
  // A better car than on paper: the first race should smell of a podium.
  const t = l.teams[team];
  const best = l.teams.kestrel;
  for (const p of Object.keys(t.car) as (keyof typeof t.car)[]) t.car[p] = { ...best.car[p], level: best.car[p].level };
  l.rounds[0].wetness = l.rounds[0].wetness.map(() => 0);
  advance(l, roundNow(l).qualiAt);
  const { recipe } = l.race!;
  // Dry until a few laps before the flag, then rain: the moment when a pit wall earns its money.
  const first = recipe.laps - TRIAL.laps + TRIAL.rainIn;
  recipe.wetness = Array.from({ length: recipe.laps }, (_, i) => (i + 1 < first ? 0 : Math.min(0.52, 0.2 + (i + 1 - first) * 0.13)));
  // The wall says nothing by itself: this call belongs to the player.
  for (const e of recipe.entries) if (e.team === team) Object.assign(e, { wall: 0, plan: { ...e.plan, rain: 'late' } });
  return recipe;
}

export interface Trial { recipe: RaceRecipe; from: number; startAt: number; cars: [number, number] }
/** Begins the clock so that the last laps start now. */
export function beginTrial(now: number): Trial {
  const base = trialRecipe();
  const recipe = { ...base, lapMs: TRIAL.lapMs };
  const from = recipe.laps - TRIAL.laps;
  const mine = recipe.entries.filter((e) => e.team === TRIAL.team).map((e) => e.car) as [number, number];
  return { recipe: { ...recipe, startAt: now - from * TRIAL.lapMs }, from, startAt: now, cars: mine };
}
/** The race as far as it has got, in the shape of a real broadcast. */
export function trialView(t: Trial, orders: LiveOrder[], now: number): LiveView {
  const { recipe } = t;
  const run = runRace(recipe, orders);
  const lap = Math.min(recipe.laps, Math.floor((now - recipe.startAt) / recipe.lapMs));
  return {
    round: 1, track: recipe.track, laps: recipe.laps, lapMs: recipe.lapMs, startAt: recipe.startAt, now, lap, frames: run.frames.filter((f) => f.lap > t.from - 4 && f.lap <= lap), lines: linesOf(recipe, run.events).filter((x) => x.lap > t.from - 9 && x.lap <= lap),
    cars: recipe.entries.map((e) => ({ car: e.car, team: e.team, driver: e.driver.name, face: e.driver.face, no: e.driver.no })), orders, rows: lap >= recipe.laps ? run.rows : null, wire: [], duels: [],
  };
}
