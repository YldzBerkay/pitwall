/** `npm run sim`: plays many seasons and prints how fair and how lively they were. */
import { carRating } from '../src/car';
import { createLeague, join, standings } from '../src/league';
import { TEAMS } from '../src/teams';
import type { League, LeagueConfig } from '../src/types';
import { HABITS, play } from './players';

export const CONFIG: LeagueConfig = { name: 'Deneme', raceHour: 21, utcOffset: 180, length: 'normal', isPrivate: false, fair: false, language: 'tr' };
export const START = Date.UTC(2027, 0, 4, 6);
export const league = (seed: number, config = CONFIG): League => createLeague({ id: `s${seed}`, seed, config, now: START, owner: null });

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const f = (x: number, n = 1) => x.toFixed(n).padStart(5);

if (process.argv[1]?.endsWith('season.ts')) {
  const N = Number(process.argv[2] ?? 40);
  const only = process.argv[3];
  const t0 = Date.now();
  if (!only || only === 'bots') {
    const place: Record<string, number[]> = {};
    const s = { races: 0, dnf: 0, sc: 0, pass: 0, wet: 0, winners: [] as number[], stops: [] as number[], gap: [] as number[], pole: 0, money: {} as Record<string, number[]>, rating: {} as Record<string, [number[], number[]]>, facil: {} as Record<string, number[]> };
    for (let i = 0; i < N; i++) {
      const l = league(1000 + i * 77);
      for (const t of TEAMS) (s.rating[t.key] ??= [[], []])[0].push(carRating(l.teams[t.key].car));
      const wins = new Set<string>();
      play(l, [], () => {
        const r = l.last!;
        s.races++;
        s.dnf += r.rows.filter((x) => x.status !== 'finished').length;
        s.sc += r.sc ? 1 : 0;
        s.pass += r.overtakes;
        s.wet += r.wet ? 1 : 0;
        wins.add(r.rows[0].driver);
        s.pole += r.rows[0].grid === 1 ? 1 : 0;
        s.stops.push(mean(r.rows.filter((x) => x.status === 'finished').map((x) => x.stops.length - 1)));
        s.gap.push(r.rows.filter((x) => x.gap !== null)[9]?.gap ?? 0);
      });
      s.winners.push(wins.size);
      standings(l).forEach((t, k) => {
        (place[t.key] ??= []).push(k + 1);
        (s.money[t.key] ??= []).push(t.money);
        (s.facil[t.key] ??= []).push(Object.values(t.facilities).reduce((a, b) => a + b, 0));
      });
      for (const t of TEAMS) s.rating[t.key][1].push(carRating(l.teams[t.key].car));
    }
    console.log(`YALNIZ BOTLAR, ${N} sezon, ${s.races} yarış, ${Date.now() - t0} ms`);
    console.log(`yarış dışı/yarış ${f(s.dnf / s.races)}  güvenlik aracı %${f((100 * s.sc) / s.races, 0)}  geçiş ${f(s.pass / s.races, 0)}  yağmurlu %${f((100 * s.wet) / s.races, 0)}  farklı kazanan/sezon ${f(mean(s.winners))}  ilk cepten galibiyet %${f((100 * s.pole) / s.races, 0)}  durak ${f(mean(s.stops), 2)}  10.nun farkı ${f(mean(s.gap), 0)} sn`);
    for (const t of TEAMS) console.log(`  ${t.name.padEnd(20)} beklenen ${String(t.expected).padStart(2)}  ortalama ${f(mean(place[t.key]))}  araç ${f(mean(s.rating[t.key][0]))} -> ${f(mean(s.rating[t.key][1]))}  para ${f(mean(s.money[t.key]))}  tesis ${f(mean(s.facil[t.key]))}`);
  }
  for (const [team, habit] of [['jaguare', 'keen'], ['jaguare', 'payer'], ['jaguare', 'normal'], ['jaguare', 'casual'], ['kitsune', 'normal'], ['montclair', 'normal'], ['montclair', 'casual'], ['kestrel', 'normal'], ['kestrel', 'casual'], ['kestrel', 'keen']] as const) {
    if (only && only !== `${team}-${habit}`) continue;
    const ends: number[] = [];
    const wins: number[] = [];
    const curve: number[][] = [];
    const rate: number[] = [];
    const money: number[] = [];
    const first: number[] = [];
    let met = 0;
    for (let i = 0; i < N; i++) {
      const l = league(5000 + i * 131);
      join(l, team, 'u1', 'Deneme', START);
      let w = 0;
      play(l, [{ team, habit: HABITS[habit] }], () => {
        const h = l.teams[team].history.at(-1)!;
        (curve[h.round - 1] ??= []).push(Math.min(...h.pos));
        if (Math.min(...h.pos) === 1) {
          w++;
          if (w === 1) first.push(h.round);
        }
      });
      const pos = standings(l).findIndex((t) => t.key === team) + 1;
      ends.push(pos);
      wins.push(w);
      if (pos <= l.teams[team].goal) met++;
      rate.push(carRating(l.teams[team].car) - mean(TEAMS.slice(0, 3).map((t) => carRating(l.teams[t.key].car))));
      money.push(l.teams[team].money);
    }
    console.log(`${team} / ${HABITS[habit].name}: son sıra ort ${f(mean(ends))} (en iyi ${Math.min(...ends)}, şampiyon %${f((100 * ends.filter((x) => x === 1).length) / N, 0)}, ilk üç %${f((100 * ends.filter((x) => x <= 3).length) / N, 0)}), hedef %${f((100 * met) / N, 0)}, galibiyet ${f(mean(wins))}, ilk galibiyet yarış ${f(mean(first), 0)}, araç farkı ilk üçe ${f(mean(rate))}, para ${f(mean(money))}`);
    console.log(`   en iyi aracın sırası: ${curve.map((c) => mean(c).toFixed(0)).join(' ')}`);
  }
}
