/** What kind of driver somebody is, and that it shows in qualifying and in the race. Run: node --import tsx --test test/style.test.ts */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { SKILLS, advance, oneLap, overall, qualiPace, racePace, styleOf, teamList } from '../src/index';
import type { Driver } from '../src/types';
import { START, league } from '../sim/season';

it('karakter addan gelir: aynı sürücü her ligde aynıdır, toplam gücü değişmez', () => {
  const all = teamList(league(1)).flatMap((t) => t.drivers);
  for (const d of all) {
    const twin = { ...d, id: 'baska', skills: { ...d.skills } } as Driver;
    assert.equal(oneLap(twin), oneLap(d));
    assert.equal(overall(twin), overall(d));
    assert.ok(Math.abs(oneLap(d)) <= 7);
    assert.ok(qualiPace(d) - d.skills.pace === oneLap(d) && Math.sign(d.skills.pace - racePace(d)) === Math.sign(oneLap(d)));
  }
});

it('tarz en belirgin yanı söyler', () => {
  const plain = teamList(league(1)).flatMap((t) => t.drivers).find((d) => Math.abs(oneLap(d)) <= 1)!;
  const flat = Object.fromEntries(SKILLS.map((k) => [k, 80])) as Driver['skills'];
  assert.equal(styleOf({ name: plain.name, skills: flat }), 'even');
  assert.equal(styleOf({ name: plain.name, skills: { ...flat, wet: 96 } }), 'wet');
  assert.equal(styleOf({ name: plain.name, skills: { ...flat, focus: 68 } }), 'wild');
});

it('sıralama ustası sıralamada, yarış ustası yarışta takım arkadaşını daha çok geçer', () => {
  const won = { quali: { n: 0, q: 0, r: 0 }, race: { n: 0, q: 0, r: 0 } };
  for (let i = 0; i < 6; i++) {
    const l = league(8000 + i * 37);
    const seen = new Set<number>();
    for (let at = START; l.season === 1 && l.phase === 'racing'; at += 3_600_000) {
      advance(l, at);
      const s = l.last;
      if (!s || seen.has(s.round)) continue;
      seen.add(s.round);
      for (const r of s.rows) {
        const mate = s.rows.find((x) => x.team === r.team && x !== r)!;
        const lap = oneLap({ name: r.driver });
        if (Math.abs(lap) < 4 || r.status !== 'finished' || mate.status !== 'finished') continue;
        const place = (car: number) => s.quali.find((x) => x.car === car)!.pos;
        const w = won[lap > 0 ? 'quali' : 'race'];
        w.n++;
        if (place(r.car) < place(mate.car)) w.q++;
        if (r.pos < mate.pos) w.r++;
      }
    }
  }
  assert.ok(won.quali.q / won.quali.n > won.quali.r / won.quali.n + 0.08, JSON.stringify(won));
  assert.ok(won.race.r / won.race.n > won.race.q / won.race.n + 0.08, JSON.stringify(won));
});
