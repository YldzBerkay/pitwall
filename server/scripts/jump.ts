/**
 * For trying the game out without waiting a day: moves the clock of ONE local
 * league, by shifting every time in it into the past.
 *
 *   npm run jump                     only lists the leagues, changes nothing
 *   npm run jump -- yaris            just before the lights go out (with several leagues the code is required)
 *   npm run jump -- siralama ABC123  that league, just before qualifying
 *   npm run jump -- seans | bitis | sezon | 90   (next practice, the flag, the last race, or minutes)
 *
 * Refuses to touch a database that is not on this machine.
 */
import { roundNow } from '@pitwall/shared';
import type { League } from '@pitwall/shared';
import { closePool, isLocalConnection, query } from '../src/db/pool.ts';
import { withLeague } from '../src/league/store.ts';

if (!isLocalConnection(process.env.DATABASE_URL ?? '')) {
  console.error('Bu betik yalnız yerel veritabanında çalışır.');
  process.exit(1);
}
const [what, code] = process.argv.slice(2);
const { rows } = await query<{ id: string; code: string; name: string; humans: number }>(`select id, code, name, humans from leagues where phase <> 'closed' and ($1::text is null or code = $1) order by created_at desc`, [code?.toUpperCase() ?? null]);
// Someone may be playing in any of these: the clock only moves in a league that was named.
if (!what || rows.length > 1) {
  for (const x of rows) console.log(`${x.code}  ${x.name}, ${x.humans} kişi`);
  console.log('Kullanım: npm run jump -- yaris|siralama|seans|bitis|sezon|<dakika> <KOD>');
  await closePool();
  process.exit(what ? 1 : 0);
}
const row = rows[0];
if (!row) {
  console.error('Lig bulunamadı.');
  process.exit(1);
}

/** Every timestamp of the document, `by` milliseconds earlier. */
const shift = (x: unknown, by: number): unknown =>
  typeof x === 'number' ? (x > 1.6e12 && x < 3e12 ? x - by : x) : Array.isArray(x) ? x.map((y) => shift(y, by)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shift(v, by)])) : x;
const move = async (by: number) => {
  if (by <= 0) return;
  const { rows: s } = await query<{ state: League }>('select state from leagues where id = $1', [row.id]);
  const next = shift(s[0].state, by) as League;
  // The people did not skip these days, the tool did: nobody loses the seat or the season's reward over it.
  for (const t of Object.values(next.teams)) if (t.userId) Object.assign(t, { seenAt: Date.now(), activeNow: true, activeRounds: t.activeRounds + (t.activeNow ? 0 : 1) });
  await query('update leagues set state = $2, due_at = now(), version = version + 1 where id = $1', [row.id, JSON.stringify(next)]);
  await withLeague(row.id, Date.now(), () => undefined);
};
const state = async () => (await query<{ state: League }>('select state from leagues where id = $1', [row.id])).rows[0].state;

if (what === 'sezon') {
  for (let l = await state(); l.phase === 'racing' && l.now < l.rounds.length - 1; l = await state()) await move(roundNow(l).endAt - Date.now() + 1000);
} else {
  const l = await state();
  const r = roundNow(l);
  const now = Date.now();
  const goal = l.phase === 'break' ? l.nextSeasonAt! : what === 'yaris' ? r.raceAt - 5_000 : what === 'siralama' ? r.qualiAt - 15_000 : what === 'seans' ? (r.practice.find((p) => p > now) ?? r.qualiAt) + 1000 : what === 'bitis' ? r.endAt + 1000 : now + Number(what) * 60_000;
  if (!Number.isFinite(goal)) throw new Error(`Ne demek istedin: ${what}?`);
  await move(goal - now);
}
const l = await state();
console.log(`${row.name} (${row.code}): ${l.season}. sezon, ${roundNow(l).n}. yarış, ${l.phase === 'break' ? 'kış arası' : ['hazırlık', 'sıralama bitti', 'yarış'][l.step]}`);
await closePool();
