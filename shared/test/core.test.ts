import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AXES, AXIS_PARTS, DAY, HOUR, PAINTS, PAINT_HOURS, PARTS, POINTS, PRACTICE_HOURS, TEST_HOURS, ROUNDS, TEAMS, TRACKS, act, actPaid, advance, axesOf, calendarFor, createLeague, dailyDone, driverValue, ek, join, lapAt, leave, liveOf, midOf, need, nextDue, numEk, outlineOf, overall,
  partSlots, roundNow, runRace, saleChance, seasonJeton, seatDrivers, setupQuality, standings, strategies, threeIdeas, trackOf, viewOf,
} from '../src/index';
import type { League, TeamState } from '../src/index';
import { CONFIG, START, league } from '../sim/season';

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const toRace = (l: League, laps = 0): number => {
  const r = roundNow(l);
  advance(l, r.raceAt);
  const at = l.race!.recipe.startAt + laps * l.race!.recipe.lapMs + 5;
  advance(l, at);
  return at;
};

describe('veri', () => {
  it('pistlerin istediği şeyler 1 eder, çizgileri kapanır', () => {
    assert.equal(new Set(TRACKS.map((t) => t.key)).size, 24);
    for (const t of TRACKS) {
      assert.ok(Math.abs(t.demand.corner + t.demand.straight + t.demand.traction - 1) < 1e-9, t.key);
      const { points } = outlineOf(t);
      assert.equal(points.length, 240);
      for (const [x, y] of points) assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, t.key);
      for (let i = 1; i < points.length; i++) assert.ok(Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]) < 3.2, `${t.key} atlıyor`);
    }
  });
  it('araç özelliklerinin parça payları 1 eder', () => {
    for (const a of AXES) assert.ok(Math.abs(Object.values(AXIS_PARTS[a]).reduce((s, x) => s + x!, 0) - 1) < 1e-9);
  });
  it('takvim istenen sayıda ve tekrarsız', () => {
    for (const n of Object.values(ROUNDS)) {
      const c = calendarFor(n, TRACKS.map((_, i) => (i * 7) % 24));
      assert.equal(c.length, n);
      assert.equal(new Set(c).size, n);
      assert.ok(c.includes('bogaz') && c.at(-1) === 'lagun');
    }
  });
  it('Türkçe ekler', () => {
    assert.equal(ek('Calvani', 'i'), "Calvani'yi");
    assert.equal(ek('Brecht', 'den'), "Brecht'ten");
    assert.equal(ek('Kovač', 'in'), "Kovač'ın");
    assert.equal(ek('Ashdown', 'e'), "Ashdown'a");
    assert.equal(numEk(17, 'e'), "17'ye");
    assert.equal(numEk(3, 'den'), "3'ten");
    assert.equal(numEk(10, 'den'), "10'dan");
  });
});

