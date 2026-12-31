/** Wallet, shop, ads and the account's own page. */
import { ADS_PER_DAY, JETON_ADS_PER_DAY, LEAGUE_ADS, LEAGUE_ADS_PER_DAY, LEAGUE_PRICE, MAX_SLOTS, PACKS, SLOT_PRICE, rankOf } from '@pitwall/shared';
import { loadUser } from '../auth/userRepo.ts';
import { query, withTransaction } from '../db/pool.ts';
import type { RouteResult, Router } from '../http/router.ts';
import { publicProfile } from '../identity/routes.ts';
import { AuthError, linkPassword } from '../auth/service.ts';
import { cardsFor, signedIn } from '../league/routes.ts';
import { deleteAccount, leagueAds } from '../league/service.ts';
import { PLACEMENTS, adCounts, adsWork, failAd, ourUnit, reportAd, rewardAd, startAd, trustClient } from './ads.ts';
import type { Placement } from './ads.ts';
import { verifyReceipt as realVerifyReceipt } from './receipts.ts';
import type { VerifyReceiptInput, VerifyReceiptResult } from './receipts.ts';
import { verifySsvCallback as realVerifySsv } from './ssv.ts';
import type { SsvVerifyResult } from './ssv.ts';
import { moveJeton } from './wallet.ts';

