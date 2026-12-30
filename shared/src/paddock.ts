/**
 * What teams do with and to each other between the races: duels, offers for
 * each other's drivers, votes on the rules, and a wire of ready-made lines.
 *
 * Three rules keep friends from helping each other to a title:
 *  - the money of a duel comes from the league, never from the loser;
 *  - an offer has to be close to what the driver is worth, both ways;
 *  - every team has one vote, one duel a race and three open offers.
 */
import { MAX_DRIVERS, staying } from './act';
import type { ActResult } from './act';
import { driverValue, driverWage, overall, pay } from './economy';
import { newsOf } from './news';
import { gauss, mix, rng, round2 } from './rng';
import type { Rand } from './rng';
import { fixSeats, isTeam, roundNow, standings, teamList } from './league';
import { RULES } from './types';
import type { Bid, Driver, Duel, League, RuleKey, TeamKey, TeamState } from './types';

const HOUR = 3_600_000;
const no = (error: Extract<ActResult, { ok: false }>['error']): ActResult => ({ ok: false, error });
const yes: ActResult = { ok: true };

// ── The wire ───────────────────────────────────────────────────────────────

export type LineGroup = 'selam' | 'meydan' | 'tebrik' | 'yaris' | 'rakip';
/** `{to}` is the team spoken to. Ready-made on purpose: nobody has to watch over a children's league. */
export const LINES: readonly { key: string; group: LineGroup; text: string }[] = [
  { key: 'gunaydin', group: 'selam', text: 'Günaydın padok. Bugün hızlıyız.' },
  { key: 'hafta', group: 'selam', text: 'Bu hafta bizim haftamız.' },
  { key: 'isik', group: 'selam', text: 'Garajın ışıkları bu gece hiç sönmedi.' },
  { key: 'cay', group: 'selam', text: 'Çaylar bizden, gelin konuşalım.' },
  { key: 'paket', group: 'selam', text: 'Yeni paketimizi görünce şaşıracaksınız.' },
  { key: 'ayna', group: 'meydan', text: '{to}, aynana iyi bak. Orada biz varız.' },
  { key: 'pist', group: 'meydan', text: '{to}, sözü pistte söyleriz.' },
  { key: 'arka', group: 'meydan', text: '{to}, araban güzel. Hele arkadan bakınca.' },
  { key: 'duvar', group: 'meydan', text: '{to}, bu sefer duvar senin tarafında.' },
  { key: 'tebrik', group: 'tebrik', text: 'Tebrikler {to}, hak ettin.' },
  { key: 'plan', group: 'tebrik', text: '{to}, strateji ders kitabına girer.' },
  { key: 'gecmis', group: 'tebrik', text: 'Geçmiş olsun {to}. Yarın yeni gün.' },
  { key: 'simdi', group: 'yaris', text: 'Şimdi! Bu tur, şimdi!' },
  { key: 'gecis', group: 'yaris', text: 'O geçişi gördünüz mü?' },
  { key: 'lastik', group: 'yaris', text: 'Lastikler bitti, dişimizi sıkıyoruz.' },
  { key: 'arac', group: 'yaris', text: 'Güvenlik aracı tam zamanında!' },
  { key: 'olamaz', group: 'yaris', text: 'Olamaz. Olamaz.' },
  { key: 'yagmur', group: 'yaris', text: 'Yağmur geliyor, inanın bana.' },
  { key: 'hakem', group: 'yaris', text: 'Hakemler bunu görmedi mi?' },
  { key: 'son', group: 'yaris', text: 'Son turlar. Nefes almak yok.' },
  // Small talk of the bosses.
  { key: 'motor', group: 'rakip', text: 'Motoru dinledim, bu sabah iyi uyanmış.' }, { key: 'kahve', group: 'rakip', text: 'Simülatörde rekor kırdık. Kahve makinesini de.' }, { key: 'kanat', group: 'rakip', text: 'Kanadı iki milim indirdik. Göreceğiz.' },
  { key: 'diz', group: 'rakip', text: 'Dizim sızlıyor. Yağmur var demektir.' }, { key: 'pasta', group: 'rakip', text: 'Toplantı uzadı, pasta bitti.' }, { key: 'taban', group: 'rakip', text: 'Bugün kimse bana tabanı sormasın.' },
  { key: 'ikisn', group: 'rakip', text: 'Pit ekibi iki saniyenin altını gördü. Bir kere.' }, { key: 'uyku', group: 'rakip', text: 'Mühendislerim uyumuyor. İyiye işaret mi, bilmiyorum.' }, { key: 'radyo', group: 'rakip', text: 'Telsizde şarkı söyleyen kimdi?' },
  // What a player's own rival says, each kind of boss in their own way: ahead of them, behind them, and on the morning of a race.
  { key: 'on_racer', group: 'rakip', text: '{to}, farları yak da yetiş.' }, { key: 'arka_racer', group: 'rakip', text: '{to}, bugün senin. Yarın bakarız.' }, { key: 'sabah_racer', group: 'rakip', text: '{to}, bu akşam yanından geçerken selam veririm.' },
  { key: 'on_trader', group: 'rakip', text: '{to}, sürücünü satarsan ilk beni ara.' }, { key: 'arka_trader', group: 'rakip', text: '{to}, o sürücüyü kaça aldın sen?' }, { key: 'sabah_trader', group: 'rakip', text: '{to}, pazarda aynı isme bakıyoruz galiba.' },
  { key: 'on_builder', group: 'rakip', text: '{to}, biz bunu tünelde çizmiştik.' }, { key: 'arka_builder', group: 'rakip', text: '{to}, tabanında ne var, merak ettim.' }, { key: 'sabah_builder', group: 'rakip', text: '{to}, yeni parçamız yolda. Haberin olsun.' },
  { key: 'on_talent', group: 'rakip', text: '{to}, seni geçen çocuk daha yirmi yaşında.' }, { key: 'arka_talent', group: 'rakip', text: '{to}, bizim çocuk senden ders aldı.' }, { key: 'sabah_talent', group: 'rakip', text: '{to}, genç sürücüm senden korkmuyor.' },
  { key: 'on_steady', group: 'rakip', text: '{to}, acele eden çok durur.' }, { key: 'arka_steady', group: 'rakip', text: '{to}, güzel yarıştı. Not aldık.' }, { key: 'sabah_steady', group: 'rakip', text: '{to}, sezon uzun. Akşama görüşürüz.' },
];
export const lineText = (key: string, to?: string): string => (LINES.find((x) => x.key === key)?.text ?? '').replace('{to}', to ?? 'Padok');
export const SAY_PER_ROUND = 12;
const SAY_GAP = 4000;
const WIRE_KEEP = 60;

