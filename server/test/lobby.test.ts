/** The lobby over HTTP: who may see which league, and that an offered seat can really be taken. */
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, it } from 'node:test';
import { TEAM_KEYS, offersOf } from '@pitwall/shared';
import type { OpenLeague } from '@pitwall/shared';
import { useIsolatedDatabase } from './helpers/isolatedDatabase.ts';

let server: Server;
let base = '';
let closePool: () => Promise<void>;
type Body = Record<string, any>;
const call = async (token: string | null, method: string, path: string, body?: unknown): Promise<{ status: number; body: Body }> => {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: res.status, body: (await res.json()) as Body };
};
let guests = 0;
const guest = async (name: string): Promise<string> => {
  const { status, body } = await call(null, 'POST', '/auth/guest', { secret: `lobi-${++guests}-${'q'.repeat(40)}`, nicknameBase: name });
  assert.equal(status, 201);
  return body.token;
};
const open = async (offset = 180): Promise<OpenLeague[]> => (await call(null, 'GET', `/league/open?utcOffset=${offset}`)).body.leagues;

before(async () => {
  await useIsolatedDatabase('pitwall_test_lobby');
  process.env.SESSION_SECRET ??= 'test-secret-that-is-long-enough-000';
  process.env.EMAIL_HASH_PEPPER ??= 'test-pepper';
  ({ closePool } = await import('../src/db/pool.ts'));
  await (await import('../src/db/migrate.ts')).runMigrations();
  // This file's own database outlives the run: start from an empty one every time.
  const { query } = await import('../src/db/pool.ts');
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

it('lobi: girişsiz görünür, ad sızdırmaz, teklif edilen koltuğa oturulur', async () => {
  assert.deepEqual(await open(), []);
  assert.deepEqual(offersOf(await open(), 1).map((o) => o.league), [null, null, null]);
  const ayse = await guest('Ayşegül');
  assert.equal((await call(ayse, 'POST', '/league/quick', { team: 'albion', utcOffset: 180 })).status, 200);
  const [l] = await open();
  assert.equal(l.humans, 1);
  assert.equal(l.near, true);
  assert.equal(l.free.length, TEAM_KEYS.length - 1);
  assert.ok(!l.free.includes('albion') && l.raceAt > Date.now() && l.track.length > 0);
  assert.ok(!JSON.stringify(await open()).includes('Ayşegül'));
  // The same evening is another evening on the other side of the world.
  assert.equal((await open(-480))[0].near, false);

  const offer = offersOf(await open(), 7)[2];
  const bora = await guest('Bora');
  assert.equal((await call(bora, 'POST', '/league/join', { code: offer.league!.code, team: offer.team })).status, 200);
  const [after] = await open();
  assert.equal(after.humans, 2);
  assert.ok(!after.free.includes(offer.team));
  const cem = await guest('Cem');
  assert.equal((await call(cem, 'POST', '/league/join', { code: offer.league!.code, team: offer.team })).body.error, 'taken');
});

it('lobi: özel lig listede yok, bozuk saat dilimi reddedilir', async () => {
  const { query } = await import('../src/db/pool.ts');
  await query('update leagues set is_private = true');
  assert.deepEqual(await open(), []);
  assert.equal((await call(null, 'GET', '/league/open?utcOffset=abc')).status, 400);
  assert.equal((await call(null, 'GET', '/league/open?utcOffset=9000')).status, 400);
});
