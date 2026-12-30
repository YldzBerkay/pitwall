/**
 * The bulletin: what the paddock reads. A preview in the morning, a note after
 * qualifying, the report after the race with reasons a manager can use, and
 * whatever happens in between.
 */
import { PART_LABEL, PHASES, axesOf, phaseOf, trackScore } from './car';
import { money, overall } from './economy';
import { lapTime } from './commentary';
import { standings, roundNow, seatDrivers } from './league';
import { COMPOUND_LABEL } from './race';
import { BOSSES, lastName } from './people';
import { mix, rng, pick } from './rng';
import { teamInfo } from './teams';
import { KIND_LABEL, trackOf } from './tracks';
import { ek, numEk, ordinal } from './tr';
import type { Driver, Duel, League, Listing, News, PartKey, RaceSummary, RuleKey, TeamKey, TeamState } from './types';
import { RULE_TEXT, h2hOf } from './paddock';
import type { Winter } from './generations';

const KEEP = 70;
function add(l: League, n: Omit<News, 'id' | 'round'>): void {
  l.news.unshift({ id: `n${(l.draws++).toString(36)}`, round: roundNow(l).n, ...n });
  if (l.news.length > KEEP) l.news.length = KEEP;
}
const T = (key: TeamKey) => teamInfo(key).short;
const who = (t: TeamState): string => t.manager ?? BOSSES[t.key]?.name ?? `${T(t.key)} yönetimi`;
const R = (l: League, ...x: (string | number)[]) => rng(mix(l.seed, 'news', l.season, l.now, ...x));
const drivers = (names: string[]) => names;

function preview(l: League, at: number): void {
  const round = roundNow(l);
  const track = trackOf(round.track);
  const r = R(l, 'preview');
  const rated = Object.values(l.teams).map((t) => ({ t, s: trackScore(axesOf(t.car), track) + overall(seatDrivers(t)[0]) * 0.2 })).sort((a, b) => b.s - a.s);
  const table = standings(l);
  const fav = rated[0].t;
  const second = rated[1].t;
  // Somebody who suits this circuit better than the table says.
  const dark = rated.map((x, i) => ({ t: x.t, up: table.findIndex((q) => q.key === x.t.key) - i })).filter((x) => x.t !== fav && x.t !== second).sort((a, b) => b.up - a.up)[0];
  const body: string[] = [];
  const want = track.demand.corner > 0.43 ? 'Virajı iyi dönen kazanır' : track.demand.straight > 0.43 ? 'Düzlük hızı her şeyin önünde' : track.demand.traction > 0.38 ? 'Yavaş virajdan çıkış burada her şey' : 'Dengeli bir araba istiyor';
  body.push(`${track.name}, ${track.country}. ${KIND_LABEL[track.kind]}, ${track.laps} tur. ${want}${track.passing < 0.25 ? ', üstelik geçmek neredeyse imkânsız: sıralama yarışın yarısı' : track.passing > 0.65 ? ' ve geçiş bol olacak' : ''}.`);
  body.push(`Kâğıt üstünde favori ${teamInfo(fav.key).name}. ${ek(T(second.key), 'in')} nefesi ensesinde.${dark && dark.up >= 2 ? ` Bizim sürpriz adayımız ${T(dark.t.key)}: bu pist arabalarına tam oturuyor.` : ''}`);
  const rain = round.rainChance;
  body.push(rain > 0.55 ? `Gökyüzü karanlık. Yağmur ihtimali %${Math.round(rain * 100)}. Kuru plan yapan pişman olabilir.` : rain > 0.25 ? `Yağmur ihtimali %${Math.round(rain * 100)}. Çantada geçiş lastiği bulunsun.` : track.wear > 0.7 ? 'Hava kuru ama asfalt lastik yiyor. İki duruş konuşulur.' : 'Hava kuru, kimsenin bahanesi yok.');
  if (l.now >= 2) {
    const gap = table[0].points - table[1].points;
    body.push(gap === 0 ? `Şampiyonada ${T(table[0].key)} ile ${T(table[1].key)} eşit puanda.` : `Şampiyonada ${T(table[0].key)} ${gap} puan önde. ${pick(r, ['Bu akşam çok şey değişebilir.', 'Takipçilerin hata lüksü kalmadı.', 'Fark kapanır mı, göreceğiz.'])}`);
  }
  add(l, { at, kind: 'preview', by: 'p1', title: pick(r, [`${ek(track.name, 'de')} yarış günü`, `Sıradaki durak: ${track.country}`, `${track.country} bizi bekliyor`]), body, teams: [fav.key, second.key], drivers: [] });
}

