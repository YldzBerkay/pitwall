/** Duels, offers, votes, part characters, next season's car and the question of the day: with people on both sides. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BID_LOW, DUEL_ASKED, LEAN_STEP, PARTS, QUESTIONS, RULES, SAY_PER_ROUND, act, addXp, advance, answerQuestion, axesOf, botLikes, carAt, closeVote, createLeague, driverValue, duelOf, futureLevels, h2hOf, join, leanGain, openVote, overall,
  TRIAL, beginTrial, pairUp, roundNow, ruleOn, trialView, standings, teamList, trustRisk, upgrade, viewOf, voteRounds,
 ENGINE_HOURS, HOUR, askerOf, signsOf,
} from '../src/index';
import type { Command, League, LiveOrder, RuleKey, TeamState } from '../src/index';
import { CONFIG, START, league } from '../sim/season';

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const two = (seed = 7): [League, TeamState, TeamState] => {
  const l = league(seed);
  assert.ok(join(l, 'erguvan', 'u1', 'Ayşe', START));
  assert.ok(join(l, 'jaguare', 'u2', 'Can', START));
  return [l, l.teams.erguvan, l.teams.jaguare];
};
const ok = (r: { ok: boolean; error?: string }) => assert.ok(r.ok, r.error);
const fails = (r: { ok: boolean; error?: string }, error: string) => assert.deepEqual(r, { ok: false, error });

describe('düello', () => {
  it('soruluyor, kabul ediliyor, para ligden geliyor, kaybeden bir şey ödemiyor', () => {
    const [l, a, b] = two();
    ok(act(l, 'erguvan', { do: 'duel', target: 'jaguare' }, START + 1));
    assert.equal(duelOf(l, 'erguvan'), null);
    fails(act(l, 'erguvan', { do: 'duel', target: 'prairie' }, START + 2), 'limit');
    ok(act(l, 'jaguare', { do: 'duelAnswer', from: 'erguvan', yes: true }, START + 3));
    assert.equal(duelOf(l, 'jaguare')?.a, 'erguvan');
    fails(act(l, 'jaguare', { do: 'duel', target: 'kestrel' }, START + 4), 'done');
    advance(l, roundNow(l).endAt);
    const paid = [a, b].map((t) => t.finance.filter((f) => f.kind === 'duel').reduce((s, f) => s + f.amount, 0));
    assert.deepEqual(paid.slice().sort(), [0, DUEL_ASKED]);
    const log = l.duelLog.find((d) => d.a === 'erguvan')!;
    const best = (t: TeamState) => Math.min(...t.history[0].pos);
    assert.equal(log.winner, best(a) < best(b) ? 'erguvan' : 'jaguare');
    assert.deepEqual(h2hOf(l, 'erguvan', 'jaguare'), log.winner === 'erguvan' ? [1, 0] : [0, 1]);
    assert.deepEqual(h2hOf(l, 'jaguare', 'erguvan'), log.winner === 'erguvan' ? [0, 1] : [1, 0]);
  });
  it('kimse sormazsa sıralamada herkese biri düşer, insan insana denk gelir', () => {
    const [l] = two();
    pairUp(l);
    assert.equal(duelOf(l, 'erguvan'), duelOf(l, 'jaguare'));
    const seen = l.duels.flatMap((d) => [d.a, d.b]);
    assert.equal(new Set(seen).size, seen.length);
    assert.equal(seen.length, 10);
  });
  it('karşılıklı soru anlaşma demektir', () => {
    const [l] = two();
    ok(act(l, 'erguvan', { do: 'duel', target: 'jaguare' }, START + 1));
    ok(act(l, 'jaguare', { do: 'duel', target: 'erguvan' }, START + 2));
    assert.equal(l.duels.filter((d) => d.state === 'on').length, 1);
  });
});

describe('teklif ve takas', () => {
  const third = (l: League, t: TeamState) => {
    const m = l.market.filter((x) => x.person.kind === 'driver').sort((x, y) => x.price - y.price)[0];
    t.money += 20;
    ok(act(l, t.key, { do: 'buy', listing: m.id }, START + 1));
    l.now = 1; // the next round: nobody is fresh any more
    return t.drivers.at(-1)!;
  };
  it('para karşılığı: iki kasa ve iki kadro birlikte değişir', () => {
    const [l, a, b] = two();
    const d = third(l, b);
    a.money = 60;
    const price = driverValue(d);
    const [ma, mb] = [a.money, b.money];
    ok(act(l, 'erguvan', { do: 'bid', team: 'jaguare', person: d.id, price }, START + 5));
    fails(act(l, 'erguvan', { do: 'bidAnswer', id: l.bids[0].id, yes: true }, START + 6), 'unknown');
    ok(act(l, 'jaguare', { do: 'bidAnswer', id: l.bids[0].id, yes: true }, START + 7));
    assert.ok(a.drivers.includes(d) && !b.drivers.includes(d));
    assert.ok(Math.abs(a.money + b.money - ma - mb) < 0.011);
    assert.equal(l.bids.length, 0);
  });
  it('takas: iki sürücüsü olan da koltuğunu doldurarak satabilir', () => {
    const [l, a, b] = two();
    l.now = 1;
    a.money = 60;
    const [mine, theirs] = [a.drivers[1], b.drivers[0]];
    fails(act(l, 'erguvan', { do: 'bid', team: 'jaguare', person: theirs.id, price: driverValue(theirs) }, START + 1), 'few');
    ok(act(l, 'erguvan', { do: 'bid', team: 'jaguare', person: theirs.id, price: Math.max(0, driverValue(theirs) - driverValue(mine)), give: mine.id }, START + 2));
    ok(act(l, 'jaguare', { do: 'bidAnswer', id: l.bids[0].id, yes: true }, START + 3));
    assert.deepEqual([a.drivers.length, b.drivers.length], [2, 2]);
    assert.ok(a.seats.includes(theirs.id) && b.seats.includes(mine.id));
  });
  it('arkadaşa bedava sürücü verilemez', () => {
    const [l, a, b] = two();
    const d = third(l, b);
    a.money = 90;
    fails(act(l, 'erguvan', { do: 'bid', team: 'jaguare', person: d.id, price: driverValue(d) * (BID_LOW - 0.1) }, START + 5), 'fair2');
    fails(act(l, 'erguvan', { do: 'bid', team: 'jaguare', person: d.id, price: driverValue(d) * 1.9 }, START + 5), 'fair2');
    fails(act(l, 'erguvan', { do: 'bid', team: 'kitsune', person: l.teams.kitsune.drivers[0].id, price: 0.1, give: a.drivers.slice().sort((x, y) => driverValue(x) - driverValue(y))[0].id }, START + 5), 'price');
    fails(act(l, 'erguvan', { do: 'bid', team: 'jaguare', person: d.id, price: driverValue(d) * 1.4 }, START + 5), 'fair2');
    fails(act(l, 'erguvan', { do: 'bid', team: 'jaguare', person: d.id, price: Number.NaN }, START + 5), 'invalid');
  });
  it('iki arkadaş aynı sürücüyü gidip getirerek kasa şişiremez', () => {
    const [l, a, b] = two();
    const d = third(l, b);
    a.money = 90;
    ok(act(l, 'erguvan', { do: 'bid', team: 'jaguare', person: d.id, price: driverValue(d) * 0.92 }, START + 5));
    ok(act(l, 'jaguare', { do: 'bidAnswer', id: l.bids[0].id, yes: true }, START + 6));
    l.now = 2;
    fails(act(l, 'jaguare', { do: 'bid', team: 'erguvan', person: d.id, price: driverValue(d) * 1.1 }, START + 7), 'back');
    ok(act(l, 'erguvan', { do: 'list', person: d.id, price: driverValue(d) * 1.1 }, START + 8));
    fails(act(l, 'jaguare', { do: 'buy', listing: l.market.at(-1)!.id }, START + 2 * 3_600_000), 'back');
    const other = l.teams.erguvan.drivers.find((x) => x !== d)!;
    l.market = l.market.filter((m) => m.person.id !== d.id);
    ok(act(l, 'erguvan', { do: 'list', person: other.id, price: driverValue(other) * 1.05 }, START + 9));
    fails(act(l, 'jaguare', { do: 'buy', listing: l.market.at(-1)!.id }, START + 2 * 3_600_000), 'pair');
  });
  it('insandan insana ilan: bir saat padoğun, fiyatı değerine yakın', () => {
    const [l, a, b] = two();
    const d = third(l, b);
    a.money = 90;
    ok(act(l, 'jaguare', { do: 'list', person: d.id, price: driverValue(d) * 0.6 }, START + 5));
    fails(act(l, 'erguvan', { do: 'buy', listing: l.market.at(-1)!.id }, START + 6), 'fair2');
    l.market.at(-1)!.price = driverValue(d);
    fails(act(l, 'erguvan', { do: 'buy', listing: l.market.at(-1)!.id }, START + 6), 'hold');
    ok(act(l, 'erguvan', { do: 'buy', listing: l.market.at(-1)!.id }, START + 6 + 3_600_000));
  });
  it('bot iyi teklifi alır, kötüyü almaz', () => {
    const [l] = two();
    const t = l.teams.kitsune;
    const d = t.drivers[1];
    assert.ok(!botLikes(t, d, driverValue(d) * 0.9, null));
    assert.ok(botLikes(t, d, driverValue(d) * 1.6, { ...d, id: 'x' }));
  });
});

describe('oylama', () => {
  it('sezonda üç kez, çoğunluk kazanır, eşitliği alttaki takım bozar, süre dolunca biter', () => {
    const [l] = two();
    assert.equal(voteRounds(18).length, 3);
    l.now = voteRounds(18)[0] - 1;
    openVote(l);
    const [x, y] = l.vote!.options as [RuleKey, RuleKey];
    ok(act(l, 'erguvan', { do: 'vote', rule: x }, START + 1));
    ok(act(l, 'jaguare', { do: 'vote', rule: y }, START + 2));
    fails(act(l, 'jaguare', { do: 'vote', rule: RULES.find((r) => !l.vote!.options.includes(r))! }, START + 3), 'invalid');
    const lowest = standings(l).filter((t) => t.userId).at(-1)!.key;
    closeVote(l, START + 4);
    assert.equal(l.rule!.key, lowest === 'jaguare' ? y : x);
    assert.ok(ruleOn(l, l.rule!.key));
    l.now = l.rule!.until;
    assert.ok(!ruleOn(l, l.rule!.key));
  });
  it('başkasının neye oy verdiği sayımdan önce görünmez', () => {
    const [l] = two();
    l.now = voteRounds(18)[0] - 1;
    openVote(l);
    ok(act(l, 'erguvan', { do: 'vote', rule: l.vote!.options[0] }, START + 1));
    const v = viewOf(l, 'jaguare', START + 2, 'u2');
    assert.deepEqual(v.vote!.voted, ['erguvan']);
    assert.equal(v.vote!.mine, null);
    assert.ok(!JSON.stringify(v.vote).includes('"votes"'));
  });
});

describe('parçanın karakteri ve güveni', () => {
  it('bir yana kazanılan öteki yanda kaybedilir', () => {
    const car = carAt(8, {});
    const plain = axesOf(car);
    car.rearWing.lean = 1;
    const x = axesOf(car);
    assert.ok(x.straight > plain.straight && x.corner < plain.corner);
    assert.ok(Math.abs(leanGain(car.rearWing, 'rearWing', 'straight') + leanGain(car.rearWing, 'rearWing', 'corner')) < 1e-9);
  });
  it('iş parçayı istenen yöne çeker, güveni düşürür; yarış geri verir', () => {
    const [l, t] = two();
    const before = t.car.rearWing.trust;
    ok(act(l, 'erguvan', { do: 'part', part: 'rearWing', approach: 'bold', lean: 1 }, START + 1));
    advance(l, t.jobs.find((j) => j.part === 'rearWing')!.endsAt);
    assert.equal(t.car.rearWing.lean, LEAN_STEP);
    const after = t.car.rearWing.trust;
    assert.ok(after < before);
    advance(l, roundNow(l).endAt);
    assert.ok(t.car.rearWing.trust > after);
  });
  it('yeni parça daha çok bozulur', () => { assert.ok(trustRisk(30) > 1.7 && trustRisk(100) < 0.8); });
});

describe('gelecek sezon', () => {
  it('tezgâhı paylaşır, puanı kışın seviyeye döner', () => {
    assert.ok(futureLevels(0) === 0 && futureLevels(1000) > 0.6 && futureLevels(1e6) <= 1.9);
    const run = (work: boolean) => {
      const l = league(77);
      join(l, 'albion', 'u1', 'Ayşe', START);
      const t = l.teams.albion;
      while (l.phase === 'racing') {
        t.seenAt = l.at;
        t.stay = true;
        if (work && l.now >= 4) act(l, 'albion', { do: 'future', approach: 'safe' }, l.at);
        t.money = Math.max(t.money, 5);
        advance(l, roundNow(l).endAt);
      }
      t.stay = true;
      const place = standings(l).indexOf(t) + 1;
      const redraw = l.nextRule!;
      advance(l, l.nextSeasonAt!);
      return { place, redraw, level: PARTS.reduce((s, p) => s + t.car[p].level + 0, 0) / 6, part: t.car[redraw].level, l };
    };
    const [a, b] = [run(false), run(true)];
    assert.equal(b.l.season, 2);
    assert.equal(b.l.teams.albion.future, 0);
    assert.ok(b.level - a.level + (b.place - a.place) * 0.38 > 0.3, `${a.level} ${b.level}`);
    assert.equal(b.l.nextRule, null);
  });
  it('erken sezonda ve ikinci kez aynı anda başlatılamaz', () => {
    const [l] = two();
    fails(act(l, 'erguvan', { do: 'future', approach: 'normal' }, START + 1), 'early');
    l.now = 5;
    ok(act(l, 'erguvan', { do: 'future', approach: 'normal' }, START + 2));
    fails(act(l, 'erguvan', { do: 'future', approach: 'normal' }, START + 3), 'busy');
  });
});

describe('motor havuzu', () => {
  it('yarış eskitir, yenisi raftan gelir, raf boşsa on sıra geriden başlatır', () => {
    const [l, t] = two();
    fails(act(l, 'erguvan', { do: 'engine', car: 0 }, START + 1), 'done');
    advance(l, roundNow(l).endAt);
    assert.ok(t.engines[0] < 95 && t.condition.every((c) => c === 100 || t.history[0].pos.some((p) => p > 14)));
    ok(act(l, 'erguvan', { do: 'engine', car: 0 }, l.at));
    assert.ok(t.engines[0] < 95, 'usta yarım saat çalışır');
    fails(act(l, 'erguvan', { do: 'engine', car: 0 }, l.at), 'busy');
    advance(l, l.at + ENGINE_HOURS * HOUR);
    assert.deepEqual([t.engines[0], t.spares[0], t.drop[0]], [100, 1, 0]);
    Object.assign(t, { engines: [20, 20], spares: [0, 0], money: 20 });
    ok(act(l, 'erguvan', { do: 'engine', car: 1 }, l.at + 1));
    assert.equal(t.drop[1], 10);
    advance(l, roundNow(l).qualiAt);
    const r = l.race!.recipe;
    const car = r.entries.filter((e) => e.team === 'erguvan')[1].car;
    const [was, now] = [r.quali.findIndex((q) => q.car === car), r.grid.indexOf(car)];
    assert.equal(now, Math.min(21, was + 10));
    assert.equal(new Set(r.grid).size, 22);
    advance(l, roundNow(l).endAt);
    assert.equal(t.drop[1], 0);
  });
});

describe('gri alan ve itiraz', () => {
  const grey = (): [League, TeamState, TeamState] => {
    const [l, a, b] = two();
    l.now = 3;
    b.money = 20;
    ok(act(l, 'jaguare', { do: 'part', part: 'floor', approach: 'grey' }, START + 1));
    advance(l, b.jobs.find((j) => j.part === 'floor')!.endsAt);
    assert.equal(b.grey[0].part, 'floor');
    return [l, a, b];
  };
  it('doğru itiraz parçayı söker, parayı geri verir, puan kazandırır', () => {
    const [l, a, b] = grey();
    const [ma, mb] = [a.money, b.money];
    const { level, xp } = b.car.floor;
    ok(act(l, 'erguvan', { do: 'protest', target: 'jaguare', part: 'floor' }, l.at));
    assert.equal(b.grey.length, 0);
    assert.ok(b.car.floor.level < level || b.car.floor.xp < xp);
    assert.ok(Math.abs(a.money - ma) < 0.011 && Math.abs(mb - b.money - 2) < 0.011);
    assert.ok(l.grants.some((g) => g.kind === 'protest' && g.userId === 'u1'));
    fails(act(l, 'erguvan', { do: 'protest', target: 'kestrel', part: 'floor' }, l.at), 'limit');
  });
  it('yanlış itiraz yalnız itiraz edene pahalıdır', () => {
    const [l, a, b] = grey();
    const copyOf = copy(b);
    const ma = a.money;
    ok(act(l, 'erguvan', { do: 'protest', target: 'jaguare', part: 'sidepod' }, l.at));
    assert.ok(Math.abs(ma - a.money - 0.6) < 0.011);
    assert.deepEqual(b, copyOf);
  });
});

describe('rakip sisi', () => {
  it('sayılar gizli, evre ve kelime açık; casus üç yarışlığına açar', () => {
    const [l, a] = two();
    const see = () => viewOf(l, 'erguvan', l.at, 'u1').teams.find((t) => t.key === 'kestrel')!;
    assert.equal(see().known, null);
    assert.ok(see().phases.floor >= 2 && see().look.corner >= 3);
    a.intel.kestrel = roundNow(l).n + 1;
    assert.ok(see().known!.parts.floor.level > 5);
    l.now += 2;
    assert.equal(see().known, null);
    assert.ok(viewOf(l, 'erguvan', l.at, 'u1').teams.find((t) => t.key === 'erguvan')!.known);
  });
});

describe('günün kararı', () => {
  it('her gün bir soru, tek cevap, aynı lig aynı sonucu verir', () => {
    const [l, t] = two();
    assert.ok(t.choice && QUESTIONS.some((q) => q.key === t.choice!.key));
    const twin = copy(l);
    ok(act(l, 'erguvan', { do: 'choose', pick: 1 }, START + 1));
    fails(act(l, 'erguvan', { do: 'choose', pick: 0 }, START + 2), 'done');
    ok(act(twin, 'erguvan', { do: 'choose', pick: 1 }, START + 1));
    assert.deepEqual(twin.teams.erguvan, t);
  });
  it('hiçbir cevap takımı bozmaz', () => {
    for (const q of QUESTIONS) for (const pick of [0, 1] as const) {
      const [l, t] = two(11);
      t.choice = { key: q.key, round: 1, pick: null, at: START, driverId: t.seats[0] };
      assert.ok(answerQuestion(l, t, pick, 1, START));
      assert.ok(!q.title.includes('undefined') && t.crew <= 99 && t.drivers.every((d) => d.energy <= 100 && d.form <= 98));
    }
  });
});

describe('telsiz', () => {
  it('hazır söz, aralık ve sınır', () => {
    const [l] = two();
    let at = START;
    fails(act(l, 'erguvan', { do: 'say', line: 'küfür' }, at), 'invalid');
    fails(act(l, 'erguvan', { do: 'say', line: 'ayna' }, at), 'invalid');
    for (let i = 0; i < SAY_PER_ROUND; i++) ok(act(l, 'erguvan', { do: 'say', line: 'ayna', to: 'jaguare' }, (at += 5000)));
    fails(act(l, 'erguvan', { do: 'say', line: 'hafta' }, at + 9000), 'limit');
    ok(act(l, 'jaguare', { do: 'say', line: 'cay' }, at + 9000));
    fails(act(l, 'jaguare', { do: 'say', line: 'cay' }, at + 9500), 'soon');
  });
});

it('eski sürümle başlamış lig açılınca kaldığı yerden sürer', () => {
  const [l] = two();
  advance(l, roundNow(l).raceAt + 60_000);
  const old = copy(l) as unknown as Record<string, unknown> & League;
  for (const k of ['wire', 'duels', 'duelLog', 'h2h', 'bids', 'vote', 'rule', 'nextRule']) delete (old as Record<string, unknown>)[k];
  (old as { v: number }).v = 2;
  for (const t of teamList(old)) {
    for (const k of ['future', 'choice', 'said']) delete (t as unknown as Record<string, unknown>)[k];
    for (const p of Object.values(t.car) as unknown as Record<string, unknown>[]) { delete p.lean; delete p.trust; }
  }
  for (const e of old.race!.recipe.entries as unknown as Record<string, unknown>[]) delete e.trust;
  upgrade(old);
  advance(old, roundNow(old).endAt);
  assert.equal(old.now, 1);
  assert.ok(teamList(old).every((t) => Object.values(t.car).every((p) => Number.isFinite(p.trust) && Number.isFinite(p.level)) && Number.isFinite(t.money)));
});

/** Eleven people press every button there is, at random, through a whole season and into the next. */
describe('on bir insan, rastgele hamleler', () => {
  for (const seed of [3, 4]) {
    it(`lig ayakta kalır (${seed})`, () => {
      const l = createLeague({ id: `f${seed}`, seed, config: CONFIG, now: START, owner: null });
      const keys = Object.keys(l.teams);
      keys.forEach((k, i) => assert.ok(join(l, k, `u${i}`, `Oyuncu ${i}`, START)));
      let x = seed * 7919;
      const rand = (n: number) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor((x / 2147483648) * n); };
      const one = <T>(a: readonly T[]): T => a[rand(a.length)];
      let at = START;
      let done = 0;
      const names = new Set<string>();
      for (let step = 0; step < 6000 && !(l.season === 2 && l.now >= 2); step++) {
        at += 60_000 * (3 + rand(16));
        advance(l, at);
        const t = l.teams[one(keys)];
        t.seenAt = at;
        t.stay = true;
        const o = l.teams[one(keys)];
        const d = one(o.drivers);
        const cmds: Command[] = [
          { do: 'part', part: one(PARTS), approach: one(['safe', 'normal', 'bold'] as const), lean: one([-1, 0, 1] as const) }, { do: 'queue', part: one(PARTS), approach: 'safe' }, { do: 'future', approach: 'normal' }, { do: 'choose', pick: one([0, 1] as const) }, { do: 'crew' },
          { do: 'duel', target: o.key }, { do: 'duelAnswer', from: o.key, yes: rand(2) === 0 }, { do: 'bid', team: o.key, person: d.id, price: driverValue(d) * (0.7 + rand(10) / 10), ...(rand(2) ? { give: one(t.drivers).id } : {}) },
          ...(l.bids[0] ? [{ do: 'bidAnswer' as const, id: one(l.bids).id, yes: rand(3) > 0 }] : []), ...(l.vote ? [{ do: 'vote' as const, rule: one(l.vote.options) }] : []), { do: 'engine', car: one([0, 1] as const) }, { do: 'veil' }, { do: 'protest', target: o.key, part: one(PARTS) }, { do: 'part', part: one(PARTS), approach: 'grey' }, { do: 'say', line: 'pist', to: o.key }, { do: 'repair', car: one([0, 1] as const) },
          { do: 'train', driverId: one(t.drivers).id, skill: 'pace' }, { do: 'practice', session: one([0, 1, 2] as const), program: one(['setup', 'long', 'parts'] as const) }, ...(l.market[0] ? [{ do: 'buy' as const, listing: one(l.market).id }] : []), { do: 'list', person: one(t.drivers).id, price: driverValue(one(t.drivers)) },
          { do: 'fire', person: one(t.drivers).id }, { do: 'spy', target: o.key }, ...(t.offers[0] ? [{ do: 'sign' as const, offer: one(t.offers).id }] : []), { do: 'build', facility: one(['tunnel', 'factory', 'marketing'] as const) }, { do: 'seat', seat: one([0, 1] as const), driverId: one(t.drivers).id }, { do: 'pace', car: 0, pace: 'push' }, { do: 'call', car: 1, compound: 'hard' },
        ];
        const c = one(cmds);
        const r = act(l, t.key, c, at);
        if (r.ok) { done++; names.add(c.do); }
        if (step % 40 === 0 || r.ok && ['bidAnswer', 'buy', 'fire'].includes(c.do)) {
          const people = [...teamList(l).flatMap((q) => q.drivers), ...l.market.filter((m) => !m.seller).map((m) => m.person), ...l.pool].filter((p) => p.kind === 'driver').map((p) => p.id);
          assert.equal(new Set(people).size, people.length, 'bir sürücü iki yerde');
          assert.equal(people.length, 44, 'bir sürücü kayboldu');
          for (const q of teamList(l)) {
            assert.ok(q.drivers.length >= 2 && q.drivers.length <= 4, `${q.key} ${q.drivers.length} sürücü`);
            assert.ok(q.seats[0] !== q.seats[1] && q.seats.every((s) => q.drivers.some((p) => p.id === s)), `${q.key} koltuk`);
            assert.ok(Number.isFinite(q.money) && q.money > -12, `${q.key} kasa ${q.money}`);
            assert.ok(q.engines.every((e) => e >= 0 && e <= 100) && q.spares.every((e) => e >= 0 && e <= 2));
            assert.ok(q.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length <= 3);
            for (const p of Object.values(q.car)) assert.ok(p.level >= 1 && p.level <= 20 && p.trust >= 0 && p.trust <= 100 && Math.abs(p.lean) <= 1);
          }
        }
      }
      assert.equal(l.season, 2, `${l.season}. sezon ${l.now}`);
      assert.ok(done > 900, `${done} hamle`);
      assert.ok(names.size >= 21, [...names].join());
      assert.ok(JSON.stringify(l).length < 900_000, `${JSON.stringify(l).length} bayt`);
    });
  }
});
void addXp; void overall;

