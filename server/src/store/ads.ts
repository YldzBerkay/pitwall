/**
 * Rewarded ads.
 *
 * The app opens a view (`startAd`), the ad network says it was watched, the
 * reward is given once. In production that word comes only from AdMob's signed
 * callback, which carries the id of the view; with `ADS_TRUST_CLIENT=1` (local
 * work, test ads) the app may say so itself.
 */
import type { PoolClient } from 'pg';
import { ADS_PER_DAY, JETON_ADS_PER_DAY, JETON_PER_AD, actPaid, canSkip } from '@pitwall/shared';
import { query, withTransaction } from '../db/pool.ts';
import { inLeague } from '../league/store.ts';
import { moveJeton } from './wallet.ts';

export type Placement = 'skip' | 'race' | 'jeton' | 'league';
export const PLACEMENTS: readonly Placement[] = ['skip', 'race', 'jeton', 'league'];

/** The day of the player's main market begins at midnight in Istanbul. */
const today = `(date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')`;

export async function adCounts(userId: string): Promise<{ all: number; jeton: number }> {
  const { rows } = await query<{ all: number; jeton: number }>(
    `select count(*) filter (where placement <> 'league')::int as all, count(*) filter (where placement = 'jeton')::int as jeton from ad_views where user_id = $1 and done_at >= ${today}`,
    [userId],
  );
  return rows[0];
}

export async function startAd(userId: string, placement: Placement, leagueId: string | null, job: string | null, now: number): Promise<{ id: string } | { error: string }> {
  const n = await adCounts(userId);
  if (placement !== 'league' && n.all >= ADS_PER_DAY) return { error: 'ad_limit' };
  if (placement === 'jeton' && n.jeton >= JETON_ADS_PER_DAY) return { error: 'ad_limit' };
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
  const { rows } = await query<{ id: string }>('insert into ad_views (user_id, placement, league_id, job) values ($1, $2, $3, $4) returning id', [userId, placement, leagueId, job]);
  return { id: rows[0].id };
}

export type RewardResult = 'done' | 'already' | 'unknown';

/** Gives the reward of one view. `tx` is the network's own id of the event. */
export async function rewardAd(viewId: string, userId: string, tx: string, now: number): Promise<RewardResult> {
  if (!/^[0-9a-f-]{36}$/i.test(viewId)) return 'unknown';
  return withTransaction(async (client: PoolClient) => {
    const { rows } = await client.query<{ placement: Placement; league_id: string | null; job: string | null; done_at: Date | null }>('select placement, league_id, job, done_at from ad_views where id = $1 and user_id = $2 for update', [viewId, userId]);
    const v = rows[0];
    if (!v) return 'unknown';
    if (v.done_at) return 'already';
    await client.query('update ad_views set done_at = $2, tx = $3 where id = $1', [viewId, new Date(now), tx]);
    if (v.placement === 'jeton') await moveJeton(client, userId, JETON_PER_AD, 'ad', viewId);
    if (v.league_id && (v.placement === 'skip' || v.placement === 'race')) {
      const { rows: m } = await client.query<{ team: string }>('select team from league_members where league_id = $1 and user_id = $2', [v.league_id, userId]);
      if (m[0]) await inLeague(client, v.league_id, now, (l) => actPaid(l, m[0].team, v.placement === 'skip' ? { do: 'adSkip', job: v.job ?? '' } : { do: 'raceAd' }, now));
    }
    return 'done';
  });
}