export function say(l: League, t: TeamState, line: string, to: TeamKey | undefined, at: number): ActResult {
  const x = LINES.find((q) => q.key === line);
  if (!x || (to !== undefined && (!isTeam(l, to) || to === t.key))) return no('invalid');
  if (x.text.includes('{to}') && !to) return no('invalid');
  if (t.said >= SAY_PER_ROUND) return no('limit');
  if (l.wire.some((w) => w.from === t.key && at - w.at < SAY_GAP)) return no('soon');
  t.said++;
  l.wire.unshift({ id: `w${(l.draws++).toString(36)}`, at, round: roundNow(l).n, from: t.key, key: line, ...(to ? { to } : {}) });
  if (l.wire.length > WIRE_KEEP) l.wire.length = WIRE_KEEP;
  return yes;
}

// ── Duels ──────────────────────────────────────────────────────────────────

/** For the winner, from the league: more when somebody had the courage to ask. */
export const DUEL_PRIZE = 0.4;
export const DUEL_ASKED = 0.8;
export const duelOf = (l: Pick<League, 'duels'>, key: TeamKey): Duel | null => l.duels.find((d) => d.state === 'on' && (d.a === key || d.b === key)) ?? null;
export const h2hKey = (a: TeamKey, b: TeamKey): string => [a, b].sort().join('|');
/** Races won against that team, and lost. */
export function h2hOf(l: Pick<League, 'h2h'>, me: TeamKey, other: TeamKey): [number, number] {
  const r = l.h2h[h2hKey(me, other)] ?? [0, 0];
  return me < other ? r : [r[1], r[0]];
}

