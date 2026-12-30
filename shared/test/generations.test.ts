/** Drivers grow old, stop when they said they would, and young ones come up: over many seasons nobody is lost or doubled. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { DRIVER_POOL, NEWCOMERS, LAST_AGE, NEWCOMERS_A_YEAR, PADDOCK, act, advance, announceLast, createLeague, join, lastChance, overall, roundNow, teamList, viewOf, winterDrop } from '../src/index';
import type { Driver, League } from '../src/index';

const START = Date.UTC(2026, 2, 2, 6);
const league = (seed: number): League => {
  const l = createLeague({ id: 'x', seed, now: START, owner: null, config: { name: 'Deneme', raceHour: 21, utcOffset: 180, length: 'sprint', isPrivate: false, fair: false, language: 'tr' } });
  join(l, 'jaguare', 'u1', 'Deneme', START);
  return l;
};
const all = (l: League): Driver[] => [...teamList(l).flatMap((t) => t.drivers), ...l.pool, ...l.market.filter((m) => !m.seller).map((m) => m.person)].filter((p): p is Driver => p.kind === 'driver');
const nextSeason = (l: League): void => {
  const was = l.season;
  for (let i = 0; i < 40 && l.season === was; i++) {
    const at = l.phase === 'break' ? l.nextSeasonAt! + 1000 : roundNow(l).endAt + 1000;
    if (l.phase === 'break') act(l, 'jaguare', { do: 'stay', stay: true }, l.at);
    for (const t of teamList(l)) if (t.userId) t.seenAt = at;
    advance(l, at);
  }
};

it('sekiz sezon: herkes tek, takımlar tam, gençler geliyor, bırakacağını söyleyen bırakıyor', () => {
  for (const seed of [1, 2]) {
    const l = league(seed);
    const met = new Map(all(l).map((d) => [d.id, d.name]));
    for (let s = 2; s <= 8; s++) {
      const leaving = all(l).filter((d) => d.last).map((d) => d.id);
      nextSeason(l);
      assert.equal(l.season, s);
      const now = all(l);
      const ids = now.map((d) => d.id);
      assert.equal(new Set(ids).size, ids.length, 'aynı kişi iki yerde');
      assert.equal(new Set(now.map((d) => d.name)).size, now.length, 'aynı ad iki kişide');
      assert.equal(new Set(now.map((d) => d.face)).size, now.length, 'aynı yüz iki kişide');
      assert.equal(new Set(now.map((d) => d.no)).size, now.length, 'aynı numara iki kişide');
      assert.ok(leaving.every((id) => !ids.includes(id)), 'bırakacağını söyleyen hâlâ burada');
// The drawn newcomers last four winters; after that the families send as many as there are free faces.
      const young = now.filter((d) => d.rookie === s).length;
      assert.ok(s <= 5 ? young === NEWCOMERS_A_YEAR : young >= 2, `${s}. sezon: ${young}`);
      assert.ok(now.filter((d) => d.rookie === s).every((d) => d.age <= 20 && !met.has(d.id)));
      assert.ok(now.length <= PADDOCK && now.length >= PADDOCK - 4, String(now.length));
      for (const t of teamList(l)) {
        assert.ok(t.drivers.length >= 2 && t.seats[0] !== t.seats[1] && t.seats.every((id) => t.drivers.some((d) => d.id === id)), t.key);
      }
      assert.ok(now.every((d) => d.age <= LAST_AGE));
      now.forEach((d) => met.set(d.id, d.name));
      assert.ok(!/undefined|NaN/.test(JSON.stringify(viewOf(l, 'jaguare', l.at))));
    }
    assert.ok(all(l).filter((d) => d.age <= 23).length >= 8, 'genç kalmamış');
  }
});

it('oyuncunun sürücüsü bırakınca haberi ve yerine geleni kancada bulur', () => {
  const l = league(3);
  const t = l.teams.jaguare;
  const d = t.drivers.find((x) => x.id === t.seats[0])!;
  d.last = true;
  const { name } = d;
  const was = overall(d);
  nextSeason(l);
  const r = t.results.find((x) => x.kind === 'retire');
  assert.equal(r?.name, name);
  const heir = t.drivers.find((x) => x.name === r?.next);
  assert.ok(heir && overall(heir) <= was + 1);
  assert.ok(l.news.some((n) => n.body.join(' ').includes(name)));
});

it('kırk ikiye kadar yarışılır: formda olan bırakmaz, geride kalan otuz sekizden sonra bırakabilir', () => {
  assert.equal(lastChance(37, 50, 75), 0);
  assert.equal(lastChance(41, 90, 75), 0);
  assert.ok(lastChance(39, 70, 75) > 0.3);
  assert.equal(lastChance(42, 95, 75), 1);
  const l = league(4);
  announceLast(l);
  assert.ok(all(l).every((d) => !d.last || d.age >= 38));
  assert.ok(all(l).some((d) => d.age === 40 && overall(d) >= 74), 'kırk yaşında güçlü bir usta');
});

it('yaşlı sürücünün gücü yılına göre düşer', () => {
  const at = (age: number, beat: number, races = 18) => winterDrop({ age, stats: { races, wins: 0, podiums: 0, poles: 0, points: 0, dnf: 0, beat: beat * races } });
  assert.equal(at(33, -5).pace, 0);
  assert.ok(at(40, 5).pace < 0.4, 'iyi yıl gücü korur');
  assert.ok(at(40, -5).pace > 3, 'kötü yıl eritir');
  assert.ok(at(40, 0).pace > at(35, 0).pace);
  assert.ok(at(40, 0).wet < at(40, 0).pace / 2, 'tecrübe daha uzun kalır');
});

it('her yüz ve her soyadı bir kişinindir', () => {
  const people = [...DRIVER_POOL, ...NEWCOMERS];
  assert.equal(new Set(people.map((p) => p.face)).size, people.length);
  assert.equal(new Set(people.map((p) => p.name.split(' ').at(-1))).size, people.length);
});