describe('lig', () => {
  it('on bir takım, yirmi iki koltuk, herkesin adı ve numarası ayrı', () => {
    const l = league(1);
    assert.equal(Object.keys(l.teams).length, 11);
    const all = [...Object.values(l.teams).flatMap((t) => t.drivers), ...l.pool.filter((p) => p.kind === 'driver'), ...l.market.map((m) => m.person).filter((p) => p.kind === 'driver')];
    assert.equal(all.length, 44);
    assert.equal(new Set(all.map((d) => d.name)).size, 44);
    assert.equal(new Set(all.map((d) => (d.kind === 'driver' ? d.no : 0))).size, 44);
  });
  it('saat bir kerede de adım adım da aynı ligi verir', () => {
    const a = league(7);
    const b = league(7);
    const end = a.at + 3.4 * DAY;
    advance(a, end);
    for (let t = b.at; t < end; t += 37 * 60_000) advance(b, t);
    advance(b, end);
    assert.deepEqual(copy(a), copy(b));
  });
  it('kayıttan okunan lig aynı biçimde sürer', () => {
    const a = league(9);
    advance(a, a.at + 2 * DAY);
    const b = copy(a);
    advance(a, a.at + 2 * DAY);
    advance(b, b.at + 2 * DAY);
    assert.deepEqual(copy(a), copy(b));
  });
  it('insanlar hiçbir yerde kaybolmaz ya da çoğalmaz', () => {
    const l = league(3);
    advance(l, l.at + 14 * DAY);
    const ids = [...Object.values(l.teams).flatMap((t) => t.drivers.map((d) => d.id)), ...l.pool.filter((p) => p.kind === 'driver').map((d) => d.id), ...l.market.filter((m) => m.seller === null && m.person.kind === 'driver').map((m) => m.person.id)];
    assert.equal(ids.length, 44);
    assert.equal(new Set(ids).size, 44);
    for (const t of Object.values(l.teams)) {
      assert.ok(t.drivers.length >= 2 && t.drivers.length <= 4, t.key);
      assert.notEqual(t.seats[0], t.seats[1]);
      assert.ok(t.money > -8, `${t.key} ${t.money}`);
    }
  });
  it('sezon biter, ödeme bir kez yapılır, ikinci sezon aynı ligde başlar', () => {
    const l = league(11);
    assert.ok(join(l, 'erguvan', 'u1', 'Deneme', START));
    assert.ok(!join(l, 'erguvan', 'u2', 'Başka', START));
    assert.ok(!join(l, 'kitsune', 'u1', 'Deneme', START), 'aynı kişi iki takım alamaz');
    for (let i = 0; i < 18; i++) {
      act(l, 'erguvan', { do: 'read' }, roundNow(l).day + 10 * HOUR);
      advance(l, roundNow(l).endAt);
    }
    assert.equal(l.phase, 'break');
    assert.equal(l.grants.filter((g) => g.kind === 'season').length, 1);
    assert.equal(l.past.length, 1);
    assert.ok(act(l, 'erguvan', { do: 'stay', stay: true }, l.at).ok);
    assert.equal(act(l, 'erguvan', { do: 'crew' }, l.at).ok, false);
    advance(l, l.nextSeasonAt!);
    assert.equal(l.season, 2);
    assert.equal(l.phase, 'racing');
    const t = l.teams.erguvan;
    assert.equal(t.userId, 'u1');
    assert.equal(t.points, 0);
    assert.equal(t.finance.length, 1, 'yeni sezonda para sıfırdan başlar');
    advance(l, roundNow(l).endAt);
    assert.equal(l.results.length, 1);
  });
  it('tek oyuncu haftalarca gelmese de takımı onda kalır, lig kapanmaz', () => {
    const l = league(12);
    join(l, 'prairie', 'u1', 'Kayıp', START);
    advance(l, START + 60 * DAY);
    assert.equal(l.teams.prairie.userId, 'u1');
    assert.ok(l.season > 1);
    assert.notEqual(l.phase, 'closed');
    assert.ok(Number.isFinite(nextDue(l)));
  });
  it('son yarış günü ve kış arasında girmeyen, "Kalıyorum" demeyen tek oyuncu yeni sezonda yerindedir', () => {
    const l = league(12);
    join(l, 'prairie', 'u1', 'Kayıp', START);
    for (let i = 0; i < 17; i++) {
      act(l, 'prairie', { do: 'read' }, roundNow(l).day + 10 * HOUR);
      advance(l, roundNow(l).endAt);
    }
    advance(l, roundNow(l).endAt);
    assert.equal(l.phase, 'break');
    advance(l, l.nextSeasonAt!);
    assert.equal(l.season, 2);
    assert.equal(l.teams.prairie.userId, 'u1');
  });
  it('başka oyuncu varken günlerdir gelmeyen takımını bırakır', () => {
    const l = league(12);
    join(l, 'prairie', 'u1', 'Kayıp', START);
    join(l, 'kitsune', 'u2', 'Gelen', START);
    for (let day = 1; day <= 7; day++) {
      l.teams.kitsune.seenAt = START + day * DAY;
      advance(l, START + day * DAY);
    }
    assert.equal(l.teams.prairie.userId, null);
    assert.equal(l.teams.kitsune.userId, 'u2');
  });
  it('herkes birden kaybolursa en son girenin koltuğu durur', () => {
    const l = league(12);
    join(l, 'kitsune', 'u1', 'Sonra giden', START);
    join(l, 'prairie', 'u2', 'Önce giden', START);
    l.teams.kitsune.seenAt = START + DAY;
    advance(l, START + 10 * DAY);
    assert.equal(l.teams.kitsune.userId, 'u1');
    assert.equal(l.teams.prairie.userId, null);
  });
  it('herkes kendisi bırakırsa lig sezon sonunda kapanır', () => {
    const l = league(12);
    join(l, 'prairie', 'u1', 'Giden', START);
    leave(l, l.teams.prairie, START, 'left');
    advance(l, START + 24 * DAY);
    assert.equal(l.phase, 'closed');
    assert.equal(nextDue(l), Infinity);
  });
});