export function askDuel(l: League, t: TeamState, target: TeamKey): ActResult {
  if (!isTeam(l, target) || target === t.key) return no('invalid');
  if (l.step !== 0) return no('late');
  if (duelOf(l, t.key)) return no('done');
  if (duelOf(l, target)) return no('busy');
  if (l.duels.some((d) => d.state === 'asked' && d.a === target && d.b === t.key)) return answerDuel(l, t, target, true);
  if (l.duels.some((d) => d.state === 'asked' && d.by === t.key)) return no('limit');
  l.duels.push({ a: t.key, b: target, by: t.key, state: 'asked' });
  return yes;
}
export function answerDuel(l: League, t: TeamState, from: TeamKey, ok: boolean): ActResult {
  const d = l.duels.find((x) => x.state === 'asked' && x.a === from && x.b === t.key);
  if (!d) return no('unknown');
  if (l.step !== 0) return no('late');
  if (ok && (duelOf(l, t.key) || duelOf(l, from))) return no('done');
  if (!ok) l.duels = l.duels.filter((x) => x !== d);
  else {
    d.state = 'on';
    // Both are taken now: what else was asked of them falls away.
    l.duels = l.duels.filter((x) => x === d || x.state === 'on' || ![d.a, d.b].some((k) => x.a === k || x.b === k));
  }
  return yes;
}
/** At qualifying everybody who has no duel yet gets one: people meet people first, then the neighbour in the table. */
export function pairUp(l: League): void {
  l.duels = l.duels.filter((d) => d.state === 'on');
  const table = standings(l);
  const free = () => table.filter((t) => !duelOf(l, t.key));
  const near = (t: TeamState, among: TeamState[]) => among.filter((x) => x !== t).sort((a, b) => Math.abs(table.indexOf(a) - table.indexOf(t)) - Math.abs(table.indexOf(b) - table.indexOf(t)))[0];
  for (const t of table.filter((x) => x.userId)) {
    if (duelOf(l, t.key)) continue;
    const people = free().filter((x) => x.userId && x !== t && Math.abs(table.indexOf(x) - table.indexOf(t)) <= 6);
    const other = near(t, people) ?? near(t, free());
    if (other) l.duels.push({ a: t.key, b: other.key, by: null, state: 'on' });
  }
  for (let rest = free(); rest.length > 1; rest = free()) l.duels.push({ a: rest[0].key, b: rest[1].key, by: null, state: 'on' });
}
/** After the flag. Returns who won, for the career points. */
export function settleDuels(l: League, bestOf: Map<TeamKey, number>, round: number, at: number): Set<TeamKey> {
  const won = new Set<TeamKey>();
  for (const d of l.duels) {
    const pos: [number, number] = [bestOf.get(d.a) ?? 99, bestOf.get(d.b) ?? 99];
    const winner = pos[0] < pos[1] ? d.a : d.b;
    won.add(winner);
    pay(l.teams[winner], at, round, 'duel', d.by ? DUEL_ASKED : DUEL_PRIZE, winner === d.a ? d.b : d.a);
    const k = h2hKey(d.a, d.b);
    const r = (l.h2h[k] ??= [0, 0]);
    r[winner < (winner === d.a ? d.b : d.a) ? 0 : 1]++;
    l.duelLog.unshift({ round, a: d.a, b: d.b, winner, pos, asked: d.by !== null });
  }
  l.duelLog.length = Math.min(l.duelLog.length, 44);
  newsOf.duels(l, l.duels, bestOf, at);
  l.duels = [];
  return won;
}