function quali(l: League, at: number): void {
  const q = l.race!.recipe.quali;
  const e = (car: number) => l.race!.recipe.entries.find((x) => x.car === car)!;
  const [a, b] = [e(q[0].car), e(q[1].car)];
  const gap = q[1].time - q[0].time;
  const shock = q.slice(0, 8).map((x) => ({ x, up: l.teams[e(x.car).team].expected * 2 - x.pos })).sort((m, n) => n.up - m.up)[0];
  const out = q.filter((x) => x.crashed);
  const body = [`${a.driver.name} ${lapTime(q[0].time)} ile ilk cepte. ${lastName(b.driver.name)} ${gap.toFixed(3).replace('.', ',')} saniye geride kaldı.`];
  if (shock.up >= 5) body.push(`Günün sürprizi ${ek(lastName(e(shock.x.car).driver.name), 'den')}: ${T(e(shock.x.car).team)} ${shock.x.pos}. sıradan başlayacak.`);
  if (out.length) body.push(`${out.map((x) => lastName(e(x.car).driver.name)).join(', ')} sıralamada duvarla tanıştı. Mekanikler bu gece uyumayacak.`);
  add(l, { at, kind: 'quali', by: 'p1', title: `${T(a.team)} en önde`, body, teams: [a.team, b.team], drivers: drivers([a.driver.name, b.driver.name]) });
}

/** Up to three concrete reasons why a team's race went the way it did. */
export function reasons(s: RaceSummary, l: League, key: TeamKey): { good: boolean; text: string }[] {
  const track = trackOf(s.track);
  const out: { good: boolean; text: string; w: number }[] = [];
  const mine = s.rows.filter((x) => x.team === key);
  for (const row of mine) {
    const n = lastName(row.driver);
    const ev = s.events.filter((e) => e.car === row.car);
    if (row.status === 'mechanical') out.push({ good: false, w: 9, text: `${n} ${row.laps}. turda arızayla kaldı. Güç ünitesi ve soğutma güçlenirse bu ihtimal azalır.` });
    else if (row.status !== 'finished') out.push({ good: false, w: 9, text: `${n} ${row.laps}. turda kaza yaptı. Kazada şans payı var; istikrarlı sürücü ve sakin tempo ihtimali düşürür.` });
    const slow = ev.find((e) => e.kind === 'slowPit');
    if (slow) out.push({ good: false, w: 6 + (slow.value ?? 0) * 0.2, text: `${ek(n, 'in')} pit durağı ${(slow.value ?? 0).toFixed(1).replace('.', ',')} saniye sürdü. Pit ekibi çalışması bunu azaltır.` });
    const old = ev.find((e) => e.kind === 'cliff');
    if (old) out.push({ good: false, w: 5, text: `${ek(n, 'in')} lastiği ${old.lap}. turda bitti ama pite geç girdi.` });
    const sc = s.events.find((e) => (e.kind === 'sc' || e.kind === 'vsc') && ev.some((p) => (p.kind === 'pit' || p.kind === 'slowPit') && p.lap >= e.lap && p.lap <= e.lap + 3));
    if (sc) out.push({ good: true, w: 5, text: `${n} güvenlik aracında durdu ve yarı fiyatına lastik değiştirdi.` });
    const up = row.grid - row.pos;
    if (row.status === 'finished' && up >= 5) out.push({ good: true, w: 4 + up * 0.3, text: `${n} ${numEk(row.grid, 'den')} başlayıp ${row.pos}. bitirdi.` });
    if (row.status === 'finished' && up <= -5) out.push({ good: false, w: 4 - up * 0.2, text: `${n} ${row.grid}. sıradan ${numEk(row.pos, 'e')} düştü. ${track.passing > 0.55 ? 'Bu pistte geçmek kolay, tempo yetmedi.' : 'Strateji tutmadı.'}` });
    if (row.pos === 1) out.push({ good: true, w: 8, text: `${n} kazandı: ${row.stops.length - 1} duruş, ${row.stops.map((c) => COMPOUND_LABEL[c].toLocaleLowerCase('tr')).join(' - ')}.` });
  }
  const t = l.teams[key];
  if (t) {
    const all = Object.values(l.teams).map((x) => trackScore(axesOf(x.car), track)).sort((a, b) => b - a);
    const me = trackScore(axesOf(t.car), track);
    const place = all.findIndex((x) => x <= me + 1e-9) + 1;
    const asked = track.demand.corner >= track.demand.straight && track.demand.corner >= track.demand.traction ? 'viraj' : track.demand.straight >= track.demand.traction ? 'düzlük' : 'çekiş';
    out.push({ good: place <= t.expected, w: 3, text: `Bu pist ${asked} istiyordu. Araban burada ${place}. hızlı arabaydı.` });
  }
  return out.sort((a, b) => b.w - a.w).slice(0, 3).map(({ good, text }) => ({ good, text }));
}