export interface StoreDeps {
  verifySsv?: (raw: string) => Promise<SsvVerifyResult>;
  verifyReceipt?: (input: VerifyReceiptInput) => Promise<VerifyReceiptResult>;
}
const err = (status: number, error: string, text?: string): RouteResult => ({ status, body: { error, ...(text ? { text } : {}) } });
const str = (x: unknown): string => (typeof x === 'string' ? x : '');

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function registerStoreRoutes(router: Router, deps: StoreDeps = {}): void {
  const verifySsv = deps.verifySsv ?? realVerifySsv;
  const verifyReceipt = deps.verifyReceipt ?? realVerifyReceipt;

  /** The first thing the app asks after signing in. */
  router.get('/home', signedIn(async (_ctx, user) => {
    const now = Date.now();
    const leagues = await cardsFor(user.id, now);
    const fresh = (await loadUser(user.id))!; // the leagues may just have paid something out
    const ads = await adCounts(user.id);
    const ticket = await withTransaction((c) => leagueAds(c, user.id, now));
    const { rows } = await query<{ avatar: unknown; slots: number }>('select avatar, slots from users where id = $1', [user.id]);
    const { rowCount: linked } = await query(`select 1 from auth_identities where user_id = $1 and provider <> 'guest' limit 1`, [user.id]);
    const { rows: c } = await query<{ streak: number; streak_day: string | null }>(`select streak, to_char(streak_day, 'YYYY-MM-DD') as streak_day from careers where user_id = $1`, [user.id]);
    return {
      status: 200,
      body: {
        now, linked: !!linked, profile: publicProfile(fresh), avatar: rows[0].avatar, slots: rows[0].slots, maxSlots: MAX_SLOTS, leagues, rank: rankOf(fresh.xp), streak: c[0] ?? { streak: 0, streak_day: null },
        ads: { left: adsWork() ? Math.max(0, ADS_PER_DAY - ads.all) : 0, jetonLeft: adsWork() ? Math.max(0, Math.min(JETON_ADS_PER_DAY - ads.jeton, ADS_PER_DAY - ads.all)) : 0, leagueLeft: adsWork() ? Math.max(0, LEAGUE_ADS_PER_DAY - ads.league) : 0, ticket: ticket.length, ticketOf: LEAGUE_ADS },
        prices: { league: LEAGUE_PRICE, slot: SLOT_PRICE, packs: PACKS },
      },
    };
  }));

  router.get('/career', signedIn(async (_ctx, user) => {
    const { rows } = await query('select races, wins, podiums, poles, fastest, points, targets, seasons, titles, streak, best_streak, cabinet from careers where user_id = $1', [user.id]);
    const { rows: ledger } = await query(`select amount, reason, created_at from wallet_ledger where user_id = $1 order by id desc limit 30`, [user.id]);
    const { rows: top } = await query<{ nickname_base: string; xp: number; country_code: string | null; titles: number }>('select u.nickname_base, u.xp, u.country_code, coalesce(c.titles, 0) as titles from users u left join careers c on c.user_id = u.id order by u.xp desc, u.created_at limit 20');
    const { rows: place } = await query<{ n: number }>('select count(*)::int + 1 as n from users where xp > $1', [user.xp]);
    return { status: 200, body: { career: rows[0] ?? null, ledger, top: top.map((t) => ({ name: t.nickname_base, xp: t.xp, country: t.country_code, titles: t.titles })), place: place[0].n } };
  }));

  router.post('/me/avatar', signedIn(async (ctx, user) => {
    const a = ctx.body.avatar;
    if (!a || typeof a !== 'object' || Array.isArray(a) || JSON.stringify(a).length > 1500) return err(400, 'invalid');
    await query('update users set avatar = $2 where id = $1', [user.id, JSON.stringify(a)]);
    return { status: 200, body: { avatar: a } };
  }));

  /** An address and a password for a guest. */
  router.post('/me/link', signedIn(async (ctx, user) => {
    try {
      await linkPassword(user.id, { email: String(ctx.body.email ?? ''), password: String(ctx.body.password ?? '') });
      return { status: 200, body: { linked: true } };
    } catch (e) {
      if (!(e instanceof AuthError)) throw e;
      const text: Record<string, string> = { email_taken: 'Bu e-posta başka bir hesapta.', invalid_email: 'E-posta doğru görünmüyor.', password_too_short: 'Şifre en az 8 karakter olmalı.', password_too_long: 'Şifre çok uzun.' };
      return err(e.code === 'email_taken' ? 409 : 400, e.code, text[e.code] ?? 'Bağlanamadı.');
    }
  }));

  /** Both stores ask for this inside the app, for guests too. */
  router.post('/me/delete', signedIn(async (ctx, user) => {
    if (ctx.body.confirm !== 'SİL') return err(400, 'invalid', 'Onay sözcüğü eksik.');
    await deleteAccount(user.id, Date.now());
    return { status: 200, body: {} };
  }));

  router.post('/wallet/slot', signedIn(async (_ctx, user) => withTransaction(async (client): Promise<RouteResult> => {
    const { rows } = await client.query<{ slots: number }>('select slots from users where id = $1 for update', [user.id]);
    if (rows[0].slots >= MAX_SLOTS) return err(409, 'max', 'En fazla dört takım yönetebilirsin.');
    const paid = await moveJeton(client, user.id, -SLOT_PRICE, 'slot', `${user.id}:${rows[0].slots + 1}`);
    if (!paid.ok) return err(409, 'poor', 'Jetonun yetmiyor.');
    await client.query('update users set slots = slots + 1 where id = $1', [user.id]);
    return { status: 200, body: { slots: rows[0].slots + 1, jeton: paid.jeton } };
  })));

  router.post('/wallet/purchase', signedIn(async (ctx, user) => {
    const platform = ctx.body.platform;
    const receipt = ctx.body.receipt;
    if ((platform !== 'apple' && platform !== 'google') || typeof receipt !== 'string') return err(400, 'invalid');
    const res = await verifyReceipt({ platform, receipt, sku: typeof ctx.body.sku === 'string' ? ctx.body.sku : undefined });
    if (!res.ok) return err(400, 'rejected', 'Mağaza bu alımı doğrulamadı.');
    // A receipt that was already paid answers with the same balance: stores and phones repeat themselves.
    const paid = await withTransaction((client) => moveJeton(client, user.id, res.jeton, 'iap', `${platform}:${res.transactionId}`));
    return { status: 200, body: { jeton: paid.ok ? paid.jeton : (await loadUser(user.id))!.jeton } };
  }));

  router.post('/ads/start', signedIn(async (ctx, user) => {
    const placement = str(ctx.body.placement) as Placement;
    if (!PLACEMENTS.includes(placement)) return err(400, 'invalid');
    const own = str(ctx.body.id);
    if (own && !UUID.test(own)) return err(400, 'invalid');
    const res = await startAd(user.id, placement, str(ctx.body.league) || null, str(ctx.body.job) || null, Date.now(), own || null);
    if ('error' in res) return err(409, res.error, res.error === 'ad_limit' ? 'Bugünkü reklam hakkın doldu.' : res.error === 'ads_off' ? 'Reklamlar şu an kapalı.' : 'Bunun için reklam izlenemiyor.');
    return { status: 200, body: res };
  }));

  /** The app asks whether the reward has arrived; in local work it may also bring the news itself. */
  router.post('/ads/claim', signedIn(async (ctx, user) => {
    const id = str(ctx.body.id);
    if (!UUID.test(id)) return err(400, 'invalid');
    if (trustClient()) await rewardAd(id, user.id, `client:${id}`, Date.now());
    const { rows } = await query<{ done: boolean }>('select done_at is not null as done from ad_views where id = $1 and user_id = $2', [id, user.id]);
    return { status: 200, body: { done: rows[0]?.done === true } };
  }));

  /** An ad that did not come, and why. Nothing is given or taken. */
  router.post('/ads/fail', signedIn(async (ctx, user) => {
    const placement = str(ctx.body.placement) as Placement;
    if (!PLACEMENTS.includes(placement)) return err(400, 'invalid');
    await failAd(user.id, placement, str(ctx.body.fault));
    return { status: 200, body: {} };
  }));

  router.post('/ads/report', signedIn(async (_ctx, user) => ({ status: 200, body: { ok: await reportAd(user.id) } })));

  // Google repeats a callback until it hears 200, so a known or useless one is answered 200 as well: the console's own test, an ad of
  // somebody else, a view that is paid already. Only a bad signature is refused, and everything while our own ads are not listed.
  router.get('/ads/ssv', async (ctx) => {
    if (!adsWork()) return err(503, 'ads_off');
    const res = await verifySsv(ctx.url.search);
    if (!res.ok) return err(400, 'rejected');
    if (!ourUnit(res.adUnit)) {
      console.warn('ads: signed callback of an ad unit that is not in ADMOB_REWARDED_AD_UNITS');
      return { status: 200, body: {} };
    }
    if (res.customData && UUID.test(res.userId)) await rewardAd(res.customData, res.userId, res.transactionId, Date.now());
    return { status: 200, body: {} };
  });
}