describe('hamleler', () => {
  const mine = (seed = 21): [League, TeamState] => {
    const l = league(seed);
    join(l, 'kitsune', 'u1', 'Deneme', START);
    return [l, l.teams.kitsune];
  };
  it('parça işi: para düşer, tezgâh dolar, bitince puan gelir', () => {
    const [l, t] = mine();
    const before = t.money;
    const { level, xp } = t.car.floor;
    assert.ok(act(l, t.key, { do: 'part', part: 'floor', approach: 'safe' }, START).ok);
    assert.ok(t.money < before);
    assert.deepEqual(act(l, t.key, { do: 'part', part: 'floor', approach: 'safe' }, START), { ok: false, error: 'busy' });
    assert.ok(act(l, t.key, { do: 'part', part: 'sidepod', approach: 'bold' }, START).ok);
    assert.equal(partSlots(t.facilities.factory), 2);
    assert.deepEqual(act(l, t.key, { do: 'part', part: 'rearWing', approach: 'bold' }, START), { ok: false, error: 'slot' });
    advance(l, Math.max(...t.jobs.map((j) => j.endsAt)));
    assert.equal(t.jobs.length, 0);
    const got = t.results.find((r) => r.part === 'floor')!;
    assert.ok(got.gain! > 150);
    assert.ok(t.car.floor.level > level || t.car.floor.xp > xp);
  });
  it('sıradaki iş kendiliğinden başlar', () => {
    const [l, t] = mine();
    for (const [part, i] of [['floor', 0], ['sidepod', 1]] as const) assert.ok(act(l, t.key, { do: 'part', part, approach: 'bold' }, START + i).ok);
    assert.ok(act(l, t.key, { do: 'queue', part: 'floor', approach: 'normal' }, START).ok);
    assert.equal(t.queue.length, 1);
    const first = t.jobs.find((j) => j.part === 'floor')!.endsAt;
    advance(l, first);
    assert.equal(t.queue.length, 0);
    assert.equal(t.jobs.find((j) => j.part === 'floor')!.startedAt, first);
  });
  it('gizli testin sonucu iki saat sonra gelir, sıralamaya sıkışırsa ondan önce biter', () => {
    const [l, t] = mine();
    const r = roundNow(l);
    const xp = JSON.stringify(t.car.floor);
    assert.ok(act(l, t.key, { do: 'test', part: 'floor' }, START).ok);
    assert.deepEqual(act(l, t.key, { do: 'test', part: 'floor' }, START), { ok: false, error: 'busy' });
    advance(l, START + TEST_HOURS * HOUR - 1);
    assert.ok(t.knowledge.setup < 100 && JSON.stringify(t.car.floor) === xp);
    advance(l, START + TEST_HOURS * HOUR);
    assert.ok(t.knowledge.setup === 100 && JSON.stringify(t.car.floor) !== xp);
    Object.assign(t, { money: 20 });
    assert.ok(act(l, t.key, { do: 'test', part: 'floor' }, r.qualiAt - 60_000).ok);
    assert.ok(t.jobs.find((j) => j.kind === 'test')!.endsAt < r.qualiAt);
  });
  it('boya kuruyunca görünür, rafta olmayan boya ve tek renk kabul edilmez, takım el değiştirince silinir', () => {
    const [l, t] = mine();
    const look = { primary: PAINTS[0], secondary: PAINTS[16], accent: PAINTS[20], pattern: 'wave' };
    for (const bad of [{ ...look, primary: '#123456' }, { ...look, secondary: look.primary }, { ...look, pattern: 'toString' }]) assert.deepEqual(act(l, t.key, { do: 'paint', look: bad }, START), { ok: false, error: 'invalid' });
    assert.deepEqual(act(l, t.key, { do: 'paint', look: null }, START), { ok: false, error: 'done' });
    assert.ok(act(l, t.key, { do: 'paint', look }, START).ok);
    assert.equal(t.look ?? null, null);
    advance(l, START + PAINT_HOURS * HOUR);
    assert.deepEqual(viewOf(l, 'kestrel', l.at, null).teams.find((x) => x.key === t.key)!.paint, look);
    leave(l, t, l.at, 'left');
    assert.equal(t.look, null);
  });
  it('seans kendi saatinden önce açılmaz, bilgi bandı daralır ve doğruyu hep içerir', () => {
    const [l, t] = mine();
    const r = roundNow(l);
    assert.deepEqual(act(l, t.key, { do: 'practice', session: 2, program: 'setup' }, r.practice[2] - 1), { ok: false, error: 'early' });
    let width = 200;
    for (const s of [0, 1, 2] as const) {
      advance(l, r.practice[s]);
      const at = r.practice[s] + 1;
      const before = t.knowledge.setup;
      assert.ok(act(l, t.key, { do: 'practice', session: s, program: 'setup' }, at).ok);
      assert.deepEqual(act(l, t.key, { do: 'practice', session: s, program: 'long' }, at), { ok: false, error: 'done' });
      assert.equal(t.knowledge.setup, before, 'araçlar pistteyken sonuç yok');
      advance(l, at + PRACTICE_HOURS * HOUR);
      assert.ok(before === 100 || t.knowledge.setup > before);
      assert.ok(t.results.some((x) => x.kind === 'practice' && x.session === s && x.from === before && x.to === t.knowledge.setup));
      const now = Object.values(t.knowledge.bands).reduce((a, [x, y]) => a + y - x, 0);
      assert.ok(now <= width);
      width = now;
      for (const k of ['wing', 'ride', 'gear'] as const) assert.ok(t.knowledge.bands[k][0] <= r.ideal[k] + 1 && t.knowledge.bands[k][1] >= r.ideal[k] - 1, k);
      assert.equal(t.plan.setup.wing, midOf(t.knowledge.bands.wing));
    }
    assert.ok(setupQuality(t.plan, r) > 0.9);
    advance(l, r.qualiAt);
    assert.deepEqual(act(l, t.key, { do: 'setup', setup: { wing: 1, ride: 1, gear: 1 } }, r.qualiAt + 1), { ok: false, error: 'late' });
  });
  it('yarış planı pist uzunluğuna uymak zorunda', () => {
    const [l, t] = mine();
    const { laps } = trackOf(roundNow(l).track);
    const d = (n: number) => ({ stints: [{ compound: 'soft' as const, laps: 10 }, { compound: 'hard' as const, laps: n - 10 }], pace: 'normal' as const, scPit: true, rain: 'normal' as const });
    assert.equal(act(l, t.key, { do: 'plan', quali: 'max', drivers: [d(laps), d(laps + 1)] }, START).ok, false);
    assert.ok(act(l, t.key, { do: 'plan', quali: 'max', drivers: [d(laps), d(laps)] }, START).ok);
    assert.equal(t.plan.own, true);
  });
  it('pazar: alınan sürücü gelir, kendi sürücünü değerinin bir buçuk katından pahalıya koyamazsın', () => {
    const [l, t] = mine();
    const m = l.market.filter((x) => x.person.kind === 'driver').sort((a, b) => a.price - b.price)[0];
    assert.ok(act(l, t.key, { do: 'buy', listing: m.id }, START).ok);
    assert.equal(t.drivers.length, 3);
    const bench = t.drivers.find((d) => !t.seats.includes(d.id))!;
    assert.deepEqual(act(l, t.key, { do: 'list', person: bench.id, price: driverValue(bench) * 1.6 }, START), { ok: false, error: 'price' });
    assert.ok(act(l, t.key, { do: 'list', person: bench.id, price: driverValue(bench) }, START).ok);
    const other = seatDrivers(t)[0];
    assert.deepEqual(act(l, t.key, { do: 'list', person: other.id, price: driverValue(other) }, START), { ok: false, error: 'few' });
    advance(l, START + 5 * DAY);
    assert.equal(t.drivers.length, 2, 'değerinden satılan sürücü birkaç günde gider');
    assert.ok(saleChance(1, 1) > 0.85 && saleChance(1.4, 1) < 0.2);
  });
  it('koltuk değişimi ve paralı kısaltmanın tavanı', () => {
    const [l, t] = mine();
    const [a, b] = t.seats;
    assert.ok(act(l, t.key, { do: 'seat', seat: 0, driverId: b }, START).ok);
    assert.deepEqual(t.seats, [b, a]);
    for (let i = 0; i < 2; i++) {
      act(l, t.key, { do: 'part', part: PARTS[i], approach: 'normal' }, START);
      assert.ok(actPaid(l, t.key, { do: 'skip', job: t.jobs[0].id }, START).ok);
      advance(l, START + i + 1);
    }
    act(l, t.key, { do: 'part', part: 'floor', approach: 'normal' }, START + 5);
    assert.deepEqual(actPaid(l, t.key, { do: 'skip', job: t.jobs[0].id }, START + 5), { ok: false, error: 'limit' });
  });
  it('günün listesi bir kez öder', () => {
    const [l, t] = mine();
    const r = roundNow(l);
    advance(l, r.practice[0]);
    const at = r.practice[0] + 1;
    act(l, t.key, { do: 'read' }, at);
    act(l, t.key, { do: 'choose', pick: 0 }, at);
    act(l, t.key, { do: 'part', part: 'floor', approach: 'normal' }, at);
    act(l, t.key, { do: 'part', part: 'sidepod', approach: 'normal' }, at);
    act(l, t.key, { do: 'crew' }, at);
    act(l, t.key, { do: 'practice', session: 0, program: 'setup' }, at);
    act(l, t.key, { do: 'plan', quali: 'normal', drivers: copy(t.plan.drivers) }, at);
    assert.ok(dailyDone(t));
    act(l, t.key, { do: 'read' }, at);
    assert.equal(l.grants.filter((g) => g.kind === 'daily').length, 1);
    assert.equal(t.finance.filter((f) => f.kind === 'daily').length, 1);
  });
});