function report(l: League, s: RaceSummary, before: TeamKey[], at: number): void {
  const r = R(l, 'report');
  const track = trackOf(s.track);
  const [p1, p2, p3] = s.rows;
  const w = lastName(p1.driver);
  const body: string[] = [];
  const poleWin = p1.grid === 1;
  body.push(poleWin ? `${p1.driver} ilk cepten başladı ve kimseye bakmadı. ${ek(T(p1.team), 'in')} sezondaki ${l.results.filter((x) => x.teams[0] === p1.team).length}. galibiyeti.`
    : `${p1.driver} ${p1.grid}. sıradan başladığı yarışı kazandı. ${p1.stops.length - 1} duruş yetti, geçişler de cabası.`);
  const margin = p2.gap ?? 0;
  body.push(margin < 1.5 ? `Damalı bayrakta fark sadece ${margin.toFixed(2).replace('.', ',')} saniyeydi: ${lastName(p2.driver)} son viraja kadar pes etmedi. Üçüncülük ${ek(lastName(p3.driver), 'in')}.` : `${lastName(p2.driver)} ${margin.toFixed(1).replace('.', ',')} saniye geride ikinci, ${lastName(p3.driver)} üçüncü.`);
  const sc = s.events.find((e) => e.kind === 'sc' || e.kind === 'red');
  if (sc) {
    const c = s.rows.find((x) => x.car === sc.car);
    body.push(`Yarışın kırılma anı ${sc.lap}. tur. ${c ? `${ek(lastName(c.driver), 'in')} kazasıyla ` : ''}${sc.kind === 'red' ? 'kırmızı bayrak çıktı ve her şey sıfırlandı' : 'güvenlik aracı geldi, farklar silindi'}.`);
  } else if (s.wet) body.push(pick(r, ['Yağmur herkesi sınadı. Doğru turda pite giren kazandı.', 'Islak zeminde kahramanlar da vardı, seyirci de.']));
  else body.push(`Güvenlik aracı hiç çıkmadı. ${s.overtakes} geçiş izledik, gerisi saf tempo.`);
  const star = s.rows.filter((x) => x.status === 'finished' && x.pos > 1).map((x) => ({ x, up: x.grid - x.pos + (l.teams[x.team].expected * 2 - x.pos) * 0.5 })).sort((a, b) => b.up - a.up)[0];
  body.push(`Günün sürücüsü bizce ${star.x.driver}. ${star.x.grid}. başladı, ${star.x.pos}. bitirdi.${l.teams[star.x.team].manager ? ` ${ek(l.teams[star.x.team].manager!, 'in')} planı tuttu.` : ''}`);
  const now = standings(l).map((t) => t.key);
  const rise = now.map((k, i) => ({ k, up: before.indexOf(k) - i })).sort((a, b) => b.up - a.up)[0];
  if (before[0] !== now[0]) body.push(`Şampiyonada lider değişti: ${T(now[0])}, ${ek(T(before[0]), 'i')} koltuğundan etti.`);
  else if (rise.up >= 2) body.push(`Tabloda en çok yükselen ${T(rise.k)}: ${rise.up} basamak birden.`);
  const sad = s.rows.filter((x) => x.status !== 'finished');
  if (sad.length) body.push(`Yarış dışı kalanlar: ${sad.map((x) => lastName(x.driver)).join(', ')}.`);
  const small = l.teams[p1.team].expected >= 7;
  add(l, {
    at, kind: 'report', by: 'p2', body, teams: [p1.team, p2.team, p3.team], drivers: drivers([p1.driver, p2.driver, p3.driver]),
    title: small ? pick(r, [`${T(p1.team)} devleri devirdi!`, `Kim derdi ki? ${w} kazandı`, `Peri masalı: ${ek(T(p1.team), 'den')} zafer`]) : s.wet ? pick(r, [`Yağmurun efendisi ${w}`, `${w} suyun üstünde yürüdü`]) : margin < 1.5 ? pick(r, [`${w} saliseyle kazandı`, `Son viraja kadar: ${w}`]) : pick(r, [`${track.country} ${ek(w, 'in')}`, `${w} kimseye fırsat vermedi`, `${T(p1.team)} gövde gösterisi yaptı`]),
  });
}

