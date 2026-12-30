/** The spoken broadcast of one race. `tsx sim/live.ts [seed]` */
import { league } from './season';
import { advance, roundNow } from '../src/league';
import { liveOf } from '../src/view';
const l = league(Number(process.argv[2] ?? 5));
for (let i = 0; i < Number(process.argv[3] ?? 3); i++) advance(l, roundNow(l).endAt);
const r = roundNow(l);
advance(l, r.raceAt);
const v = liveOf(l, r.endAt - 1000, 0, null)!;
for (const x of v.lines) console.log(`${String(x.lap).padStart(2)} ${x.by === 'p1' ? 'Defne' : 'Kerem'} ${'!'.repeat(x.weight)} ${x.text}`);
