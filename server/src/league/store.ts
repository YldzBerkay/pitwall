/**
 * Leagues in the database.
 *
 * `withLeague` is the only way to change one: it locks the row, brings the
 * clock up to date, lets the caller act, pays out what the league owes to
 * accounts, and writes everything in one transaction. Two servers may run it
 * at the same time; the row lock decides who goes first.
 */
import type { PoolClient } from 'pg';
import { STREAK_DAYS, STREAK_JETON, advance, nextDue, teamList, upgrade } from '@pitwall/shared';
import type { Grant, League } from '@pitwall/shared';
import { getPool, query, withTransaction } from '../db/pool.ts';
import { moveJeton } from '../store/wallet.ts';

export interface LeagueRow { id: string; code: string; name: string; is_private: boolean; owner_id: string | null; version: number; state: League }

const FAR = 8.64e15;
const dueDate = (l: League): Date => {
  const due = nextDue(l);
  return new Date(Number.isFinite(due) ? due : FAR);
};
const taken = (l: League): string[] => teamList(l).filter((t) => t.userId).map((t) => t.key);

export async function insertLeague(client: PoolClient, l: League, code: string): Promise<void> {
  const raceUtc = (((l.config.raceHour * 60 - l.config.utcOffset) % 1440) + 1440) % 1440;
  await client.query(
    `insert into leagues (id, code, name, is_private, owner_id, race_utc, phase, season, round, rounds, taken, humans, due_at, state)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
    [l.id, code, l.config.name, l.config.isPrivate, l.owner, raceUtc, l.phase, l.season, l.now + 1, l.rounds.length, taken(l), taken(l).length, dueDate(l), JSON.stringify(l)],
  );
}

async function save(client: PoolClient, l: League): Promise<void> {
  const keys = taken(l);
  await client.query(
    `update leagues set state = $2, version = version + 1, due_at = $3, phase = $4, season = $5, round = $6, rounds = $7, taken = $8, humans = $9 where id = $1`,
    [l.id, JSON.stringify(l), dueDate(l), l.phase, l.season, l.now + 1, l.rounds.length, keys, keys.length],
  );
  // Whoever the league let go (absent for days, or between seasons) gets the slot back.
  await client.query('delete from league_members where league_id = $1 and not (team = any($2))', [l.id, keys]);
}

/** Pays what a league owes. The ledger refuses a second payment, so a repeat is harmless. */
async function payGrants(client: PoolClient, l: League): Promise<void> {
  const list = l.grants.splice(0);
  for (const g of list) await payGrant(client, l, g);
}

async function payGrant(client: PoolClient, l: League, g: Grant): Promise<void> {
  const known = await client.query('select 1 from users where id = $1', [g.userId]);
  if (!known.rowCount) return; // the account was deleted meanwhile
  if (g.jeton > 0) await moveJeton(client, g.userId, g.jeton, g.kind, g.id);
  if (g.xp > 0) await client.query('update users set xp = xp + $2 where id = $1', [g.userId, g.xp]);
  await client.query('insert into careers (user_id) values ($1) on conflict do nothing', [g.userId]);
  const d = g.data;
  if (g.kind === 'race') {
    await client.query(
      `update careers set races = races + 1, wins = wins + $2, podiums = podiums + $3, poles = poles + $4, fastest = fastest + $5, points = points + $6, targets = targets + $7 where user_id = $1`,
      [g.userId, d.wins ?? 0, d.podiums ?? 0, d.poles ?? 0, d.fastest ?? 0, d.points ?? 0, d.met ?? 0],
    );
  } else if (g.kind === 'season') {
    const row = { league: l.config.name, team: g.team, season: g.season, pos: d.pos, goal: d.goal, expected: d.expected, points: d.points, jeton: g.jeton, at: g.at };
    await client.query(`update careers set seasons = seasons + 1, titles = titles + $2, cabinet = jsonb_build_array($3::jsonb) || cabinet where user_id = $1`, [g.userId, d.pos === 1 ? 1 : 0, JSON.stringify(row)]);
  } else if (g.kind === 'daily') {
    const day = new Date(g.at + 3 * 3_600_000).toISOString().slice(0, 10);
    const { rows } = await client.query<{ streak: number; fresh: boolean }>(
      `with old as (select streak, streak_day from careers where user_id = $1 for update)
       update careers c set
         streak = case when old.streak_day = $2::date then old.streak when old.streak_day = $2::date - 1 then old.streak + 1 else 1 end,
         streak_day = greatest(coalesce(old.streak_day, $2::date), $2::date),
         best_streak = greatest(c.best_streak, case when old.streak_day = $2::date - 1 then old.streak + 1 else 1 end)
       from old where c.user_id = $1
       returning c.streak, old.streak_day is distinct from $2::date as fresh`,
      [g.userId, day],
    );
    if (rows[0]?.fresh && rows[0].streak % STREAK_DAYS === 0) await moveJeton(client, g.userId, STREAK_JETON, 'streak', `${g.userId}:${day}`);
  }
}

export async function lockLeague(client: PoolClient, id: string): Promise<LeagueRow | null> {
  const { rows } = await client.query<LeagueRow>('select id, code, name, is_private, owner_id, version, state from leagues where id = $1 for update', [id]);
  return rows[0] ?? null;
}

/** Changes a league inside a transaction the caller already holds. */
export async function inLeague<T>(client: PoolClient, id: string, now: number, fn: (l: League, row: LeagueRow) => Promise<T> | T): Promise<T | null> {
  const row = await lockLeague(client, id);
  if (!row) return null;
  const l = row.state;
  advance(l, now);
  const out = await fn(l, row);
  await payGrants(client, l);
  await save(client, l);
  return out;
}
export const withLeague = <T>(id: string, now: number, fn: (l: League, row: LeagueRow, client: PoolClient) => Promise<T> | T): Promise<T | null> =>
  withTransaction((client) => inLeague(client, id, now, (l, row) => fn(l, row, client)));

// ── Reading ────────────────────────────────────────────────────────────────

const cache = new Map<string, { version: number; row: LeagueRow }>();
/**
 * The league as it was last written, brought up to `now` in memory only when
 * nothing is due. During a race hundreds of phones ask every few seconds; the
 * document is parsed once for all of them.
 */
export async function readLeague(id: string, now: number): Promise<LeagueRow | null> {
  const head = await query<{ version: number; due: boolean }>('select version, due_at <= $2 as due from leagues where id = $1', [id, new Date(now)]);
  if (!head.rows[0]) return null;
  if (head.rows[0].due) await withLeague(id, now, () => undefined);
  const hit = cache.get(id);
  if (!head.rows[0].due && hit && hit.version === head.rows[0].version) return hit.row;
  const { rows } = await query<LeagueRow>('select id, code, name, is_private, owner_id, version, state from leagues where id = $1', [id]);
  if (!rows[0]) return null;
  upgrade(rows[0].state);
  if (cache.size > 400) cache.clear();
  cache.set(id, { version: rows[0].version, row: rows[0] });
  return rows[0];
}

export async function memberTeam(leagueId: string, userId: string): Promise<string | null> {
  const { rows } = await query<{ team: string }>('select team from league_members where league_id = $1 and user_id = $2', [leagueId, userId]);
  return rows[0]?.team ?? null;
}

// ── The clock of the server ────────────────────────────────────────────────

/** Moves every league whose time has come. Leagues that another server holds are skipped, not waited for. */
export async function sweep(now: number, limit = 60): Promise<number> {
  const { rows } = await query<{ id: string }>(`select id from leagues where phase <> 'closed' and due_at <= $1 order by due_at limit $2`, [new Date(now), limit]);
  let done = 0;
  for (const { id } of rows) {
    const client = await getPool().connect();
    try {
      await client.query('begin');
      const free = await client.query('select 1 from leagues where id = $1 for update skip locked', [id]);
      if (free.rowCount) {
        await inLeague(client, id, now, () => undefined);
        done++;
      }
      await client.query('commit');
    } catch (err) {
      await client.query('rollback').catch(() => undefined);
      // Two transactions met in the wrong order: simply try again on the next round.
      if ((err as { code?: string }).code === '40P01') continue;
      // One broken league must not stop the others.
      console.error('[lig] süpürme hatası', id, err);
      await query(`update leagues set due_at = $2 where id = $1`, [id, new Date(now + 60_000)]).catch(() => undefined);
    } finally {
      client.release();
    }
  }
  return done;
}