function transfer(l: League, m: Listing, from: TeamState | null, to: TeamState | null, at: number): void {
  const p = m.person;
  const r = R(l, 'transfer', p.id, m.id);
  if (p.kind === 'staff') {
    if (!to || p.skill < 68) return;
    add(l, { at, kind: 'transfer', by: 'desk', title: `${p.name} ${T(to.key)} garajında`, body: [`${T(to.key)} teknik kadrosunu ${money(m.price)} ile güçlendirdi.`], teams: [to.key], drivers: [] });
    return;
  }
  const o = overall(p);
  if (to) {
    const deal = m.price > m.value * 1.2 ? pick(r, ['Pahalı bir imza.', 'Kesenin ağzı açıldı.']) : m.price < m.value * 0.95 ? pick(r, ['Kelepir denebilir.', 'Pazarlık iyi yapılmış.']) : 'Fiyatı makul.';
    add(l, { at, kind: 'transfer', by: 'desk', title: `${p.name} ${T(to.key)} ile anlaştı`, body: [`${p.age} yaşındaki sürücü (${o}) ${from ? `${ek(T(from.key), 'den')} ` : ''}${money(m.price)} karşılığında geldi. ${deal}`], teams: from ? [to.key, from.key] : [to.key], drivers: [p.name] });
  } else if (from && o >= 74) add(l, { at, kind: 'transfer', by: 'desk', title: `${p.name} ligden ayrıldı`, body: [`${T(from.key)}, sürücüsünü ${money(m.price)} karşılığında başka bir seriye sattı.`], teams: [from.key], drivers: [p.name] });
}

function upgrade(l: League, t: TeamState, part: PartKey, at: number): void {
  const phase = phaseOf(t.car[part].level);
  // Only the first on the grid makes the news, or somebody who is really playing.
  const first = Object.values(l.teams).every((x) => x === t || phaseOf(x.car[part].level) < phase);
  if (phase < 2 || (!t.userId && !first)) return;
  const r = R(l, 'upgrade', t.key, part, phase);
  add(l, { at, kind: 'upgrade', by: 'desk', title: `${T(t.key)} yeni ${PART_LABEL[part].toLocaleLowerCase('tr')} getirdi`, body: [`${phase}. evre (${PHASES[phase - 1]}). ${pick(r, ['Rakip mühendisler telefonlarını çoktan çıkardı.', 'Garajın önünde fotoğrafçı kuyruğu var.', 'Padokta herkes o parçayı konuşuyor.'])}`], teams: [t.key], drivers: [] });
}

function spy(l: League, t: TeamState, target: TeamState, at: number): void {
  add(l, { at, kind: 'rumour', by: 'desk', title: `${T(target.key)} garajında yabancı biri`, body: [`Fotoğraf çekerken yakalanan kişinin ${T(t.key)} için çalıştığı konuşuluyor. ${ek(T(t.key), 'den')} açıklama yok.`], teams: [t.key, target.key], drivers: [] });
}