// ── Offers for each other's drivers ────────────────────────────────────────

export const BID_LIMIT = 3;
export const BID_HOURS = 24;
/** Money and driver together, against what the wanted driver is worth. */
export const BID_LOW = 0.75;
export const BID_HIGH = 1.6;
/** Between two people the price has to stay near the value: a bot refuses a bad deal by itself, a friend does not. */
export const FRIEND_LOW = 0.9;
export const FRIEND_HIGH = 1.15;
/** May this driver go from one garage to the other? `ratio`: what is paid against what the driver is worth. */
export function honest(l: League, from: TeamState, to: TeamState, driver: string, ratio: number): 'pair' | 'back' | 'fair2' | null {
  if (l.sold.includes(`${to.key}:${driver}`)) return 'back';
  if (!from.userId || !to.userId) return null;
  if (l.deals.includes(h2hKey(from.key, to.key))) return 'pair';
  return ratio < FRIEND_LOW - 0.005 || ratio > FRIEND_HIGH + 0.005 ? 'fair2' : null;
}
export function dealt(l: League, from: TeamState, to: TeamState, driver: string): void {
  l.sold.push(`${from.key}:${driver}`);
  if (from.userId && to.userId) l.deals.push(h2hKey(from.key, to.key));
}
const find = (t: TeamState, id: string): Driver | undefined => t.drivers.find((d) => d.id === id);

