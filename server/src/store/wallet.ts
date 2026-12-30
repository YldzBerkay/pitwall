/**
 * Jeton moves in one place. The balance and the ledger row are written in the
 * same statement block, and `(reason, ref)` is unique: the same receipt, ad or
 * season prize can only ever be paid once, however often it arrives.
 */
import type { PoolClient } from 'pg';

export type MoveResult = { ok: true; jeton: number } | { ok: false; reason: 'poor' | 'duplicate' };

export async function moveJeton(client: PoolClient, userId: string, amount: number, reason: string, ref: string): Promise<MoveResult> {
  if (!Number.isInteger(amount) || amount === 0) throw new Error('jeton amount must be a whole number');
  // The row lock makes two spends of one account wait for each other.
  const { rows } = await client.query<{ jeton: number }>('select jeton from users where id = $1 for update', [userId]);
  if (!rows[0]) throw new Error('no such user');
  const seen = await client.query('select 1 from wallet_ledger where reason = $1 and ref = $2', [reason, ref]);
  if (seen.rowCount) return { ok: false, reason: 'duplicate' };
  if (rows[0].jeton + amount < 0) return { ok: false, reason: 'poor' };
  const added = await client.query('insert into wallet_ledger (user_id, amount, reason, ref) values ($1, $2, $3, $4) on conflict (reason, ref) do nothing', [userId, amount, reason, ref]);
  if (!added.rowCount) return { ok: false, reason: 'duplicate' };
  const after = await client.query<{ jeton: number }>('update users set jeton = jeton + $2 where id = $1 returning jeton', [userId, amount]);
  return { ok: true, jeton: after.rows[0].jeton };
}