function join(l: League, t: TeamState, at: number): void {
  add(l, { at, kind: 'join', by: 'desk', title: `${T(t.key)} takımının yeni patronu ${t.manager}`, body: [`Hedef: şampiyonayı en kötü ${t.goal}. bitirmek. ${t.expected >= 9 ? 'Kolay iş değil, ama güzel hikâyeler burada başlar.' : t.expected <= 2 ? 'Bu garajda ikincilik başarı sayılmaz.' : 'Taraftar sabırsız.'}`], teams: [t.key], drivers: [] });
}
function left(l: League, t: TeamState, why: 'absent' | 'left', at: number): void {
  add(l, { at, kind: 'join', by: 'desk', title: `${t.manager} ${ek(T(t.key), 'den')} ayrıldı`, body: [why === 'absent' ? 'Günlerdir garajda görülmüyordu. Koltuk şimdi boş.' : 'Yollar ayrıldı. Koltuk şimdi boş.'], teams: [t.key], drivers: [] });
}
function leader(l: League, a: TeamState, up: TeamState, by: number, at: number): void {
  const body = [`${teamInfo(a.key).name} sezonun bu bölümünü lider kapattı. ${ek(who(a), 'e')} lider primi: 10 jeton.`];
  if (by > 0) body.push(`En çok yükselen takım ${teamInfo(up.key).name}: beklenenden ${by} sıra yukarıda. Onlara da 10 jeton.`);
  add(l, { at, kind: 'leader', by: 'p1', title: `Bölüm lideri ${T(a.key)}`, body, teams: [a.key, up.key], drivers: [] });
}
function season(l: League, table: TeamState[], at: number): void {
  const [c] = table;
  const best = l.past[l.past.length - 1].drivers[0];
  const over = table.map((t, i) => ({ t, up: t.expected - (i + 1), pos: i + 1 })).sort((a, b) => b.up - a.up)[0];
  const body = [`${l.season}. sezonun şampiyonu ${teamInfo(c.key).name}! ${ek(who(c), 'in')} adı kupaya yazıldı: ${c.points} puan.`, `Sürücüler şampiyonu ${best.name}, ${best.wins} galibiyet ve ${best.points} puanla.`];
  if (over.up >= 2) body.push(`Sezonun takımı ${teamInfo(over.t.key).name}: ${ordinal(over.t.expected)} bekleniyordu, ${ordinal(over.pos)} bitirdi.`);
  body.push('Kış arası başladı. Kurallar değişiyor, arabalar baştan çiziliyor, bütçeler sıfırlanıyor. Yerinde kalmak isteyen garajına uğrasın.');
  add(l, { at, kind: 'season', by: 'p1', title: `Şampiyon ${T(c.key)}!`, body, teams: table.slice(0, 3).map((t) => t.key), drivers: [best.name] });
}

const and = (x: string[]): string => (x.length > 1 ? `${x.slice(0, -1).join(', ')} ve ${x[x.length - 1]}` : x[0] ?? '');
/** The first page of a season: who has stopped, who is new, and who drives a last time. */
function winter(l: League, w: Winter, last: { name: string; team: TeamKey }[], at: number): void {
  const body: string[] = [];
  const known = w.gone.filter((g) => g.from);
  if (w.gone.length) body.push(`${and((known.length ? known : w.gone).map((g) => `${g.name} (${g.age})`))} kaskını astı. Teşekkürler.`);
  for (const h of w.hired) if (h.out) body.push(`${ek(T(h.team), 'de')} ${ek(lastName(h.out), 'in')} koltuğu ${ek(h.in.name, 'in')}.`);
  if (w.young.length) {
    const star = w.young.slice().sort((a, b) => b.potential - a.potential)[0];
    body.push(`Yeni yüzler: ${and(w.young.map((d) => `${d.name} (${d.age})`))}. Herkes ${ek(lastName(star.name), 'i')} konuşuyor.`);
  }
  if (last.length) body.push(`Son sezonunu sürenler: ${and(last.map((x) => `${lastName(x.name)} (${T(x.team)})`))}.`);
  if (!body.length) return;
  add(l, { at, kind: 'season', by: 'p2', title: known.length ? `${lastName(known[0].name)} bıraktı, gençler geldi` : 'Pistte yeni yüzler', body, teams: [...new Set([...known.map((g) => g.from!), ...w.hired.map((h) => h.team)])].slice(0, 4), drivers: w.young.map((d) => d.name) });
}

