/**
 * The promise of the game, as numbers: whoever works on the last team every
 * day beats the big ones in the end, favourites stay favourites when nobody
 * plays, and paying makes no difference worth the name.
 */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { join, standings } from '../src/index';
import { START, league } from '../sim/season';
import { HABITS, play } from '../sim/players';

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const season = (team: string, habit: keyof typeof HABITS, n: number) => {
  const ends: number[] = [];
  const early: number[] = [];
  const late: number[] = [];
  for (let i = 0; i < n; i++) {
    const l = league(9000 + i * 17);
    join(l, team, 'u1', 'Deneme', START);
    play(l, [{ team, habit: HABITS[habit] }]);
    const h = l.teams[team].history.map((x) => Math.min(...x.pos));
    early.push(mean(h.slice(0, 3)));
    late.push(mean(h.slice(-5)));
    ends.push(standings(l).findIndex((t) => t.key === team) + 1);
  }
  return { end: mean(ends), early: mean(early), late: mean(late) };
};

it('son takım, her gün ilgilenen birinin elinde sezonun sonunda büyüklerle yarışır', () => {
  const x = season('jaguare', 'keen', 14);
  // Forty seasons give 10.7 (fourteen: 0.6 either way): it starts outside the points, but not hopelessly far behind.
  assert.ok(x.early > 9.5, `ilk üç yarış ${x.early}`);
  // Forty seasons give 8.6 and groups of fourteen move by 0.8.
  assert.ok(x.late < 9, `son beş yarış ${x.late}`);
  assert.ok(x.end < 7.5, `sezon sonu ${x.end}`);
});
it('ödemek sırayı değiştirmez', () => {
  const a = season('kitsune', 'keen', 6);
  const b = season('kitsune', 'payer', 6);
  assert.ok(a.end - b.end < 1.6, `${a.end} karşısında ${b.end}`);
});
it('günde bir kez giren hedefin yakınında kalır, dibe çakılmaz', () => {
  const x = season('montclair', 'casual', 6);
  assert.ok(x.end < 9.6, `${x.end}`);
});
