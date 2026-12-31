/** The game as a phone sees it: real HTTP, real database. */
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { DAY, HOUR, LEAGUE_PRICE, advance, roundNow } from '@pitwall/shared';
import type { League } from '@pitwall/shared';
import { runMigrations } from '../src/db/migrate.ts';
import { closePool, query, withTransaction } from '../src/db/pool.ts';
import { buildRouter, buildServer } from '../src/index.ts';
import { sweep, withLeague } from '../src/league/store.ts';
import { moveJeton } from '../src/store/wallet.ts';

let server: Server;
let base = '';
let ssv: { transactionId: string; userId: string; customData: string | null; adUnit?: string } | null = null;
const receipts = new Map<string, number>([['ok-1', 550]]);

interface Me { token: string; id: string; name: string }
type Body = Record<string, any>;
const call = async (me: Me | null, method: string, path: string, body?: unknown): Promise<{ status: number; body: Body }> => {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(me ? { authorization: `Bearer ${me.token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: res.status, body: (await res.json()) as Body };
};
let made = 0;
const guest = async (): Promise<Me> => {
  const name = `Deneme${++made}`;
  const { status, body } = await call(null, 'POST', '/auth/guest', { secret: `${name}-${'x'.repeat(40)}`, nicknameBase: name });
  assert.equal(status, 201);
  return { token: body.token, id: body.user.id, name };
};
/** Rewrites the stored league as if the clock had moved. */
const jump = async (id: string, by: number) => {
  const { rows } = await query<{ state: League }>('select state from leagues where id = $1', [id]);
  const shift = (x: unknown, k = ''): unknown => (typeof x === 'number' && x > 1.6e12 && x < 3e12 && k !== 'seed' ? x - by : Array.isArray(x) ? x.map((y) => shift(y)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([a, b]) => [a, shift(b, a)])) : x);
  await query('update leagues set state = $2, due_at = now(), version = version + 1 where id = $1', [id, JSON.stringify(shift(rows[0].state))]);
};
const stateOf = async (id: string) => (await query<{ state: League }>('select state from leagues where id = $1', [id])).rows[0].state;

before(async () => {
  process.env.SESSION_SECRET ??= 'test-secret-that-is-long-enough-000';
  process.env.EMAIL_HASH_PEPPER ??= 'test-pepper';
  delete process.env.ADS_TRUST_CLIENT;
  process.env.ADMOB_REWARDED_AD_UNITS = 'ca-app-pub-1/4242';
  await runMigrations();
  server = buildServer(buildRouter({
    verifySsv: async () => (ssv ? { ok: true, rewardAmount: 1, adUnit: '4242', ...ssv } : { ok: false, reason: 'invalid_signature' }),
    verifyReceipt: async ({ receipt }) => (receipts.has(receipt) ? { ok: true, sku: 'x', transactionId: receipt, jeton: receipts.get(receipt)! } : { ok: false, reason: 'no' }),
  }));
  await new Promise<void>((r) => { server.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise((r) => { server.close(r); });
  await closePool();
});

describe('hesap ve cüzdan', () => {
  it('aynı telefon aynı misafiri bulur, yeni hesap jetonla başlar', async () => {
    const secret = 'telefon-sirri-'.padEnd(40, 'z');
    const a = await call(null, 'POST', '/auth/guest', { secret });
    const b = await call(null, 'POST', '/auth/guest', { secret });
    assert.equal(a.status, 201);
    assert.equal(b.status, 200);
    assert.equal(a.body.user.id, b.body.user.id);
    assert.equal(a.body.user.jeton, 60);
    assert.equal((await call(null, 'POST', '/auth/guest', { secret: 'kisa' })).status, 401);
    assert.equal((await call(null, 'GET', '/home')).status, 401);
  });
  it('bakiye eksiye düşmez, aynı fiş bir kez ödenir', async () => {
    const me = await guest();
    assert.equal((await call(me, 'POST', '/wallet/slot', {})).status, 409);
    const one = await call(me, 'POST', '/wallet/purchase', { platform: 'apple', receipt: 'ok-1' });
    const two = await call(me, 'POST', '/wallet/purchase', { platform: 'apple', receipt: 'ok-1' });
    assert.equal(one.body.jeton, 610);
    assert.equal(two.body.jeton, 610);
    assert.equal((await call(me, 'POST', '/wallet/purchase', { platform: 'apple', receipt: 'sahte' })).status, 400);
    const spends = await Promise.all(Array.from({ length: 5 }, (_, i) => withTransaction((c) => moveJeton(c, me.id, -200, 'test', `${me.id}:${i}`))));
    assert.equal(spends.filter((x) => x.ok).length, 3, 'aynı anda beş harcamadan yalnız bakiyenin yettiği üçü geçer');
    const sum = await query<{ s: number }>('select sum(amount)::int as s from wallet_ledger where user_id = $1', [me.id]);
    assert.equal((await call(me, 'GET', '/home')).body.profile.jeton, sum.rows[0].s);
  });
});

describe('lig', () => {
  it('iki kişi aynı ligde buluşur, aynı takımı ister ise ikinci lig açılır', async () => {
    const [a, b, c] = [await guest(), await guest(), await guest()];
    const one = await call(a, 'POST', '/league/quick', { team: 'erguvan', utcOffset: 180 });
    assert.equal(one.status, 200);
    assert.equal(one.body.opened, true);
    const two = await call(b, 'POST', '/league/quick', { team: 'kitsune', utcOffset: 180 });
    assert.equal(two.body.id, one.body.id);
    const three = await call(c, 'POST', '/league/quick', { team: 'erguvan', utcOffset: 180 });
    assert.notEqual(three.body.id, one.body.id);
    const far = await call(c, 'POST', '/league/quick', { team: 'albion', utcOffset: -480 });
    assert.equal(far.body.opened, true, 'başka saatte yaşayan başka ligde oynar');
    assert.equal((await call(c, 'POST', '/league/quick', { team: 'albion', utcOffset: 180 })).body.error, 'no_slot');
    const home = await call(a, 'GET', '/home');
    assert.equal(home.body.leagues.length, 1);
    assert.equal(home.body.leagues[0].team, 'erguvan');
    assert.equal(home.body.leagues[0].humans, 2);
  });
  it('hamle kalıcı, başkasının takımına dokunulamaz, sırlar dışarı çıkmaz', async () => {
    const [a, b] = [await guest(), await guest()];
    const { body: { id } } = await call(a, 'POST', '/league/quick', { team: 'prairie', utcOffset: 180 });
    const res = await call(a, 'POST', '/league/act', { id, cmd: { do: 'part', part: 'floor', approach: 'normal' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.view.me.jobs.length, 1);
    const again = await call(a, 'POST', '/league/act', { id, cmd: { do: 'part', part: 'floor', approach: 'normal' } });
    assert.equal(again.status, 409);
    assert.equal(again.body.error, 'busy');
    assert.ok(again.body.text.length > 5);
    assert.equal((await call(b, 'POST', '/league/act', { id, cmd: { do: 'crew' } })).status, 404);
    assert.equal((await call(a, 'POST', '/league/act', { id, cmd: { do: 'yok' } })).status, 409);
    const text = JSON.stringify((await call(a, 'GET', `/league?id=${id}`)).body);
    for (const s of ['"ideal"', '"wetness"', '"seed"']) assert.ok(!text.includes(s), s);
  });
  it('jetonla hızlandırma: bedel alınır, iş biter, aynı istek ikinci kez ödetmez', async () => {
    const me = await guest();
    const { body: { id } } = await call(me, 'POST', '/league/quick', { team: 'jaguare', utcOffset: 180 });
    const { body: { view } } = await call(me, 'POST', '/league/act', { id, cmd: { do: 'crew' } });
    const job = view.me.jobs[0].id;
    assert.equal((await call(me, 'POST', '/league/skip', { id, job, price: 1 })).body.error, 'price');
    const ok = await call(me, 'POST', '/league/skip', { id, job, price: 15 });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.jeton, 45);
    assert.equal(ok.body.view.me.jobs.length, 0);
    assert.equal((await call(me, 'POST', '/league/skip', { id, job, price: 15 })).status, 409);
    assert.equal((await call(me, 'GET', '/home')).body.profile.jeton, 45);
  });
  it('özel lig: jetonla ya da beş reklamla açılır, kodla girilir', async () => {
    const [a, b] = [await guest(), await guest()];
    const make = { name: 'Ofis Ligi', raceHour: 20, utcOffset: 180, length: 'sprint', fair: true, team: 'vespera' };
    assert.equal((await call(a, 'POST', '/league/create', { ...make, pay: 'jeton' })).body.error, 'poor');
    await withTransaction((c) => moveJeton(c, a.id, 200, 'test', `${a.id}:gift`));
    const made1 = await call(a, 'POST', '/league/create', { ...make, pay: 'jeton' });
    assert.equal(made1.status, 201);
    assert.equal((await call(a, 'GET', '/home')).body.profile.jeton, 60 + 200 - LEAGUE_PRICE);
    const peek = await call(b, 'GET', `/league/peek?code=${made1.body.code}`);
    assert.equal(peek.body.teams.filter((t: Body) => t.free).length, 10);
    assert.equal((await call(b, 'POST', '/league/join', { code: made1.body.code, team: 'vespera' })).body.error, 'taken');
    assert.equal((await call(b, 'POST', '/league/join', { code: made1.body.code.toLowerCase(), team: 'albion' })).status, 200);
    assert.equal((await call(b, 'POST', '/league/join', { code: 'YOKYOK', team: 'albion' })).status, 404);
    // b opens one with ads
    for (let i = 0; i < 5; i++) {
      assert.equal((await call(b, 'POST', '/league/create', { ...make, team: 'nordlys', pay: 'ads' })).body.error, 'poor');
      const ad = await call(b, 'POST', '/ads/start', { placement: 'league' });
      assert.equal((await call(b, 'POST', '/ads/claim', { id: ad.body.id })).body.done, false, 'telefonun sözü yetmez');
      ssv = { transactionId: `league-${i}`, userId: b.id, customData: ad.body.id };
      assert.equal((await call(null, 'GET', '/ads/ssv?x=1')).status, 200);
      assert.equal((await call(null, 'GET', '/ads/ssv?x=1')).status, 200);
      assert.equal((await call(b, 'POST', '/ads/claim', { id: ad.body.id })).body.done, true);
    }
    ssv = null;
    assert.equal((await call(b, 'GET', '/league/ticket')).body.ads, 5);
    assert.equal((await call(b, 'POST', '/league/create', { ...make, team: 'nordlys', pay: 'ads' })).status, 201);
    assert.equal((await call(b, 'GET', '/league/ticket')).body.ads, 0);
    assert.equal((await call(null, 'GET', '/ads/ssv?x=1')).status, 400);
  });
  it('reklam: yalnız kendi birimimiz öder, yan yana açılan reklamlar sınırı aşamaz', async () => {
    const me = await guest();
    const jeton = async () => (await call(me, 'GET', '/home')).body.profile.jeton as number;
    const before = await jeton();
    // The phone brings the number of an ad it loaded earlier; the same number does not open twice.
    const own = '11111111-2222-4333-8444-' + String(Date.now()).slice(-12).padStart(12, '0');
    assert.equal((await call(me, 'POST', '/ads/start', { placement: 'jeton', id: own })).body.id, own);
    assert.equal((await call(me, 'POST', '/ads/start', { placement: 'jeton', id: own })).status, 409);
    assert.equal((await call(me, 'POST', '/ads/start', { placement: 'jeton', id: 'x' })).status, 400);
    // A well signed callback of somebody else's AdMob account.
    ssv = { transactionId: `yabanci-${me.id}`, userId: me.id, customData: own, adUnit: '9999' };
    assert.equal((await call(null, 'GET', '/ads/ssv')).status, 200);
    assert.equal(await jeton(), before);
    // The console's test of the address carries neither player nor view.
    ssv = { transactionId: `konsol-${me.id}`, userId: '', customData: null };
    assert.equal((await call(null, 'GET', '/ads/ssv')).status, 200);
    // Five views opened before the first is watched: only the day's three are paid.
    const ids = [own];
    for (let i = 0; i < 4; i++) ids.push((await call(me, 'POST', '/ads/start', { placement: 'jeton' })).body.id);
    for (const [i, id] of ids.entries()) {
      ssv = { transactionId: `yan-${me.id}-${i}`, userId: me.id, customData: id };
      assert.equal((await call(null, 'GET', '/ads/ssv')).status, 200);
    }
    ssv = null;
    assert.equal(await jeton(), before + 6);
    assert.equal((await call(me, 'POST', '/ads/report')).body.ok, true);
    assert.equal((await call(await guest(), 'POST', '/ads/report')).body.ok, false);
    assert.equal((await call(me, 'POST', '/ads/fail', { placement: 'jeton', fault: 'load no-fill' })).status, 200);
    // Without our units on the list nothing is offered and nothing is taken.
    const list = process.env.ADMOB_REWARDED_AD_UNITS;
    delete process.env.ADMOB_REWARDED_AD_UNITS;
    assert.equal((await call(me, 'GET', '/home')).body.ads.left, 0);
    assert.equal((await call(me, 'POST', '/ads/start', { placement: 'league' })).body.error, 'ads_off');
    assert.equal((await call(null, 'GET', '/ads/ssv')).status, 503);
    process.env.ADMOB_REWARDED_AD_UNITS = list;
  });
  it('jeton reklamı günde üç kez öder', async () => {
    const me = await guest();
    for (let i = 0; i < 3; i++) {
      const ad = await call(me, 'POST', '/ads/start', { placement: 'jeton' });
      ssv = { transactionId: `jeton-${me.id}-${i}`, userId: me.id, customData: ad.body.id };
      await call(null, 'GET', '/ads/ssv');
      await call(null, 'GET', '/ads/ssv');
    }
    ssv = null;
    assert.equal((await call(me, 'POST', '/ads/start', { placement: 'jeton' })).status, 409);
    const home = await call(me, 'GET', '/home');
    assert.equal(home.body.profile.jeton, 66);
    assert.equal(home.body.ads.jetonLeft, 0);
  });
  it('bırakılan takım bota geçer, yuva açılır', async () => {
    const me = await guest();
    const { body: { id } } = await call(me, 'POST', '/league/quick', { team: 'solaris', utcOffset: 180 });
    assert.equal((await call(me, 'POST', '/league/leave', { id })).status, 200);
    assert.equal((await call(me, 'GET', '/home')).body.leagues.length, 0);
    assert.equal((await stateOf(id)).teams.solaris.userId, null);
    assert.equal((await call(me, 'POST', '/league/leave', { id })).status, 404);
  });
});

describe('zaman', () => {
  it('süpürücü yarışı koşturur, canlı yayın ilerler, ödül hesaba yazılır', async () => {
    const me = await guest();
    const { body: { id } } = await call(me, 'POST', '/league/create', { name: 'Zaman Ligi', raceHour: 21, utcOffset: 180, length: 'sprint', fair: false, team: 'montclair', pay: 'jeton' }).then(async (r) => {
      assert.equal(r.body.error, 'poor');
      await withTransaction((c) => moveJeton(c, me.id, 200, 'test', `${me.id}:gift`));
      return call(me, 'POST', '/league/create', { name: 'Zaman Ligi', raceHour: 21, utcOffset: 180, length: 'sprint', fair: false, team: 'montclair', pay: 'jeton' });
    });
    await call(me, 'POST', '/league/act', { id, cmd: { do: 'read' } });
    const r = roundNow(await stateOf(id));
    // Straight to one minute after the lights went out.
    await jump(id, r.raceAt + 80_000 - Date.now());
    assert.ok((await sweep(Date.now())) >= 1);
    const live = await call(me, 'GET', `/league/live?id=${id}&from=0`);
    assert.equal(live.body.step, 2);
    assert.ok(live.body.live.frames.length > 5);
    assert.equal(live.body.live.rows, null);
    const lap = live.body.live.lap;
    assert.equal((await call(me, 'GET', `/league/live?id=${id}&from=${lap}`)).body.live.frames.length <= 1, true);
    assert.equal((await call(me, 'POST', '/league/act', { id, cmd: { do: 'call', car: 1, compound: 'hard' } })).status, 200);
    const early = await call(me, 'GET', '/home');
    await jump(id, 6 * 60_000);
    await sweep(Date.now());
    const home = await call(me, 'GET', '/home');
    assert.equal(home.body.leagues[0].round, 2);
    assert.ok(home.body.profile.xp > early.body.profile.xp);
    const career = await call(me, 'GET', '/career');
    assert.equal(career.body.career.races, 1);
    // The same league swept again pays nothing twice.
    await sweep(Date.now());
    assert.equal((await call(me, 'GET', '/career')).body.career.races, 1);
    // To the end of the season.
    for (let i = 0; i < 9; i++) {
      await call(me, 'POST', '/league/act', { id, cmd: { do: 'read' } });
      await jump(id, DAY);
      await withLeague(id, Date.now(), () => undefined);
    }
    const done = await stateOf(id);
    assert.equal(done.phase, 'break');
    const end = await call(me, 'GET', '/career');
    assert.equal(end.body.career.seasons, 1);
    assert.equal(end.body.career.cabinet.length, 1);
    assert.ok(end.body.career.cabinet[0].jeton > 0);
    assert.ok(end.body.ledger.some((x: Body) => x.reason === 'season'));
    assert.equal((await call(me, 'POST', '/league/act', { id, cmd: { do: 'stay', stay: true } })).status, 200);
    await jump(id, done.nextSeasonAt! - Date.now() + HOUR);
    await sweep(Date.now());
    const next = await call(me, 'GET', `/league?id=${id}`);
    assert.equal(next.body.view.season, 2);
    assert.equal(next.body.view.phase, 'racing');
  });
  it('bozuk bir lig ötekileri durdurmaz', async () => {
    const me = await guest();
    const { body: { id } } = await call(me, 'POST', '/league/quick', { team: 'rheinwerk', utcOffset: 180 });
    await query(`update leagues set state = jsonb_set(state, '{teams}', '{}'), due_at = now() - interval '1 day' where id = $1`, [id]);
    const real = console.error;
    console.error = () => undefined;
    try {
      await sweep(Date.now());
    } finally {
      console.error = real;
    }
    const { rows } = await query<{ ok: boolean }>('select due_at > now() as ok from leagues where id = $1', [id]);
    assert.equal(rows[0].ok, true);
    await query('delete from leagues where id = $1', [id]);
    void advance;
  });
});
