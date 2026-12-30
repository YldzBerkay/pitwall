/** What the grid shows must agree with its order: nobody stands behind a slower time of the same session. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { advance, createLeague, join, roundNow } from '../src/index';

it('sıralama: aynı bölümde süreler sırayla artar, binde bire kadar', () => {
  const now = Date.UTC(2026, 2, 2, 6);
  for (let seed = 1; seed <= 30; seed++) {
    const l = createLeague({ id: 'x', seed, now, owner: null, config: { name: 'Deneme', raceHour: 21, utcOffset: 180, length: 'normal', isPrivate: false, fair: false, language: 'tr' } });
    join(l, 'erguvan', 'u1', 'Deneme', now);
    advance(l, roundNow(l).qualiAt + 60_000);
    const rows = l.race!.recipe.quali;
    assert.equal(rows.length, 22);
    for (let i = 1; i < rows.length; i++) if (rows[i].out === rows[i - 1].out) assert.ok(rows[i].time >= rows[i - 1].time, `${seed}: ${i + 1}. sıra ${rows[i].time}, önündeki ${rows[i - 1].time}`);
  }
});
