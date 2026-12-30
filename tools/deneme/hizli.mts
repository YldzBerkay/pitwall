/**
 * A season in a few minutes, for many players at once: every player hands in the plan of one race day, the last one of
 * a league makes the day pass. For trying the balance with people who think, not with scripts.
 *   npx tsx tools/deneme/hizli.mts kur <dir>                      makes the three leagues
 *   npx tsx tools/deneme/hizli.mts durum <dir> <lig> <takim>      what the player sees
 *   npx tsx tools/deneme/hizli.mts gun <dir> <lig> <takim> '<json>'
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  APPROACH, HOUR, MAX_FACILITY, PARTS, PART_LABEL, ROLE_LABEL, SIDE_LABEL, SKILLS, act, advance, axesOf, buildCost, carRating, createLeague, driverValue, engineCount, engineDrop, join, lastName, levelsOf, money, num, overall, partCost, partHours, partSlots, roundNow, seatDrivers, standings, strategies, teamInfo, teamList, trackOf, viewOf,
} from '../../shared/src/index.ts';
import type { Approach, FacilityKey, League, PartKey, TeamKey, TeamState } from '../../shared/src/index.ts';
import { leanFor } from '../../shared/src/bot.ts';

const [, , cmd, dir, lig, team, json] = process.argv;
const LEAGUES: Record<string, TeamKey[]> = { yarim: ['vespera', 'nordlys', 'albion', 'erguvan', 'jaguare'], tek: ['jaguare'], dolu: ['kestrel', 'vespera', 'rheinwerk', 'solaris', 'nordlys', 'montclair', 'albion', 'kitsune', 'erguvan', 'prairie'] } as Record<string, TeamKey[]>;
const FAC: Record<string, FacilityKey> = { tunel: 'tunnel', atolye: 'factory', simulator: 'simulator', pit: 'pitHall', pazarlama: 'marketing' };
const PART: Record<string, PartKey> = { onkanat: 'frontWing', taban: 'floor', yangovde: 'sidepod', arkakanat: 'rearWing', suspansiyon: 'suspension', motor: 'powerUnit' };
const WAY: Record<string, Approach> = { hizli: 'bold', normal: 'normal', uzun: 'safe', riskli: 'grey' };
const NAME = Object.fromEntries(Object.entries(PART).map(([k, v]) => [v, k])) as Record<PartKey, string>;
const file = (l: string) => path.join(dir, `${l}.json`);
const load = (l: string): League => JSON.parse(fs.readFileSync(file(l), 'utf8')) as League;
const save = (l: string, s: League) => { fs.writeFileSync(`${file(l)}.${process.pid}`, JSON.stringify(s)); fs.renameSync(`${file(l)}.${process.pid}`, file(l)); };
const START = Date.UTC(2026, 2, 2, 5);
const at = (l: League, hour: number): number => roundNow(l).raceAt - (21 - hour) * HOUR;
interface Day { parca?: string[]; tesis?: string; al?: string; sat?: string; personel?: string; sponsor?: string[]; antrenman?: string[]; motor?: number[]; strateji?: string[]; tempo?: 'save' | 'normal' | 'push'; siralama?: 'safe' | 'normal' | 'max'; yagmur?: 'early' | 'normal' | 'late'; gelecek?: boolean; seans?: 'setup' | 'long' | 'parts' }

function plans(l: League, t: TeamState) {
  const tr = trackOf(roundNow(l).track);
  return seatDrivers(t).map((d) => { const all = strategies(tr, axesOf(t.car), d); const pick = [all[0], all.find((x) => x.stints.length !== all[0].stints.length) ?? all[1], all[Math.min(all.length - 1, 6)]]; return pick.filter(Boolean); });
}
function state(l: League, t: TeamState): string {
  const v = viewOf(l, t.key, l.at); const r = roundNow(l); const tr = trackOf(r.track); const table = standings(l); const place = table.indexOf(t) + 1; const o: string[] = [];
  o.push(`YARIŞ ${r.n}/${l.rounds.length}: ${tr.name}. İstediği: viraj ${tr.demand.corner} düzlük ${tr.demand.straight} çekiş ${tr.demand.traction}. Geçiş ${tr.passing > 0.6 ? 'kolay' : tr.passing < 0.3 ? 'zor' : 'orta'}, lastik aşınması ${tr.wear > 0.6 ? 'yüksek' : tr.wear < 0.35 ? 'düşük' : 'orta'}, yağmur %${Math.round(r.rainChance * 100)}`);
  o.push(`${teamInfo(t.key).name}: bütçe ${money(t.money)}, sıra ${place}/11, puan ${t.points}, sezon hedefi ilk ${t.goal}`);
  const cars = teamList(l).slice().sort((a, b) => carRating(b.car) - carRating(a.car)); o.push(`Araba hızı: ligde ${cars.indexOf(t) + 1}. Parçalar (seviye / en iyi takım): ${PARTS.map((p) => `${NAME[p]} ${t.car[p].level}/${v.best.parts[p]}${t.car[p].trust < 55 ? ' (arıza riski)' : ''}`).join(', ')}. ${partSlots(t.facilities.factory)} mekanik`);
  const p0 = PARTS.slice().sort((a, b) => t.car[a].level - t.car[b].level)[0]; const lv = t.car[p0].level; o.push(`Örnek iş (${NAME[p0]}): ${Object.entries(WAY).map(([k, w]) => `${k} ${num(partHours(lv, w, t.facilities.factory), 1)} saat +${num(levelsOf(t.car[p0], v.yields[p0] * ((APPROACH[w].lo + APPROACH[w].hi) / 2)), 1)} seviye ${money(partCost(lv, w))}`).join('; ')}`);
  o.push(`Motor: ${seatDrivers(t).map((d, i) => `${i}=${lastName(d.name)} %${Math.round(t.engines[i])}, ${t.spares[i]} yeni hak`).join('; ')} (hak bitince ${engineDrop(0)} sıra ceza; sezonda ${engineCount(l.rounds.length)})`);
  o.push(`Sürücüler: ${t.drivers.map((d) => `${d.id} ${lastName(d.name)} güç ${overall(d)} tavan ${d.potential} yaş ${d.age} enerji ${Math.round(d.energy)}${t.seats.includes(d.id) ? '' : ' (yedek)'}${d.injured ? ' SAKAT' : ''} değer ${money(driverValue(d))}`).join('; ')}`);
  o.push(`Pazar: ${v.market.filter((m) => m.person.kind === 'driver' && m.seller !== t.key).sort((a, b) => overall(b.person as never) - overall(a.person as never)).slice(0, 6).map((m) => `${m.id} ${lastName(m.person.name)} güç ${overall(m.person as never)} tavan ${(m.person as { potential: number }).potential} yaş ${m.person.age} ${money(m.price)}`).join('; ')}`);
  o.push(`Personel: ${(['designer', 'engineer', 'coach', 'chief'] as const).map((k) => `${ROLE_LABEL[k]} ${t.staff[k]?.skill ?? 'yok'}`).join(', ')}. Pazarda: ${v.market.filter((m) => m.person.kind === 'staff').slice(0, 6).map((m) => `${m.id} ${ROLE_LABEL[(m.person as { role: 'coach' }).role]} ${(m.person as { skill: number }).skill} ${money(m.price)}`).join('; ')}`);
  const zones = new Map<string, string[]>(); for (const f of t.offers) if (!t.sponsors[f.zone]) zones.set(f.zone, [...(zones.get(f.zone) ?? []), `${f.id}: ${money(f.fee)}/yarış${f.bonus ? ` + ${money(f.bonus)} (${f.type})` : ''}`]); o.push(`Sponsor: ${Object.keys(t.sponsors).length} dolu. Teklifler: ${[...zones].map(([z, x]) => `${z} [${x.join(' | ')}]`).join(' ') || 'yok'}`);
  o.push(`Tesis (seviye, sonraki fiyat): ${Object.entries(FAC).map(([k, f]) => `${k} ${t.facilities[f]}${t.facilities[f] < MAX_FACILITY ? ` ${money(buildCost(t.facilities[f] + 1))}` : ''}`).join(', ')}`);
  const pl = plans(l, t)[0]; o.push(`Strateji: ${pl.map((x, i) => `${'ABC'[i]}=${x.stints.map((s) => `${s.compound} ${s.laps}`).join('-')}${i ? ` (+${num(x.loss, 0)} sn)` : ' (en hızlı)'}`).join('; ')}`);
  return o.join('\n');
}
function visit(l: League, t: TeamState, d: Day, now: number, first: boolean): string[] {
  const no: string[] = []; const go = (c: Parameters<typeof act>[2], what: string) => { const r = act(l, t.key, c, now); if (!r.ok) no.push(`${what}: ${r.error}`); return r.ok; };
  t.seenAt = now; for (const i of [0, 1] as const) if (t.condition[i] < 85) act(l, t.key, { do: 'repair', car: i }, now);
  if (first) {
    for (const s of d.sponsor ?? []) go({ do: 'sign', offer: s }, `sponsor ${s}`);
    if (d.al) { if (go({ do: 'buy', listing: d.al }, `al ${d.al}`)) { const n = t.drivers[t.drivers.length - 1]; const w = seatDrivers(t).sort((a, b) => overall(a) - overall(b))[0]; if (overall(n) > overall(w)) act(l, t.key, { do: 'seat', seat: t.seats[0] === w.id ? 0 : 1, driverId: n.id }, now); } }
    if (d.sat) go({ do: 'quickSale', person: d.sat }, `sat ${d.sat}`);
    if (d.personel) go({ do: 'buy', listing: d.personel }, `personel ${d.personel}`);
    if (d.tesis && FAC[d.tesis]) go({ do: 'build', facility: FAC[d.tesis] }, `tesis ${d.tesis}`);
    for (const c of d.motor ?? []) go({ do: 'engine', car: c as 0 | 1 }, `motor ${c}`);
    for (const x of d.antrenman ?? []) { const [id, name] = x.split(':'); const p = t.drivers.find((q) => q.id === id); if (!p) { no.push(`antrenman ${x}: bilinmiyor`); continue; } const skill = ({ hiz: 'pace', yaris: 'race', lastik: 'tyre', yagmur: 'wet', kalkis: 'start', odak: 'focus' } as Record<string, string>)[name ?? 'hiz'] ?? 'pace'; go({ do: 'train', driverId: id, skill: (SKILLS as readonly string[]).includes(skill) ? skill : 'pace' } as never, `antrenman ${x}`); }
    act(l, t.key, { do: 'crew' }, now); if (t.choice?.pick === null) act(l, t.key, { do: 'choose', pick: 0 }, now); if (l.vote) act(l, t.key, { do: 'vote', rule: l.vote.options[0] }, now);
    if (d.gelecek) go({ do: 'future', approach: 'safe' }, 'gelecek sezon');
  }
  const r = roundNow(l); for (const s of [0, 1, 2] as const) if (now >= r.practice[s] && !t.knowledge.runs.some((x) => x.session === s)) act(l, t.key, { do: 'practice', session: s, program: s === 0 ? 'setup' : d.seans ?? (s === 1 ? 'long' : 'parts') }, now);
  for (const x of d.parca ?? []) { const [p, w, side] = x.split(':'); const part = PART[p]; if (!part) { if (first) no.push(`parca ${x}: bilinmiyor`); continue; } if (t.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length >= partSlots(t.facilities.factory)) break; if (t.jobs.some((j) => j.part === part)) continue; const [a, b] = SIDE_LABEL[part]; const lean = side ? (a.toLocaleLowerCase('tr') === side ? -1 : b.toLocaleLowerCase('tr') === side ? 1 : 0) : leanFor(l, part); const ok = act(l, t.key, { do: 'part', part, approach: WAY[w] ?? 'normal', lean: lean as -1 | 0 | 1 }, now); if (!ok.ok && first) no.push(`parca ${x}: ${ok.error}`); }
  if (l.step === 0) { const ps = plans(l, t); const drivers = ps.map((q, i) => ({ stints: q['ABC'.indexOf((d.strateji ?? ['A', 'A'])[i] ?? 'A')]?.stints ?? q[0].stints, pace: d.tempo ?? 'normal', scPit: true, rain: d.yagmur ?? 'normal' })); act(l, t.key, { do: 'plan', quali: d.siralama ?? 'normal', drivers: drivers as never }, now); }
  return no;
}
if (cmd === 'kur') {
  fs.mkdirSync(dir, { recursive: true });
  // Plans of an earlier game would be taken for today's.
  for (const k of Object.keys(LEAGUES)) fs.rmSync(path.join(dir, `${k}-in`), { recursive: true, force: true });
  Object.entries(LEAGUES).forEach(([k, teams], i) => { const l = createLeague({ id: k, seed: 700 + i * 13, now: START, owner: 'u0', config: { name: k, raceHour: 21, utcOffset: 180, length: 'sprint', isPrivate: false, fair: false, language: 'tr' } }); teams.forEach((t, j) => join(l, t, `u${j}`, `O${j}`, START)); advance(l, at(l, 9)); save(k, l); fs.mkdirSync(path.join(dir, `${k}-in`), { recursive: true }); });
  console.log('kuruldu');
} else if (cmd === 'durum') { const l = load(lig); console.log(state(l, l.teams[team as TeamKey])); } else if (cmd === 'gun') {
  const inbox = path.join(dir, `${lig}-in`); const l0 = load(lig); const round = l0.season > 1 || l0.phase !== 'racing' ? 99 : roundNow(l0).n; if (round === 99) { console.log('SEZON BİTTİ'); process.exit(0); }
  let day: Day; try { day = JSON.parse(json || '{}') as Day; } catch { console.log('JSON okunamadı, yeniden dene'); process.exit(1); }
  fs.writeFileSync(path.join(inbox, `${round}-${team}.json`), JSON.stringify(day)); const people = LEAGUES[lig]; const ready = () => people.every((t) => fs.existsSync(path.join(inbox, `${round}-${t}.json`))); const done = path.join(inbox, `${round}.bitti`); const lock = path.join(inbox, `${round}.kilit`); const since = Date.now();
  while (!fs.existsSync(done)) {
    if (ready() || Date.now() - since > 420_000) { let mine = false; try { fs.mkdirSync(lock); mine = true; } catch { /* somebody else does it */ }
      if (mine) { const l = load(lig); const said: Record<string, string[]> = {}; const plan = Object.fromEntries(people.map((t) => { const f = path.join(inbox, `${round}-${t}.json`); return [t, fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as Day) : {}]; }));
        for (const [i, hour] of [9, 14, 19].entries()) { const now = Math.max(l.at, at(l, hour)); advance(l, now); for (const t of people) said[t] = [...(said[t] ?? []), ...visit(l, l.teams[t], plan[t], now, i === 0)]; }
        advance(l, roundNow(l).endAt + 1000); if (l.phase === 'racing') advance(l, at(l, 9)); save(lig, l); fs.writeFileSync(done, JSON.stringify(said)); } }
    await new Promise((r) => setTimeout(r, 400));
  }
  const l = load(lig); const t = l.teams[team as TeamKey]; const h = t.history.find((x) => x.round === round); const said = (JSON.parse(fs.readFileSync(done, 'utf8')) as Record<string, string[]>)[team]; const rows = l.last?.rows.filter((r) => r.team === team) ?? [];
  console.log(`SONUÇ ${round}. yarış: ${rows.map((r) => `${lastName(r.driver)} ${r.grid}. başladı ${r.status === 'finished' ? `${r.pos}. bitirdi` : `yarış dışı (${r.status === 'mechanical' ? 'arıza' : 'kaza'})`}`).join(', ')}. +${h?.points ?? 0} puan${said?.length ? `. Yapılamayan: ${said.join(', ')}` : ''}`);
  const table = standings(l); if (l.phase !== 'racing' || l.season > 1) { const p = l.past[l.past.length - 1].constructors; console.log(`SEZON BİTTİ. Sıran ${p.findIndex((c) => c.team === team) + 1}/11, hedef ilk ${p.find((c) => c.team === team)!.goal}. Tablo: ${p.map((c, i) => `${i + 1}.${teamInfo(c.team).short}${c.userId ? '*' : ''} ${c.points}`).join(' ')}`); } else { console.log(`Tablo: ${table.map((x, i) => `${i + 1}.${teamInfo(x.key).short}${x.userId ? '*' : ''} ${x.points}`).join(' ')}`); console.log(state(l, t)); }
}
