import assert from 'node:assert/strict';
import { it } from 'node:test';
import { TEAMS, TEAM_KEYS, offersOf, sortOpen } from '../src/index';
import type { OpenLeague } from '../src/index';

const league = (code: string, humans: number, round = 1, near = true, taken: string[] = []): OpenLeague => ({ code, name: code, humans, free: TEAM_KEYS.filter((k) => !taken.includes(k)), round, rounds: 18, raceAt: 0, track: 'lagun', near });
const expected = (key: string) => TEAMS.find((t) => t.key === key)!.expected;

it('teklifler: kolay, orta ve zor birer gerçek koltuk; ayrı liglerden, dolular önce', () => {
  const open = [league('AZ', 1), league('COK', 7), league('ORTA', 4), league('UZAK', 10, 1, false)];
  for (let seed = 0; seed < 60; seed++) {
    const o = offersOf(open, seed);
    assert.deepEqual(o.map((x) => x.league!.code), ['COK', 'ORTA', 'AZ']);
    const [a, b, c] = o.map((x) => expected(x.team));
    assert.ok(a < b && b < c, `${a} ${b} ${c}`);
    for (const x of o) assert.ok(x.league!.free.includes(x.team));
    assert.deepEqual(offersOf(open, seed), o);
  }
});

it('teklifler: dolu koltuk önerilmez, tek lig varsa üçü de oradan, hiç lig yoksa yeni lig', () => {
  const strong = TEAMS.filter((t) => t.expected <= 4).map((t) => t.key);
  const [a, b, c] = offersOf([league('X', 4, 2, true, strong)], 5);
  assert.equal(a.league, null);
  assert.equal(b.league!.code, 'X');
  assert.equal(c.league!.code, 'X');
  assert.deepEqual(offersOf([], 1).map((x) => x.league), [null, null, null]);
});

it('süzgeçler: sana uygun aynı akşamı, kalabalık insanı, yeni başlayan sezon başını öne alır; dolu lig görünmez', () => {
  const full = { ...league('DOLU', 11), free: [] };
  const open = [league('YENI', 2, 1), league('KALABALIK', 8, 6), league('UZAK', 9, 1, false), full];
  assert.deepEqual(sortOpen(open, 'fit').map((l) => l.code), ['KALABALIK', 'YENI']);
  assert.deepEqual(sortOpen(open, 'crowd').map((l) => l.code), ['UZAK', 'KALABALIK', 'YENI']);
  assert.equal(sortOpen(open, 'fresh').at(-1)!.code, 'KALABALIK');
});