describe('yarış', () => {
  it('emir yalnız sonrasını değiştirir', () => {
    const l = league(31);
    join(l, 'kestrel', 'u1', 'Deneme', START);
    toRace(l, 20);
    const { recipe } = l.race!;
    const plain = runRace(recipe, []);
    const at = recipe.startAt + 20 * recipe.lapMs + 9;
    assert.equal(lapAt(l, at), 20);
    assert.ok(act(l, 'kestrel', { do: 'call', car: 0, compound: 'hard' }, at).ok);
    const changed = runRace(recipe, l.race!.orders);
    assert.deepEqual(changed.frames.slice(0, 20), plain.frames.slice(0, 20));
    assert.notDeepEqual(changed.frames[20], plain.frames[20]);
    assert.ok(changed.events.some((e) => e.lap === 21 && (e.kind === 'pit' || e.kind === 'slowPit') && e.car === 0));
  });
  it('canlı görünüm geleceği göstermez', () => {
    const l = league(32);
    const at = toRace(l, 12);
    const v = liveOf(l, at, 0, null)!;
    assert.equal(v.frames.length, 12);
    assert.ok(v.lines.every((x) => x.lap <= 12));
    assert.equal(v.rows, null);
    assert.equal(liveOf(l, at, 10, null)!.frames.length, 2);
    const open = JSON.stringify(viewOf(l, 'kestrel', at, null));
    for (const secret of ['"ideal"', '"wetness"', '"seed"', '"botSkill":0.85']) assert.ok(!open.includes(secret), secret);
  });
  it('sonuç: puan toplamı, herkes bir kez, kuru yarışta iki ayrı hamur', () => {
    for (let s = 40; s < 48; s++) {
      const l = league(s);
      advance(l, roundNow(l).endAt);
      const { rows, wet } = l.last!;
      assert.equal(rows.length, 22);
      assert.equal(new Set(rows.map((r) => r.car)).size, 22);
      const finished = rows.filter((r) => r.status === 'finished');
      assert.equal(rows.reduce((a, r) => a + r.points, 0), POINTS.slice(0, finished.length).reduce((a, x) => a + x, 0));
      for (let i = 1; i < finished.length; i++) assert.ok(finished[i].gap! >= finished[i - 1].gap!);
      if (!wet) for (const r of finished) assert.ok(new Set(r.stops).size >= 2, `${s} ${r.driver} ${r.stops}`);
      assert.equal(standings(l).reduce((a, t) => a + t.points, 0), rows.reduce((a, r) => a + r.points, 0));
    }
  });
  it('stratejiler tur sayısını tutar ve üç fikir birbirinden farklı', () => {
    const l = league(5);
    for (const t of TRACKS) {
      const d = seatDrivers(l.teams.kestrel)[0];
      const ax = axesOf(l.teams.kestrel.car);
      for (const s of strategies(t, ax, d)) assert.equal(s.stints.reduce((a, x) => a + x.laps, 0), t.laps);
      const three = threeIdeas(t, ax, d).map((s) => s.stints.map((x) => x.compound).join());
      assert.equal(new Set(three).size, 3, t.key);
    }
  });
});

describe('ödeme', () => {
  it('jeton hedefe ve aktifliğe bağlı, seyrek ligde azalır', () => {
    assert.equal(seasonJeton(1, 1, 1, 11, 1).total, 139);
    assert.equal(seasonJeton(1, 1, 1, 11, 0.3).total, 0);
    assert.ok(seasonJeton(5, 8, 11, 11, 1).total > seasonJeton(3, 1, 1, 11, 1).total, 'zayıf takımı yükseltmek, favoriyi üçüncü yapmaktan değerli');
    assert.ok(seasonJeton(1, 1, 1, 1, 1).total < 100);
  });
  it('seviye maliyeti hep artar', () => {
    for (let i = 2; i < 20; i++) assert.ok(need(i) > need(i - 1));
    assert.equal(TEAMS.length, 11);
    assert.equal(CONFIG.raceHour, 21);
    assert.ok(createLeague && overall(seatDrivers(league(1).teams.kestrel)[0]) > 85);
  });
});
