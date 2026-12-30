/** What a long play-through of whole seasons turned up: each of these happened once and must not happen again. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { HOUR, MAX_LEVEL, PARTS, TEAMS, act, advance, createLeague, ek, join, nextInQueue, roundNow, teamList, viewOf, wantsEngine } from '../src/index';
import type { Driver, League } from '../src/index';

const START = Date.UTC(2026, 2, 2, 6);
const league = (seed: number, length: 'sprint' | 'normal' = 'sprint'): League => {
  const l = createLeague({ id: 'x', seed, now: START, owner: null, config: { name: 'Deneme', raceHour: 21, utcOffset: 180, length, isPrivate: false, fair: false, language: 'tr' } });
  join(l, 'jaguare', 'u1', 'Deneme', START);
  return l;
};
const upTo = (l: League, at: number): void => { for (const t of teamList(l)) if (t.userId) t.seenAt = at; advance(l, at); };

it('uydurma bir istek ligi bozamaz', () => {
  const odd: unknown[] = ['constructor', '__proto__', 'toString', '', null, undefined, NaN, Infinity, -1, 1.5, 1e9, {}, [], true];
  const bad: string[] = [];
  let taken = 0;
  {
    const l = league(5);
    const now = START + 6 * HOUR;
    upTo(l, now);
    const t = l.teams.jaguare;
    const [mine] = t.drivers;
    const sale = l.market.find((m) => m.person.kind === 'driver')!;
    const real: Record<string, unknown>[] = [
      { do: 'part', part: 'floor', approach: 'normal', lean: 0 }, { do: 'queue', part: 'floor', approach: 'safe', lean: 1 }, { do: 'unqueue', index: 0 }, { do: 'future', approach: 'safe' },
      { do: 'build', facility: 'tunnel' }, { do: 'train', driverId: mine.id, skill: 'pace' }, { do: 'crew' }, { do: 'repair', car: 0 }, { do: 'engine', car: 0 }, { do: 'veil' }, { do: 'spy', target: 'kestrel' },
      { do: 'practice', session: 0, program: 'setup' }, { do: 'setup', setup: { wing: 50, ride: 50, gear: 50 } }, { do: 'plan', quali: 'normal', drivers: structuredClone(t.plan.drivers) },
      { do: 'seat', seat: 0, driverId: mine.id }, { do: 'buy', listing: sale.id }, { do: 'list', person: mine.id, price: 5 }, { do: 'unlist', person: mine.id }, { do: 'quickSale', person: mine.id },
      { do: 'sign', offer: t.offers[0]?.id }, { do: 'say', line: 'hafta', to: 'kestrel' }, { do: 'duel', target: 'kestrel' }, { do: 'duelAnswer', from: 'kestrel', yes: true },
      { do: 'bid', team: 'kestrel', person: l.teams.kestrel.drivers[0].id, price: 9, give: mine.id }, { do: 'bidAnswer', id: 'b', yes: true }, { do: 'bidDrop', id: 'b' }, { do: 'vote', rule: 'show' },
      { do: 'protest', target: 'kestrel', part: 'floor' }, { do: 'choose', pick: 0 }, { do: 'seen', ids: ['a'] }, { do: 'read' }, { do: 'stay', stay: true }, { do: 'constructor' },
    ];
    const plan = real.find((c) => c.do === 'plan') as { drivers: Record<string, unknown>[] };
    const cases = real.flatMap((c) => Object.keys(c).flatMap((key) => odd.map((x) => ({ c: { ...c, [key]: x }, name: `${String(c.do)}.${key} = ${String(x)}` }))));
    for (const key of Object.keys(plan.drivers[0])) for (const x of odd) cases.push({ c: { ...plan, drivers: [{ ...plan.drivers[0], [key]: x }, plan.drivers[1]] }, name: `plan.${key} = ${String(x)}` });
    for (const key of ['compound', 'laps']) for (const x of odd) cases.push({ c: { ...plan, drivers: [{ ...plan.drivers[0], stints: [{ compound: 'soft', laps: 9, [key]: x }] }, plan.drivers[1]] }, name: `durak.${key} = ${String(x)}` });
    t.money = 60;
    const start = JSON.stringify(l);
    for (const { c, name } of cases) {
      const one = JSON.parse(start) as League;
      let ok = false;
      try { ok = act(one, 'jaguare', c as never, now).ok; } catch (e) { bad.push(`${name} hata fırlattı: ${String(e)}`); }
      if (!ok) continue;
      taken++;
      // Whatever was taken must not stop the clock.
      try { advance(one, now + 6 * HOUR); viewOf(one, 'jaguare', one.at); } catch (e) { bad.push(`${name} saati durdurdu: ${String(e)}`); }
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(taken > 0);
});

it('yarıştan önce başlayan ucuz onarım kazayı silmez, parası geri gelir', () => {
  let seen = 0;
  for (let seed = 1; seed < 40 && seen < 3; seed++) {
    const l = league(seed);
    const t = l.teams.jaguare;
    const r = roundNow(l);
    upTo(l, r.raceAt - 10 * 60_000);
    t.condition = [88, 88];
    t.money = 20;
    for (const car of [0, 1] as const) act(l, 'jaguare', { do: 'repair', car }, r.raceAt - 10 * 60_000);
    // Long enough to be under way at the flag.
    for (const j of t.jobs) if (j.kind === 'repair') j.endsAt = r.endAt + HOUR / 2;
    upTo(l, r.endAt + 1000);
    const hurt = ([0, 1] as const).filter((i) => t.condition[i] < 65);
    if (!hurt.length) continue;
    seen++;
    for (const i of hurt) assert.ok(!t.jobs.some((j) => j.kind === 'repair' && j.car === i));
    assert.equal(t.finance.filter((f) => f.kind === 'repair' && f.amount > 0).length, hurt.length);
    upTo(l, r.endAt + 2 * HOUR);
    for (const i of hurt) assert.ok(t.condition[i] < 65, `araç ${i} ${t.condition[i]}`);
  }
  assert.ok(seen > 0);
});

it('para bekleyen sıradaki iş, para gelince kendiliğinden başlar; tepeye varan parça sırayı tıkamaz', () => {
  const l = league(3);
  const t = l.teams.jaguare;
  t.jobs = [];
  t.money = 0;
  t.queue = [{ part: 'floor', approach: 'normal' }];
  nextInQueue(l, t, START);
  assert.equal(t.jobs.length, 0);
  t.money = 30;
  upTo(l, START + HOUR);
  assert.ok([...t.jobs, ...t.results].some((j) => j.part === 'floor') && !t.queue.length);
  t.jobs = [];
  t.money = 30;
  t.car.floor.level = MAX_LEVEL;
  t.queue = [{ part: 'floor', approach: 'normal' }, { part: 'sidepod', approach: 'normal' }];
  nextInQueue(l, t, l.at);
  assert.ok(t.jobs.some((j) => j.part === 'sidepod') && !t.queue.length);
});

it('son yarıştan sonra ödemeyen reklam önerilmez', () => {
  const l = league(4);
  while (l.phase === 'racing') upTo(l, roundNow(l).endAt + 1000);
  assert.equal(l.teams.jaguare.raceAd, 0);
});

it('bayraktan önce satılan sürücü yarışın puanını yanında götürür', () => {
  const l = league(2);
  const r = roundNow(l);
  upTo(l, r.raceAt + 60_000);
  const k = l.teams.kestrel;
  const d = k.drivers.find((x) => x.id === k.seats[0])!;
  k.drivers = k.drivers.filter((x) => x !== d);
  k.drivers.push({ ...structuredClone(d), id: 'yeni' });
  k.seats[0] = 'yeni';
  l.pool.push(d);
  upTo(l, r.endAt + 1000);
  assert.equal(d.stats.races, 1);
});

it('takımsız sakat sürücü de iyileşir', () => {
  const l = league(6);
  const d = l.pool.find((p): p is Driver => p.kind === 'driver')!;
  d.injured = 2;
  for (let i = 0; i < 2; i++) upTo(l, roundNow(l).endAt + 1000);
  assert.equal(d.injured, 0);
});

it('günün sorusu on bir gün içinde geri gelmez', () => {
  const l = league(7, 'normal');
  const asked: string[] = [];
  for (let i = 0; i < 17; i++) {
    asked.push(l.teams.jaguare.choice!.key);
    upTo(l, roundNow(l).endAt + 1000);
  }
  asked.forEach((k, i) => assert.ok(!asked.slice(Math.max(0, i - 10), i).includes(k), `${k} ${i}`));
});

it('motorlar sezonun sonuna yeter', () => {
  assert.equal(wantsEngine(21, 1, 10, 6), false); // one day more on the old one
  assert.equal(wantsEngine(21, 1, 10, 5), true);
  assert.equal(wantsEngine(4, 1, 10, 9), true);
  assert.equal(wantsEngine(4, 0, 10, 3), false);
});

it('y ile biten adların ekleri', () => {
  assert.equal(ek('McCready', 'in'), "McCready'nin");
  assert.equal(ek('Zielony', 'in'), "Zielony'nin");
  assert.equal(ek('Tremblay', 'in'), "Tremblay'in");
  assert.ok(TEAMS.length === 11 && PARTS.length === 6);
});

it('akşam açılan yeni sezonun ilk yarışı ertesi güne kalır', () => {
  const l = league(8);
  while (l.phase === 'racing') upTo(l, roundNow(l).endAt + 1000);
  act(l, 'jaguare', { do: 'stay', stay: true }, l.at);
  l.nextSeasonAt! += 11.5 * HOUR;
  upTo(l, l.nextSeasonAt! + HOUR);
  assert.equal(l.season, 2);
  assert.equal(roundNow(l).n, 1);
  assert.ok(roundNow(l).practice[0] > l.at && l.teams.jaguare.points === 0);
});