function possible(l: League, b: Pick<Bid, 'from' | 'to' | 'person' | 'price' | 'give'>): ActResult {
  if (!isTeam(l, b.from) || !isTeam(l, b.to) || b.from === b.to) return no('invalid');
  const [from, to] = [l.teams[b.from], l.teams[b.to]];
  if (l.step !== 0) return no('late');
  const d = find(to, b.person);
  const g = b.give ? find(from, b.give) : undefined;
  if (!d || (b.give && !g)) return no('unknown');
  if (from.money < b.price) return no('money');
  if (!g && from.drivers.length >= MAX_DRIVERS) return no('full');
  if (staying(l, to, d.id) + (g ? 1 : 0) < 2) return no('few');
  const now = roundNow(l).n;
  if ((d.since === now || g?.since === now) && l.now > 0) return no('fresh');
  if (g && l.sold.includes(`${to.key}:${g.id}`)) return no('back');
  const bad = honest(l, to, from, d.id, (b.price + (g ? driverValue(g) : 0)) / Math.max(0.1, driverValue(d)));
  return bad ? no(bad) : yes;
}
export function makeBid(l: League, t: TeamState, c: { team: TeamKey; person: string; price: number; give?: string }, at: number): ActResult {
  const b = { from: t.key, to: c.team, person: c.person, price: round2(c.price), ...(c.give ? { give: c.give } : {}) };
  if (!Number.isFinite(c.price) || c.price < 0) return no('invalid');
  const can = possible(l, b);
  if (!can.ok) return can;
  if (l.bids.filter((x) => x.from === t.key).length >= BID_LIMIT) return no('limit');
  if (l.bids.some((x) => x.from === t.key && x.person === c.person)) return no('busy');
  const worth = driverValue(find(l.teams[c.team], c.person)!);
  const all = b.price + (c.give ? driverValue(find(t, c.give)!) : 0);
  if (all < worth * BID_LOW - 0.02 || all > worth * BID_HIGH + 0.02) return no('price');
  l.bids.push({ id: `b${(l.draws++).toString(36)}`, ...b, at, until: at + BID_HOURS * HOUR });
  return yes;
}
/** Takes a driver out of one garage and puts them into the other, with everything that hangs on them. */
function change(l: League, d: Driver, from: TeamState, to: TeamState, round: number): void {
  from.drivers = from.drivers.filter((x) => x !== d);
  from.jobs = from.jobs.filter((j) => j.driverId !== d.id);
  l.market = l.market.filter((m) => m.person.id !== d.id);
  l.bids = l.bids.filter((b) => b.person !== d.id && b.give !== d.id);
  d.since = round;
  d.wage = driverWage(d);
  to.drivers.push(d);
}
export function answerBid(l: League, t: TeamState, id: string, ok: boolean, at: number): ActResult {
  const b = l.bids.find((x) => x.id === id && x.to === t.key);
  if (!b) return no('unknown');
  if (!ok) {
    l.bids = l.bids.filter((x) => x !== b);
    return yes;
  }
  const can = possible(l, b);
  if (!can.ok) return can;
  const from = l.teams[b.from];
  const [d, g] = [find(t, b.person)!, b.give ? find(from, b.give)! : null];
  const n = roundNow(l).n;
  const seat = t.seats.indexOf(d.id);
  const hole = g ? from.seats.indexOf(g.id) : -1;
  l.bids = l.bids.filter((x) => x !== b);
  dealt(l, t, from, d.id);
  if (g) l.sold.push(`${from.key}:${g.id}`);
  if (g) change(l, g, from, t, n);
  change(l, d, t, from, n);
  // Whoever came for somebody takes that chair first; the managers may change it.
  if (g && seat >= 0) t.seats[seat] = g.id;
  if (g && hole >= 0) from.seats[hole] = d.id;
  fixSeats(t);
  fixSeats(from);
  if (b.price > 0) {
    pay(from, at, n, 'buy', -b.price, d.name);
    pay(t, at, n, 'sell', b.price, d.name);
  }
  newsOf.trade(l, d, g, t, from, b.price, at);
  return yes;
}
export function dropBid(l: League, t: TeamState, id: string): ActResult {
  const b = l.bids.find((x) => x.id === id && x.from === t.key);
  if (!b) return no('unknown');
  l.bids = l.bids.filter((x) => x !== b);
  return yes;
}
/** Would a bot let this driver go? It asks more for a chair it would have to fill. */
export function botLikes(t: TeamState, d: Driver, price: number, g: Driver | null): boolean {
  const rest = [...t.drivers.filter((x) => x !== d), ...(g ? [g] : [])].sort((a, b) => overall(b) - overall(a));
  const hole = t.seats.includes(d.id) ? Math.max(0, overall(d) - overall(rest[1] ?? rest[0])) : 0;
  const ask = driverValue(d) * (t.seats.includes(d.id) ? 1.1 + hole * 0.035 : 0.96) * (t.bot === 'trader' ? 0.94 : t.bot === 'talent' && d.age <= 22 ? 1.15 : 1);
  return price + (g ? driverValue(g) * 0.94 : 0) >= ask;
}

// ── Votes ──────────────────────────────────────────────────────────────────

export const RULE_TEXT: Record<RuleKey, { label: string; text: string }> = {
  catchUp: { label: 'Geridekine ek tünel', text: 'Tablonun altı daha çok rüzgâr tüneli saati alır, üstü daha az.' },
  equal: { label: 'Tünel saati eşitlensin', text: 'Öndekilerin tünel cezası ve geridekilerin payı neredeyse kalkar.' },
  points12: { label: 'Puan ilk 12\'ye', text: 'On birinci ve on ikinci de puan alır, orta sıra daha çok kazanır.' },
  show: { label: 'Geçiş primi', text: 'Yarışta kazanılan her sıra 0,08 M öder.' },
  practice: { label: 'Uzun antrenman', text: 'Her seans üçte bir daha çok bilgi verir.' },
  youth: { label: 'Gençlik programı', text: '23 yaş ve altı sürücüler yüzde kırk hızlı gelişir.' },
  pitPrize: { label: 'Pit ödülü', text: 'Yarışın en hızlı pit durağı 1 M kazandırır.' },
  proven: { label: 'Uzun denetim', text: 'Yeni parçalar sağlamlığını yarı yarıya az kaybeder.' },
};
export const ruleOn = (l: Pick<League, 'rule' | 'now'>, key: RuleKey): boolean => l.rule?.key === key && l.now + 1 <= l.rule.until;
/** The rounds in which the teams vote, and for how many races a rule stands. */
export const voteRounds = (total: number): number[] => [0.17, 0.44, 0.72].map((x) => Math.max(2, Math.round(total * x)));
export const ruleSpan = (total: number): number => Math.max(2, Math.round(total * 0.22));