/** Two garages have dealt with each other directly. */
function trade(l: League, d: Driver, g: Driver | null, from: TeamState, to: TeamState, price: number, at: number): void {
  const what = g ? `${T(to.key)}, ${d.name} için ${g.name}${price > 0 ? ` ve ${money(price)}` : ''} verdi.` : `${T(to.key)}, ${d.name} için ${ek(T(from.key), 'e')} ${money(price)} ödedi.`;
  add(l, { at, kind: 'transfer', by: 'desk', title: g ? `Takas: ${lastName(d.name)} ve ${lastName(g.name)} yer değiştirdi` : `${d.name} ${T(to.key)} garajında`, body: [`${what} Pazara hiç uğramadan, kapı kapıya bir anlaşma.`], teams: [to.key, from.key], drivers: g ? [d.name, g.name] : [d.name] });
}
/** Only duels with somebody real in them are worth a line. */
function duels(l: League, list: Duel[], bestOf: Map<TeamKey, number>, at: number): void {
  const said = list.filter((d) => l.teams[d.a].userId || l.teams[d.b].userId || d.by);
  if (!said.length) return;
  const body = said.map((d) => {
    const [w, x] = bestOf.get(d.a)! < bestOf.get(d.b)! ? [d.a, d.b] : [d.b, d.a];
    const [a, b] = h2hOf(l, w, x);
    return `${T(w)}, ${ek(T(x), 'i')} geçti (${bestOf.get(w)}. ve ${bestOf.get(x)}.).${a + b > 1 ? ` Aralarında durum ${a} - ${b}.` : ''}${d.by ? ' Bu bir meydan okumaydı.' : ''}`;
  });
  add(l, { at, kind: 'duel', by: 'desk', title: said.length > 1 ? 'Haftanın düelloları' : `Düello: ${T(said[0].a)} ve ${T(said[0].b)}`, body, teams: said.flatMap((d) => [d.a, d.b]).slice(0, 4), drivers: [] });
}
function vote(l: League, key: RuleKey, count: { k: RuleKey; n: number }[], until: number, at: number): void {
  const best = count.find((x) => x.k === key)!;
  add(l, { at, kind: 'vote', by: 'p1', title: `Takımlar karar verdi: ${RULE_TEXT[key].label}`, body: [`${RULE_TEXT[key].text} Kural ${until}. yarışın sonuna kadar geçerli.`, `Oylar: ${count.slice().sort((a, b) => b.n - a.n).map((x) => `${RULE_TEXT[x.k].label} ${x.n}`).join(', ')}.${count.filter((x) => x.n === best.n).length > 1 ? ' Eşitliği tablonun altındaki takımın oyu bozdu.' : ''}`], teams: [], drivers: [] });
}
/** What will be drawn anew next season. */
function rules(l: League, part: PartKey, at: number): void {
  const p = PART_LABEL[part].toLocaleLowerCase('tr');
  add(l, { at, kind: 'rules', by: 'p2', title: `Gelecek sezon ${p} sıfırdan`, body: [`Kurallar değişiyor: gelecek sezon ${p} herkes için baştan çizilecek.`, 'Bu sezondan tezgâh ayırıp yeni araca çalışan takımlar kışı önde bitirir. Ayırmayanlar bu yarışları kazanır. Herkes kendi hesabını yapsın.'], teams: [], drivers: [] });
}
const low = (p: PartKey) => PART_LABEL[p].toLocaleLowerCase('tr');
function whisper(l: League, two: { team: TeamKey; part: PartKey }[], at: number): void {
  const [a, b] = two;
  add(l, { at, kind: 'scrutiny', by: 'desk', title: 'Padokta kaşlar kalktı', body: [`${ek(T(a.team), 'in')} ${low(a.part)} parçasına ve ${ek(T(b.team), 'in')} ${low(b.part)} parçasına uzun uzun bakan mühendisler var. Belki ikisi de temiz, belki biri değil.`, 'Emin olan itiraz eder: tutarsa parası geri gelir, tutmazsa yanar.'], teams: [a.team, b.team], drivers: [], data: two });
}
function caught(l: League, t: TeamState, part: PartKey, by: TeamState | null, at: number): void {
  add(l, { at, kind: 'scrutiny', by: 'p2', title: `Kural dışı: ${ek(T(t.key), 'in')} ${low(part)} parçası`, body: [`${by ? `${ek(T(by.key), 'in')} itirazı haklı çıktı.` : 'Denetçiler yarış sonrası ölçümde buldu.'} Parça söküldü, 2 M ceza kesildi. Yarış sonuçları değişmiyor.`], teams: by ? [t.key, by.key] : [t.key], drivers: [] });
}
function cleared(l: League, t: TeamState, o: TeamState, part: PartKey, at: number): void {
  add(l, { at, kind: 'scrutiny', by: 'desk', title: `İtiraz boşa çıktı: ${T(o.key)} temiz`, body: [`${T(t.key)}, ${ek(T(o.key), 'in')} ${low(part)} parçasını ölçtürdü. Her şey kurallara uygun, itiraz parası yandı.`], teams: [o.key, t.key], drivers: [] });
}
export const newsOf = { whisper, caught, cleared, preview, quali, report, transfer, trade, upgrade, spy, join, left, leader, season, winter, duels, vote, rules };
