/**
 * Pit Wall server: accounts, leagues, wallet. Plain HTTP; the race is a pure
 * function of time, so phones simply ask how far it has got.
 *
 * Environment: PORT (8787), HOST (all interfaces), DATABASE_URL, SESSION_SECRET,
 * EMAIL_HASH_PEPPER, ADS_TRUST_CLIENT (1 only in local work), store keys as in
 * `.env.example`.
 */
import { createServer } from 'node:http';
import { registerAuthRoutes } from './auth/routes.ts';
import { runMigrations } from './db/migrate.ts';
import { closePool, waitForDb } from './db/pool.ts';
import { CORS_HEADERS } from './http/respond.ts';
import { Router } from './http/router.ts';
import { registerIdentityRoutes } from './identity/routes.ts';
import { registerLeagueRoutes } from './league/routes.ts';
import { sweep } from './league/store.ts';
import { adsWork, trustClient } from './store/ads.ts';
import { registerStoreRoutes } from './store/routes.ts';
import type { StoreDeps } from './store/routes.ts';

export function buildRouter(deps: StoreDeps = {}): Router {
  const router = new Router();
  registerAuthRoutes(router);
  registerIdentityRoutes(router);
  registerLeagueRoutes(router);
  registerStoreRoutes(router, deps);
  router.get('/health', async () => ({ status: 200, body: { ok: true, now: Date.now(), ...(trustClient() ? { warnings: ['ADS_TRUST_CLIENT'] } : adsWork() ? {} : { warnings: ['ADMOB_REWARDED_AD_UNITS'] }) } }));
  return router;
}

export function buildServer(router: Router) {
  return createServer(async (req, res) => {
    if (await router.handle(req, res)) return;
    if (req.method === 'OPTIONS') return void res.writeHead(204, CORS_HEADERS).end();
    res.writeHead(404, { 'content-type': 'application/json', ...CORS_HEADERS }).end('{"error":"not_found"}');
  });
}

const SWEEP_MS = 1500;
/** Keeps every league on time. One round at a time: a slow one is never overtaken by the next. */
export function startClock(): () => Promise<void> {
  let stop = false;
  let running: Promise<unknown> = Promise.resolve();
  const loop = async () => {
    while (!stop) {
      const n = await sweep(Date.now()).catch((e: unknown) => (console.error('[saat]', e), 0));
      if (n < 60) await new Promise((r) => { setTimeout(r, SWEEP_MS); });
    }
  };
  running = loop();
  return async () => {
    stop = true;
    await running;
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 8787);
  await waitForDb();
  await runMigrations();
  const server = buildServer(buildRouter());
  const stopClock = startClock();
  server.listen(port, process.env.HOST, () => console.log(`[pit-wall] :${port}`));
  const stop = async () => {
    server.close();
    server.closeAllConnections();
    await stopClock();
    await closePool();
    process.exit(0);
  };
  process.on('SIGTERM', () => void stop());
  process.on('SIGINT', () => void stop());
}