it('deneme yarışı: doğru anda çağıran podyumu görür, bekleyen geriye düşer', () => {
  const t = beginTrial(START);
  const car = t.cars[0];
  const pos = (orders: LiveOrder[]) => trialView(t, orders, START + TRIAL.laps * TRIAL.lapMs + 1).rows!.find((r) => r.car === car)!.pos;
  const call = (lap: number): LiveOrder[] => [{ lap, car, kind: 'pit', compound: 'inter', at: 1 }];
  const good = pos(call(t.from + TRIAL.rainIn - 1));
  assert.ok(good <= 3, `${good}`);
  assert.ok(pos([]) >= good + 4);
  const first = trialView(t, [], START + 1);
  assert.equal(first.lap, t.from);
  assert.ok(first.rows === null && first.frames.length >= 3);
});

describe('garajdaki soru', () => {
  it('her sorunun bir soranı var, her cevap ne yapacağını kısa işaretlerle söyler', () => {
    const [l, t] = two();
    for (const q of QUESTIONS) {
      t.choice = { key: q.key, round: 1, pick: null, at: START, ...(q.who ? { driverId: t.drivers[0].id } : {}) };
      const by = askerOf(t);
      assert.ok(by.name.includes(' ') && by.role && by.face, q.key);
      if (q.who && !q.by) assert.equal(by.name, t.drivers[0].name);
      for (const a of q.answers) {
        const signs = signsOf(a);
        assert.ok(signs.length >= 1 && signs.length <= 4 && signs.every((s) => s.text.split(' ').length <= 3), `${q.key} ${signs.map((s) => s.text).join()}`);
        assert.equal(signs.some((s) => s.text.startsWith('%')), !!a.risk);
      }
    }
    assert.ok(l);
  });
});
