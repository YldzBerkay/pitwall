/** One private league with eleven real accounts, over HTTP: joining at once, trading, duels, votes, one race seen by all, and a second season. */
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { HOUR, TEAM_KEYS, driverValue, overall, roundNow } from '@pitwall/shared';
import type { League, LeagueView, LiveView } from '@pitwall/shared';
import { useIsolatedDatabase } from './helpers/isolatedDatabase.ts';

let server: Server;
let base = '';
let closePool: () => Promise<void>;
let query: typeof import('../src/db/pool.ts').query;
let tx: typeof import('../src/db/pool.ts').withTransaction;
let moveJeton: typeof import('../src/store/wallet.ts').moveJeton;

interface Me { token: string; id: string; name: string; team: string }
type Body = Record<string, any>;
const call = async (me: Pick<Me, 'token'> | null, method: string, path: string, body?: unknown): Promise<{ status: number; body: Body }> => {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(me ? { authorization: `Bearer ${me.token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: res.status, body: (await res.json()) as Body };
};
const NAMES = ['Ayşe', 'Bora', 'Cem', 'Deniz', 'Elif', 'Fırat', 'Gizem', 'Hakan', 'Irmak', 'Jale', 'Kaan', 'Lale'];
const guest = async (i: number): Promise<Me> => {
  const { status, body } = await call(null, 'POST', '/auth/guest', { secret: `oyuncu-${i}-${'q'.repeat(40)}`, nicknameBase: NAMES[i] });
  assert.equal(status, 201);
  return { token: body.token, id: body.user.id, name: NAMES[i], team: TEAM_KEYS[i] };
};
let id = '';
let code = '';
const all: Me[] = [];
const view = async (me: Me): Promise<LeagueView> => (await call(me, 'GET', `/league?id=${id}`)).body.view;
const act = (me: Me, cmd: object) => call(me, 'POST', '/league/act', { id, cmd });
/** Moves the league's clock by shifting every time in it. */
const jumpTo = async (pick: (l: League) => number) => {
  const { rows } = await query<{ state: League }>('select state from leagues where id = $1', [id]);
  const by = pick(rows[0].state) - Date.now();
  if (by <= 0) return;
  const shift = (x: unknown, k = ''): unknown => (typeof x === 'number' && x > 1.6e12 && x < 3e12 && k !== 'seed' && k !== 'seenAt' ? x - by : Array.isArray(x) ? x.map((y) => shift(y)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([a, b]) => [a, shift(b, a)])) : x);
  await query('update leagues set state = $2, due_at = now(), version = version + 1 where id = $1', [id, JSON.stringify(shift(rows[0].state))]);
};

before(async () => {
  await useIsolatedDatabase('pitwall_test_multi');
  process.env.SESSION_SECRET ??= 'test-secret-that-is-long-enough-000';
  process.env.EMAIL_HASH_PEPPER ??= 'test-pepper';
  const pool = await import('../src/db/pool.ts');
  ({ closePool, query, withTransaction: tx } = pool);
  await (await import('../src/db/migrate.ts')).runMigrations();
  ({ moveJeton } = await import('../src/store/wallet.ts'));
  await query('delete from leagues');
  await query('delete from users');
  const app = await import('../src/index.ts');
  server = app.buildServer(app.buildRouter());
  await new Promise<void>((r) => { server.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise((r) => { server.close(r); });
  await closePool();
});

describe('on bir kişilik lig', { concurrency: false }, () => {
  it('kurucu açar, on kişi aynı anda kodla girer; aynı koltuğu isteyen iki kişiden biri alır', async () => {
    for (let i = 0; i < 12; i++) all.push(await guest(i));
    const [boss] = all;
    await tx((c) => moveJeton(c, boss.id, 200, 'test', `${boss.id}:para`));
    const made = await call(boss, 'POST', '/league/create', { name: 'Ofis Ligi', raceHour: 21, utcOffset: 180, length: 'sprint', fair: true, pay: 'jeton', team: boss.team });
    assert.equal(made.status, 201);
    ({ id, code } = made.body as { id: string; code: string });
    // Two people reach for the same chair in the same moment.
    const late = all[11];
    const [a, b] = await Promise.all([call(all[1], 'POST', '/league/join', { code, team: all[1].team }), call(late, 'POST', '/league/join', { code, team: all[1].team })]);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]);
    if (b.status === 200) [all[1], all[11]] = [{ ...late, team: all[1].team }, all[1]];
    const rest = await Promise.all(all.slice(2, 11).map((m) => call(m, 'POST', '/league/join', { code, team: m.team })));
    assert.ok(rest.every((r) => r.status === 200), JSON.stringify(rest.map((r) => r.body)));
    const v = await view(boss);
    assert.equal(v.teams.filter((t) => t.human).length, 11);
    assert.equal((await call(all[11], 'POST', '/league/join', { code, team: 'kestrel' })).status, 409);
    assert.ok((await call(null, 'GET', '/crowd')).body.managers >= 11);
  });

  it('herkes aynı anda basar: hiçbir hamle kaybolmaz, kasa tutar', async () => {
    const players = all.slice(0, 11);
    const before = await Promise.all(players.map(view));
    const res = await Promise.all(players.flatMap((m) => [act(m, { do: 'part', part: 'floor', approach: 'normal', lean: -1 }), act(m, { do: 'part', part: 'rearWing', approach: 'safe', lean: 1 }), act(m, { do: 'crew' }), act(m, { do: 'choose', pick: 0 })]));
    assert.ok(res.every((r) => r.status === 200), JSON.stringify(res.filter((r) => r.status !== 200).map((r) => r.body)));
    const after = await Promise.all(players.map(view));
    after.forEach((v, i) => {
      assert.equal(v.me.jobs.filter((j) => j.kind === 'part').length >= 2, true);
      const spent = v.me.finance.slice(0, v.me.finance.length - before[i].me.finance.length).reduce((s, f) => s + f.amount, 0);
      assert.ok(Math.abs(v.me.money - before[i].me.money - spent) < 0.03, `${v.me.key} ${before[i].me.money} + ${spent} = ${v.me.money}`);
    });
    // The same command twice in the same moment counts once.
    const twice = await Promise.all([act(players[3], { do: 'repair', car: 0 }), act(players[3], { do: 'choose', pick: 1 }), act(players[3], { do: 'crew' })]);
    assert.ok(twice.every((r) => r.status === 409));
  });

  it('kimse başkasının sırrını görmez', async () => {
    const text = JSON.stringify(await view(all[4]));
    for (const word of ['"ideal"', '"wetness"', '"seed"', '"userId":"' + all[5].id]) assert.ok(!text.includes(word), word);
    const v = await view(all[4]);
    const other = v.teams.find((t) => t.key === all[5].team)! as unknown as Record<string, unknown>;
    for (const k of ['money', 'plan', 'jobs', 'knowledge', 'future', 'choice', 'offers']) assert.ok(!(k in other), k);
  });

  it('düello, telsiz, takas iki telefonda da görünür', async () => {
    const [a, b, c] = [all[2], all[3], all[6]];
    assert.equal((await act(a, { do: 'duel', target: b.team })).status, 200);
    assert.ok((await view(b)).duels.some((d) => d.state === 'asked' && d.a === a.team));
    assert.ok(!(await view(c)).duels.some((d) => d.a === a.team), 'sorulmamış birine görünmez');
    assert.equal((await act(b, { do: 'duelAnswer', from: a.team, yes: true })).status, 200);
    assert.ok((await view(c)).duels.some((d) => d.state === 'on' && d.a === a.team));
    assert.equal((await act(a, { do: 'say', line: 'ayna', to: b.team })).status, 200);
    assert.equal((await view(b)).wire[0].from, a.team);

    const [va, vb] = [await view(a), await view(b)];
    // The pair that is closest in value: between two people the price has to stay near it.
    const [give, want] = va.me.drivers.flatMap((g) => vb.me.drivers.map((w) => [g, w] as const)).filter(([g, w]) => driverValue(g) <= driverValue(w) * 1.1).sort((p, q) => Math.abs(driverValue(p[0]) - driverValue(p[1])) - Math.abs(driverValue(q[0]) - driverValue(q[1])))[0];
    const price = Math.max(0, Math.round((driverValue(want) - driverValue(give)) * 100) / 100);
    const offer = await act(a, { do: 'bid', team: b.team, person: want.id, price, give: give.id });
    assert.equal(offer.status, 200, JSON.stringify(offer.body));
    assert.equal((await view(c)).bids.length, 0, 'teklif yalnız iki tarafındır');
    const bid = (await view(b)).bids[0];
    // Both accept buttons at once: one deal, not two.
    const done = await Promise.all([act(b, { do: 'bidAnswer', id: bid.id, yes: true }), act(b, { do: 'bidAnswer', id: bid.id, yes: true })]);
    assert.deepEqual(done.map((r) => r.status).sort(), [200, 409]);
    const [na, nb] = [await view(a), await view(b)];
    assert.ok(na.me.drivers.some((d) => d.id === want.id) && nb.me.drivers.some((d) => d.id === give.id));
    assert.ok(overall(want) > 0);
  });

  it('herkes aynı yarışı izler, emir yalnız kendi arabasına gider, kimin izlediği görünür', async () => {
    const players = all.slice(0, 11);
    await jumpTo((l) => roundNow(l).raceAt + 60_000);
    const live = await Promise.all(players.map((m) => call(m, 'GET', `/league/live?id=${id}&from=0`)));
    const first = live[0].body.live as LiveView;
    assert.ok(first.lap > 2);
    const n = Math.min(...live.map((r) => (r.body.live as LiveView).frames.length));
    for (const r of live) assert.deepEqual((r.body.live as LiveView).frames.slice(0, n), first.frames.slice(0, n));
    const order = await act(players[5], { do: 'pace', car: 0, pace: 'push' });
    assert.equal(order.status, 200);
    const mine = (await call(players[5], 'GET', `/league/live?id=${id}&from=0`)).body;
    const theirs = (await call(players[6], 'GET', `/league/live?id=${id}&from=0`)).body;
    assert.equal(mine.live.orders.length, 1);
    assert.equal(theirs.live.orders.length, 0);
    assert.equal(mine.watching.length, 11);
    assert.ok(mine.live.duels.length >= 5);
    // Asking later never changes what has been driven.
    assert.deepEqual(theirs.live.frames.slice(0, n), first.frames.slice(0, n));
  });

  it('sezon biter, herkes kalır, ikinci sezon aynı ligde başlar', async () => {
    const players = all.slice(0, 11);
    for (let guard = 0; guard < 14; guard++) {
      const v = await view(players[0]);
      if (v.phase !== 'racing') break;
      await jumpTo((l) => roundNow(l).endAt + 1000);
      await Promise.all(players.map(async (m) => {
        const x = await view(m);
        if (x.phase === 'racing') {
          assert.equal((await act(m, { do: 'read' })).status, 200);
          if (x.vote) assert.equal((await act(m, { do: 'vote', rule: x.vote.options[0] })).status, 200);
        }
      }));
    }
    const end = await view(players[0]);
    assert.equal(end.phase, 'break');
    assert.equal(end.results.length, 10);
    assert.equal(end.past[0].constructors.length, 11);
    assert.ok(end.duelLog.length >= 20 && Object.values(end.h2h).reduce((s, [a, b]) => s + a + b, 0) >= 50);
    assert.ok(end.news.some((n) => n.kind === 'vote'));
    const paid = await query<{ n: number }>(`select count(*)::int as n from wallet_ledger where reason = 'season'`);
    assert.equal(paid.rows[0].n, 11);
    await Promise.all(players.map((m) => act(m, { do: 'stay', stay: true })));
    await jumpTo((l) => l.nextSeasonAt! + HOUR);
    const next = await Promise.all(players.map(view));
    assert.ok(next.every((v) => v.season === 2 && v.phase === 'racing' && v.me.points === 0 && v.teams.filter((t) => t.human).length === 11));
  });

  it('silinen hesap ligden, eski tablolardan ve bültenden çıkar', async () => {
    const [boss, gone] = [all[0], all[8]];
    assert.equal((await call(gone, 'POST', '/me/delete', {})).status, 400);
    assert.equal((await call(gone, 'POST', '/me/delete', { confirm: 'SİL' })).status, 200);
    assert.equal((await call(gone, 'GET', '/home')).status, 401);
    const { rows } = await query<{ s: string }>('select state::text as s from leagues where id = $1', [id]);
    assert.ok(!rows[0].s.includes(gone.id), 'kimlik');
    assert.ok(!rows[0].s.includes(gone.name), 'ad');
    assert.equal((await query('select 1 from wallet_ledger where user_id = $1', [gone.id])).rowCount, 0);
    const v = await view(boss);
    assert.equal(v.teams.filter((t) => t.human).length, 10);
    assert.ok(!v.teams.find((t) => t.key === gone.team)!.human);
  });
});
