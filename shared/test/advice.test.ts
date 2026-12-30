/** The engineer's button never leads into a wall: whoever only presses it gets through the day. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { HOUR, act, advance, createLeague, join, nextStep, roundNow, viewOf } from '../src/index';
import type { Command, League } from '../src/index';

const START = Date.UTC(2026, 2, 2, 6);
const fresh = (seed: number): League => {
  const l = createLeague({ id: 'x', seed, now: START, owner: null, config: { name: 'Deneme', raceHour: 21, utcOffset: 180, length: 'normal', isPrivate: false, fair: false, language: 'tr' } });
  join(l, 'erguvan', 'u1', 'Deneme', START);
  return l;
};
it('ana düğme çıkmaza girmez: her önerdiği hamle kabul edilir ve gün sonunda iş kalmaz', () => {
  for (const seed of [1, 2, 3, 4]) {
    const l = fresh(seed);
    const seen = new Set<string>();
    for (let day = 0; day < 8; day++) {
      const r = roundNow(l);
      for (const at of [r.practice[0] + HOUR / 2, r.practice[1] + HOUR / 2, r.practice[2] + HOUR / 2]) {
        advance(l, at);
        l.teams.erguvan.condition = [40 + day, 55];
        for (let press = 0; ; press++) {
          assert.ok(press < 25, `${seed}/${day}: aynı yerde dönüyor`);
          const v = viewOf(l, 'erguvan', at);
          const s = nextStep(v, at);
          seen.add(s.label.replace(/\d/g, 'N'));
          let cmd: Command | null = null;
          if (s.act === 'crew') cmd = { do: 'crew' };
          else if (s.act === 'repair') cmd = { do: 'repair', car: s.car! };
          else if (s.open && 'session' in s.open) cmd = { do: 'practice', session: s.open.session, program: 'setup' };
          else if (s.open && 'parcels' in s.open) cmd = { do: 'seen', ids: v.me.results.filter((x) => !x.seen).map((x) => x.id) };
          else if (s.open) cmd = { do: 'plan', quali: v.me.plan.quali, drivers: v.me.plan.drivers };
          else if (s.part) cmd = { do: s.queue ? 'queue' : 'part', part: s.part, approach: 'normal', lean: 0 };
          if (!cmd) break; // the rest only shows something
          const res = act(l, 'erguvan', cmd, at);
          assert.ok(res.ok, `${s.label}: ${JSON.stringify(res)}`);
        }
      }
      advance(l, r.endAt + 60_000);
    }
    assert.ok([...seen].some((x) => x === 'N. aracı onar') && seen.has('Yarış planına bak') && seen.has('N. antrenmana çık'), [...seen].join());
  }
});
