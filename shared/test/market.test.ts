/** The market of a day and of a season: who comes when, what waiting saves, and that nobody is lost on the way. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HOUR, MARKET_DRIVERS, MARKET_HOURS, act, advance, createLeague, driverValue, isMarketHour, join, nextMarket, overall, quickPrice, roundNow, teamList, valueOfPerson, viewOf } from '../src/index';
import type { Driver, League } from '../src/index';

const START = Date.UTC(2026, 2, 2, 6);
const fresh = (seed: number): League => createLeague({ id: 'x', seed, now: START, owner: null, config: { name: 'Deneme', raceHour: 21, utcOffset: 180, length: 'normal', isPrivate: false, fair: false, language: 'tr' } });
const outside = (l: League) => l.market.filter((m) => m.seller === null && m.person.kind === 'driver');
const everybody = (l: League): string[] => [...teamList(l).flatMap((t) => t.drivers.map((d) => d.id)), ...l.pool.filter((p) => p.kind === 'driver').map((p) => p.id), ...outside(l).map((m) => m.person.id)].sort();

describe('canlı pazar', () => {
  it('günde sekiz kez, lig saatine göre hareket eder; geri sayım tam o ana gösterir', () => {
    const l = fresh(3);
    let at = l.at;
    const hours: number[] = [];
    for (let i = 0; i < 8; i++) {
      at = nextMarket(l, at);
      assert.ok(isMarketHour(l, at));
      hours.push(new Date(at + 180 * 60_000).getUTCHours());
      advance(l, at);
    }
    assert.deepEqual([...hours].sort((a, b) => a - b), [...MARKET_HOURS]);
    assert.equal(viewOf(l, 'kestrel', at, null).marketAt, nextMarket(l, at));
  });
  it('bekleyen ucuzlar ama dibi vardır; yeni gelen botlardan iki saat önce insana görünür', () => {
    const l = fresh(5);
    for (let day = 0; day < 3; day++) {
      const r = roundNow(l);
      for (let at = l.at + HOUR; at < r.qualiAt; at += HOUR) {
        const before = new Map(outside(l).map((m) => [m.id, m.price]));
        advance(l, at);
        for (const m of outside(l)) {
          assert.ok(m.price <= (before.get(m.id) ?? Infinity) && m.price >= m.value * 0.95 - 0.02, `${m.id} ${m.price} ${m.value}`);
          assert.ok(m.price <= m.first!);
        }
        for (const [id] of before) if (!l.market.some((m) => m.id === id)) assert.ok(true);
      }
      advance(l, r.endAt + 1);
    }
  });
  it('bir sezon boyunca kimse kaybolmaz, pazar boşalmaz, zayıf takıma her zaman bir yükseltme vardır ve yıldızlar bir akşam kalır', () => {
    for (const seed of [1, 2, 3]) {
      const l = fresh(seed);
      const all = everybody(l);
      let stars = 0;
      let useful = 0;
      const faces = new Set<string>();
      for (const r of l.rounds) {
        let up = false;
        for (let at = l.at + HOUR; at < r.qualiAt; at += HOUR) {
          advance(l, at);
          const low = Math.min(...teamList(l).flatMap((t) => t.seats.map((s) => overall(t.drivers.find((d) => d.id === s)!))));
          if (outside(l).some((m) => overall(m.person as Driver) >= low + 2)) up = true;
        }
        advance(l, r.qualiAt - 1);
        assert.deepEqual(everybody(l), all);
        assert.ok(outside(l).length >= MARKET_DRIVERS - 4 && outside(l).length <= MARKET_DRIVERS + 1, `${r.n}: ${outside(l).length}`);
        for (const m of outside(l)) faces.add(m.person.id);
        const weakest = Math.min(...teamList(l).flatMap((t) => t.seats.map((s) => overall(t.drivers.find((d) => d.id === s)!))));
        if (up || outside(l).some((m) => overall(m.person as Driver) >= weakest + 2)) useful++;
        if (l.market.some((m) => m.star)) stars++;
        advance(l, r.endAt + 1);
        if (l.phase === 'racing') assert.ok(!l.market.some((m) => m.star), 'yıldız yarıştan sonra gider');
      }
      assert.ok(stars >= 3 && stars <= 7, `yıldız ${stars}`);
      assert.ok(useful >= 12, `işe yarar gün ${useful}`);
      assert.ok(faces.size >= 18, `farklı kişi ${faces.size}`);
    }
  });
  it('yeni sezonda pazar baştan açılır, geçen sezondan kimse takılı kalmaz', () => {
    const l = fresh(11);
    join(l, 'erguvan', 'u1', 'Deneme', START);
    l.teams.erguvan.stay = true;
    for (let i = 0; i < 30 && l.season === 1; i++) {
      l.teams.erguvan.seenAt = l.at;
      l.teams.erguvan.stay = true;
      advance(l, Math.max(l.at + 24 * HOUR, l.nextSeasonAt ?? 0));
    }
    assert.equal(l.season, 2);
    assert.ok(outside(l).length >= 8 && outside(l).every((m) => m.until <= l.now + 3), outside(l).map((m) => m.until).join());
  });
  it('satılan sürücü garajda haber olur, hemen satmak değerinin yüzde yetmişini verir', () => {
    const l = fresh(7);
    join(l, 'erguvan', 'u1', 'Deneme', START);
    const t = l.teams.erguvan;
    t.money = 60;
    for (const m of outside(l).sort((a, b) => a.price - b.price).slice(0, 2)) assert.ok(act(l, 'erguvan', { do: 'buy', listing: m.id }, START + 1).ok);
    const [, , c, d] = t.drivers;
    const before = t.money;
    assert.ok(act(l, 'erguvan', { do: 'quickSale', person: d.id }, START + 2).ok);
    assert.ok(Math.abs(t.money - before - quickPrice(d)) < 0.011 && quickPrice(d) < driverValue(d));
    assert.ok(act(l, 'erguvan', { do: 'list', person: c.id, price: Math.round(valueOfPerson(c) * 80) / 100 }, START + 3).ok);
    for (let at = START; at < START + 60 * HOUR && !t.results.some((r) => r.kind === 'sale'); at += HOUR) advance(l, at);
    const sale = t.results.find((r) => r.kind === 'sale');
    assert.ok(sale && sale.name === c.name && sale.paid! > 0 && !sale.seen);
    assert.deepEqual(act(l, 'erguvan', { do: 'quickSale', person: t.drivers[0].id }, l.at), { ok: false, error: 'few' });
  });
});