export function openVote(l: League): void {
  const round = roundNow(l);
  if (!voteRounds(l.rounds.length).includes(round.n)) return;
  const r = rng(mix(l.seed, 'vote', l.season, round.n));
  const list = RULES.filter((k) => k !== l.rule?.key).map((k) => ({ k, x: r() })).sort((a, b) => a.x - b.x).slice(0, 3).map((x) => x.k);
  l.vote = { round: round.n, options: list, votes: {}, closesAt: round.qualiAt };
}
export function castVote(l: League, t: TeamState, rule: RuleKey): ActResult {
  if (!l.vote || l.step !== 0) return no('late');
  if (!l.vote.options.includes(rule)) return no('invalid');
  l.vote.votes[t.key] = rule;
  return yes;
}
/** The count. Somebody who plays has two votes, a bot one. With equal votes the lowest team in the table decides: it needs it most. */
export function closeVote(l: League, at: number): void {
  const v = l.vote;
  if (!v) return;
  l.vote = null;
  const low = standings(l).reverse();
  const count = v.options.map((k) => ({ k, n: Object.entries(v.votes).reduce((s, [t, x]) => s + (x === k ? (l.teams[t]?.userId ? 2 : 1) : 0), 0) }));
  const most = Math.max(...count.map((x) => x.n));
  if (most === 0) return;
  const top = count.filter((x) => x.n === most).map((x) => x.k);
  const key = low.map((t) => v.votes[t.key]).find((k) => k && top.includes(k)) ?? top[0];
  l.rule = { key, until: v.round + ruleSpan(l.rounds.length) - 1 };
  newsOf.vote(l, key, count, l.rule.until, at);
}
function botVote(l: League, t: TeamState): void {
  if (!l.vote || l.vote.votes[t.key]) return;
  const r = rng(mix(l.seed, 'ballot', l.season, l.vote.round, t.key));
  const place = standings(l).indexOf(t) + 1;
  const crews = teamList(l).filter((x) => x.crew > t.crew).length;
  const want: Record<RuleKey, number> = {
    catchUp: place >= 7 ? 2 : place <= 4 ? -2 : 0.3, equal: place <= 4 ? 2 : place >= 7 ? -2 : 0, points12: place >= 5 && place <= 9 ? 1.4 : 0.1, show: place >= 6 ? 0.8 : 0.3, practice: t.staff.engineer ? 0.2 : 0.8,
    youth: t.drivers.some((d) => d.age <= 23) ? 1.2 : -0.2, pitPrize: crews <= 2 ? 1.5 : 0, proven: t.bot === 'racer' || t.bot === 'builder' ? 0.9 : 0.4,
  };
  const best = l.vote.options.map((k) => ({ k, s: want[k] + gauss(r) * 0.5 })).sort((a, b) => b.s - a.s)[0].k;
  l.vote.votes[t.key] = best;
}

// ── What the bots do here ──────────────────────────────────────────────────

