/** Prints one race as the players would see it. `tsx sim/show.ts [seed] [round]` */
import { league, START } from './season';
import { HABITS, play } from './players';
import { join } from '../src/league';
import { linesOf } from '../src/commentary';
import { runRace } from '../src/race';
import { reasons } from '../src/news';
const seed = Number(process.argv[2] ?? 5), want = Number(process.argv[3] ?? 6);
const l = league(seed);
join(l, 'jaguare', 'u1', 'Berkay', START);
let recipe: any = null;
play(l, [{ team: 'jaguare', habit: HABITS.keen }], (x) => {
  if (x.last!.round !== want) return;
  for (const n of x.news.filter((n) => n.round === want || n.round === want + 1).reverse()) console.log(`[${n.kind}] ${n.title}\n   ${n.body.join('\n   ')}`);
  console.log(x.last!.rows.map((r) => `${r.pos}. ${r.driver} (${r.team}) ${r.gap ?? r.status} grid ${r.grid} ${r.stops.join('-')}`).join('\n'));
  console.log(reasons(x.last!, x, 'jaguare'));
});
void recipe; void runRace; void linesOf;
