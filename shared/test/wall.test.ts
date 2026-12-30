/** What the pit wall tells during a race has to come true: the tyre lasts about that long, the car comes back about there. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { advance, createLeague, join, placeAfterStop, plannedStop, roundNow, runRace, trackOf, tyreView, wallAsk } from '../src/index';
import type { WallCar } from '../src/index';

function race(seed: number) {
  const now = Date.UTC(2026, 2, 2, 6);
  const l = createLeague({ id: 'x', seed, now, owner: null, config: { name: 'Deneme', raceHour: 21, utcOffset: 180, length: 'normal', isPrivate: false, fair: false, language: 'tr' } });
  join(l, 'erguvan', 'u1', 'Deneme', now);
  advance(l, roundNow(l).qualiAt + 60_000);
  const { recipe } = l.race!;
  const cars: WallCar[] = recipe.entries.filter((e) => e.team === 'erguvan').map((e) => ({ car: e.car, axes: e.axes, driver: e.driver, plan: e.plan, pace: e.plan.pace, tyreKnow: e.tyreKnow, called: false }));
  return { recipe, cars, track: trackOf(recipe.track) };
}

it('duruş sonrası sıra tahmini tutar: gerçek yarışta en çok birkaç sıra şaşar', () => {
  const miss: number[] = [];
  for (let seed = 1; seed <= 24; seed++) {
    const { recipe, cars, track } = race(seed);
    const run = runRace(recipe);
    for (const f of run.frames) {
      const next = run.frames[f.lap];
      if (!next || f.flag !== 'green' || next.flag !== 'green' || f.wet > 0.05) continue;
      for (const c of cars) {
        const row = f.rows.find((r) => r[0] === c.car)!;
        const then = next.rows.find((r) => r[0] === c.car)!;
        if (row[1] < 0 || then[1] < 0 || then[5] <= row[5]) continue;
        miss.push(Math.abs(placeAfterStop(f, c.car, track) - (next.rows.indexOf(then) + 1)));
      }
    }
  }
  assert.ok(miss.length > 20, `${miss.length} duruş`);
  const mean = miss.reduce((a, b) => a + b, 0) / miss.length;
  assert.ok(mean < 2.2, `ortalama ${mean.toFixed(2)} sıra şaşıyor`);
});

it('soru yalnız gerektiğinde ve yapılabilir hamleyle gelir', () => {
  let asked = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const { recipe, cars, track } = race(seed);
    // A plan without its stop: the tyre has to give up on the way, and the wall has to notice.
    const bare = cars.map((c) => ({ ...c, plan: { ...c.plan, stints: [c.plan.stints[0]] } }));
    const run = runRace(recipe);
    for (const f of run.frames) {
      const q = wallAsk(bare, f, track, recipe.laps, String);
      if (!q) continue;
      asked++;
      assert.ok(recipe.laps - f.lap >= 5 && q.stops.length > 0);
      for (const s of q.stops) {
        const row = f.rows.find((r) => r[0] === s.car)!;
        assert.ok(row[1] >= 0 && s.back >= 1 && s.back <= 22);
        assert.ok(['soft', 'medium', 'hard'].includes(s.compound));
      }
      assert.equal(wallAsk(bare.map((c) => ({ ...c, called: true })), f, track, recipe.laps, String), null);
      // The real plan has a stop due: nobody asks about a tyre that is about to be changed anyway.
      const own = wallAsk(cars, f, track, recipe.laps, String);
      if (own?.key.startsWith('lastik')) { const c = cars.find((x) => x.car === own.stops[0].car)!; const p = plannedStop(c.plan, f.rows.find((r) => r[0] === c.car)![5]); assert.ok(!p || p.lap - f.lap > 2); }
    }
    const v = tyreView(cars[0], run.frames[0], track, recipe.laps);
    if (v) assert.ok(v.left > 3 && v.share > 0.7);
  }
  assert.ok(asked > 10, `${asked} soru`);
});
