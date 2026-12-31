/**
 * Rewarded ads.
 *
 * The app opens a view (`startAd`), the ad network says it was watched, the
 * reward is given once. In production that word comes only from AdMob's signed
 * callback, which carries the id of the view; with `ADS_TRUST_CLIENT=1` (local
 * work, test ads) the app may say so itself.
 */
import type { PoolClient } from 'pg';
import { ADS_PER_DAY, JETON_ADS_PER_DAY, JETON_PER_AD, LEAGUE_ADS_PER_DAY, actPaid, canSkip } from '@pitwall/shared';
import { query, withTransaction } from '../db/pool.ts';
import { inLeague } from '../league/store.ts';
import { moveJeton } from './wallet.ts';

export type Placement = 'skip' | 'race' | 'jeton' | 'league';
export const PLACEMENTS: readonly Placement[] = ['skip', 'race', 'jeton', 'league'];

/** The day of the player's main market begins at midnight in Istanbul. */
const today = `(date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')`;

type Asks = Pick<PoolClient, 'query'>;
export interface AdCounts { all: number; jeton: number; league: number }
export async function adCounts(userId: string, on: Asks | { query: typeof query } = { query }): Promise<AdCounts> {
  const { rows } = await (on as { query: typeof query }).query<AdCounts>(
    `select count(*) filter (where placement <> 'league')::int as all, count(*) filter (where placement = 'jeton')::int as jeton, count(*) filter (where placement = 'league')::int as league
     from ad_views where user_id = $1 and done_at >= ${today}`,
    [userId],
  );
  return rows[0];
}
const full = (n: AdCounts, placement: Placement): boolean => (placement === 'league' ? n.league >= LEAGUE_ADS_PER_DAY : n.all >= ADS_PER_DAY || (placement === 'jeton' && n.jeton >= JETON_ADS_PER_DAY));

/** The app may say itself that an ad was watched: local work and test ads only. */
export const trustClient = (): boolean => process.env.ADS_TRUST_CLIENT === '1';
/**
 * Our own ad units, as AdMob writes them (`ca-app-pub-…/123`) or only the number. Google signs the callbacks of every
 * publisher with the same keys: without this list anybody's AdMob account could send us a well signed "watched".
 */
const units = (): string[] => (process.env.ADMOB_REWARDED_AD_UNITS ?? '').split(',').map((x) => x.trim().split('/').pop()!).filter(Boolean);
export const ourUnit = (unit: string): boolean => units().includes(unit.split('/').pop()!);
/** Whether a watched ad can be paid at all. When not, the app offers none. */
export const adsWork = (): boolean => trustClient() || units().length > 0;

export async function startAd(userId: string, placement: Placement, leagueId: string | null, job: string | null, now: number, id: string | null = null): Promise<{ id: string } | { error: string }> {
  if (!adsWork()) return { error: 'ads_off' };
  if (full(await adCounts(userId), placement)) return { error: 'ad_limit' };
  if (placement === 'skip' || placement === 'race') {
    // Say no before the ad and not after it.
    const { rows } = await query<{ team: string; state: import('@pitwall/shared').League }>('select m.team, l.state from league_members m join leagues l on l.id = m.league_id where m.league_id = $1 and m.user_id = $2', [leagueId, userId]);
    if (!rows[0]) return { error: 'not_found' };
    const t = rows[0].state.teams[rows[0].team];
    if (placement === 'race' && t.raceAd <= 0) return { error: 'done' };
    if (placement === 'skip') {
      const can = canSkip(rows[0].state, t, job ?? '', now, true);
      if (!can.ok) return { error: can.error };
    }
  }
  // The phone may bring the number itself: an ad is loaded long before it is watched, and its number is fixed when it is asked for.
  const { rows } = await query<{ id: string }>(
    'insert into ad_views (id, user_id, placement, league_id, job) values (coalesce($5::uuid, gen_random_uuid()), $1, $2, $3, $4) on conflict (id) do nothing returning id',
    [userId, placement, leagueId, job, id],
  );
  return rows[0] ? { id: rows[0].id } : { error: 'again' };
}

export type RewardResult = 'done' | 'already' | 'unknown' | 'limit';

/** Gives the reward of one view. `tx` is the network's own id of the event. */
export async function rewardAd(viewId: string, userId: string, tx: string, now: number): Promise<RewardResult> {
  if (!/^[0-9a-f-]{36}$/i.test(viewId)) return 'unknown';
  return withTransaction(async (client: PoolClient) => {
    // One at a time per player: views opened side by side must not get past the day's limit.
    await client.query('select pg_advisory_xact_lock(hashtext($1))', [`ads:${userId}`]);
    const { rows } = await client.query<{ placement: Placement; league_id: string | null; job: string | null; done_at: Date | null }>('select placement, league_id, job, done_at from ad_views where id = $1 and user_id = $2 for update', [viewId, userId]);
    const v = rows[0];
    if (!v) return 'unknown';
    if (v.done_at) return 'already';
    if (full(await adCounts(userId, client), v.placement)) return 'limit';
    await client.query('update ad_views set done_at = $2, tx = $3 where id = $1', [viewId, new Date(now), tx]);
    if (v.placement === 'jeton') await moveJeton(client, userId, JETON_PER_AD, 'ad', viewId);
    if (v.league_id && (v.placement === 'skip' || v.placement === 'race')) {
      const { rows: m } = await client.query<{ team: string }>('select team from league_members where league_id = $1 and user_id = $2', [v.league_id, userId]);
      if (m[0]) await inLeague(client, v.league_id, now, (l) => actPaid(l, m[0].team, v.placement === 'skip' ? { do: 'adSkip', job: v.job ?? '' } : { do: 'raceAd' }, now));
    }
    return 'done';
  });
}

/** Why an ad did not come, in the network's own short word. Kept with the view, so that a test on real phones can be read afterwards. */
export async function failAd(userId: string, placement: Placement, fault: string): Promise<void> {
  const { rows } = await query<{ n: number }>("select count(*)::int as n from ad_views where user_id = $1 and fault is not null and created_at > now() - interval '1 day'", [userId]);
  if (rows[0].n >= 30) return;
  await query('insert into ad_views (user_id, placement, fault) values ($1, $2, $3)', [userId, placement, fault.replace(/[^\w :./-]/g, '').slice(0, 80)]);
}
/** The player found the last ad unfit. False when none was watched in the last day. */
export async function reportAd(userId: string): Promise<boolean> {
  const { rowCount } = await query("update ad_views set reported_at = now() where id = (select id from ad_views where user_id = $1 and done_at > now() - interval '1 day' order by done_at desc limit 1)", [userId]);
  return (rowCount ?? 0) > 0;
}