/** Once an hour: bots answer what was asked of them, vote, and now and then say something. */
export function paddockTick(l: League, at: number): void {
  l.bids = l.bids.filter((b) => b.until > at && l.teams[b.to]?.drivers.some((d) => d.id === b.person));
  const table = standings(l);
  for (const t of table) {
    if (t.userId) continue;
    const r = rng(mix(l.seed, 'paddock', t.key, Math.floor(at / HOUR)));
    for (const d of l.duels.filter((x) => x.state === 'asked' && x.b === t.key)) {
      const gap = Math.abs(table.indexOf(l.teams[d.a]) - table.indexOf(t));
      const bold = t.bot === 'racer' ? 7 : 4;
      const ok = gap <= bold || r() < 0.35;
      if (answerDuel(l, t, d.a, ok).ok) say(l, t, ok ? 'pist' : 'hafta', ok ? d.a : undefined, at);
      if (ok) break;
    }
    for (const b of l.bids.filter((x) => x.to === t.key && at - x.at > 0.5 * HOUR)) {
      const g = b.give ? find(l.teams[b.from], b.give) ?? null : null;
      answerBid(l, t, b.id, botLikes(t, find(t, b.person)!, b.price, g), at);
    }
    if (r() < 0.25) botVote(l, t);
    needle(l, t, r, at);
    if (r() < 0.012) {
      // Nobody repeats what the paddock has heard in the last two days.
      const fresh = SMALL_TALK.filter((k) => !l.wire.some((w) => w.key === k && at - w.at < 48 * HOUR));
      if (fresh.length) say(l, t, fresh[Math.floor(r() * fresh.length)], undefined, at);
    }
  }
}
/** Every player has one rival for the season: the bot that was expected nearest to them. */
export function rivalOf(l: Pick<League, 'teams' | 'seed' | 'season'>, me: TeamKey): TeamKey | null {
  const mine = l.teams[me];
  const bots = Object.values(l.teams).filter((t) => !t.userId && t.key !== me);
  const far = (t: TeamState) => Math.abs(t.expected - mine.expected) + (mix(l.seed, 'rival', l.season, me, t.key) % 100) / 150;
  return bots.sort((a, b) => far(a) - far(b))[0]?.key ?? null;
}
/** The rival has a word in the morning, and now and then asks for a duel. */
function needle(l: League, t: TeamState, r: Rand, at: number): void {
  const hour = (((Math.floor((at + l.config.utcOffset * 60_000) / HOUR) % 24) + 24) % 24);
  if (l.step !== 0 || hour < 9 || hour > 12) return;
  for (const p of Object.values(l.teams)) {
    if (!p.userId || rivalOf(l, p.key) !== t.key) continue;
    if (r() < 0.14) say(l, t, `sabah_${t.bot}`, p.key, at);
    if (r() < 0.09 && !duelOf(l, p.key) && !l.duels.some((d) => d.b === p.key && d.state === 'asked')) askDuel(l, t, p.key);
  }
}

const SMALL_TALK = ['gunaydin', 'hafta', 'isik', 'paket', 'cay', 'motor', 'kahve', 'kanat', 'diz', 'pasta', 'taban', 'ikisn', 'uyku', 'radyo'];

/** Before the ballot closes every bot has voted. */
export const allBotsVote = (l: League): void => { for (const t of teamList(l)) if (!t.userId) botVote(l, t); };
/** After a race: the winner's neighbour is polite, the loser of a duel is not always. */
export function chatter(l: League, winner: TeamKey, at: number): void {
  const r = rng(mix(l.seed, 'chatter', l.season, l.now));
  const bots = teamList(l).filter((t) => !t.userId && t.key !== winner);
  if (bots.length && r() < 0.7) say(l, bots[Math.floor(r() * bots.length)], r() < 0.7 ? 'tebrik' : 'plan', winner, at);
  // The rival never lets a race pass without a word.
  for (const p of teamList(l)) {
    const foe = p.userId ? rivalOf(l, p.key) : null;
    if (!foe || r() < 0.25) continue;
    const best = (t: TeamState) => Math.min(...(t.history[t.history.length - 1]?.pos ?? [99, 99]));
    say(l, l.teams[foe], `${best(l.teams[foe]) < best(p) ? 'on' : 'arka'}_${l.teams[foe].bot}`, p.key, at + 2);
  }
  const w = l.teams[winner];
  if (!w.userId && r() < 0.4) say(l, w, 'hafta', undefined, at + 1);
}
