/**
 * One way of playing against another, on the same leagues, with the real rules.
 *
 *   tsx sim/strategies.ts [set] [seeds] [--json=file] [--workers=n]
 *   tsx sim/strategies.ts show file
 *
 *   main   the player who always takes the shortest job, the most useful one,
 *          the longest one; the app's own suggestion; one who minds the clock.
 *          Three teams, one, four and eight visits a day, two seasons.
 *   grid   which part against how long, every pair, one season.
 *   other  everything else a player might do or leave out, two seasons.
 *   extra  spying, selling the stars, the direction of a part, what is built first.
 *   duel   two people in one league: a smaller team against the favourite.
 *   queue  what if more jobs could wait in line.
 *   absent the ones who skip days, apart (the rule for an empty seat).
 *
 * Every cell of one team and one habit of visiting plays the same seeds, so the
 * difference between two ways is measured league by league.
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { benchPart } from '../src/advice';
import { act } from '../src/act';
import { leanFor } from '../src/bot';
import { MAX_LEVEL, addXp, axesOf, carRating, need, partWorth, pull, trackScore, trustOf } from '../src/car';
import { APPROACH, HOUR, buildCost, overall, partCost, partHours, partSlots, queueSize } from '../src/economy';
import { advance, join, nextDue, seatDrivers, standings, yieldOf } from '../src/league';
import { K_CAR } from '../src/race';
import { TEAMS } from '../src/teams';
import { trackOf } from '../src/tracks';
import { FACILITIES, PARTS } from '../src/types';
import type { Approach, League, Lean, PartKey, TeamKey, TeamState } from '../src/types';
import { play } from './players';
import type { Habit } from './players';
import { START, league } from './season';

// ── Ways of developing ─────────────────────────────────────────────────────

/** low: the lowest part, high: the highest, gain: what gains the car most now, app: the button the engineer offers. */
type Which = 'low' | 'high' | 'gain' | 'app' | 'floor' | 'two' | 'none';
/** smart: the longest job that is ready before the next visit. */
type Way = Approach | 'smart';

const VISITS = {
  one: [19],
  four: [8.3, 13.2, 18.4, 23],
  eight: [8.3, 10.3, 12.3, 14.3, 16.3, 18.4, 20.5, 23],
} as const;
type Visits = keyof typeof VISITS;
const VISITS_LABEL: Record<Visits, string> = { one: 'günde 1 giriş', four: 'günde 4 giriş', eight: 'günde 8 giriş' };

interface Plan {
  which: Which;
  way: Way;
  /** Everything else about the player. */
  habit?: Partial<Habit>;
  /** No work on next season's car at the end. */
  noFuture?: true;
  /** Parts wait until this race. */
  from?: number;
  /** Which way a part is drawn: left to both, or against what the circuits ask. As the app suggests otherwise. */
  lean?: 'none' | 'against';
  /** What if the line held this many jobs? Not a rule of the game: the extra ones are put there by hand. */
  queue?: number;
}

const coming = (l: League) => l.rounds.slice(l.now, l.now + 5).map((r) => trackOf(r.track));

/** Which way this player draws the part: the app's suggestion unless the plan says otherwise. */
const leanOf = (l: League, part: PartKey, plan?: Plan): Lean => (plan?.lean === 'none' ? 0 : plan?.lean === 'against' ? (-leanFor(l, part) as Lean) : leanFor(l, part));

/** What one job on this part would add on the coming circuits: the real yield, the player's direction, the real car. */
function gainOf(l: League, t: TeamState, part: PartKey, way: Approach, lean: Lean): number {
  const car = structuredClone(t.car);
  addXp(car, part, yieldOf(l, t, part) * ((APPROACH[way].lo + APPROACH[way].hi) / 2));
  pull(car[part], lean);
  const a = axesOf(t.car);
  const b = axesOf(car);
  return coming(l).reduce((s, tr, i) => s + (trackScore(b, tr) - trackScore(a, tr) + (b.tyre - a.tyre) * tr.wear * 0.2 + (b.reliability - a.reliability) * 0.09) / (1 + i * 0.25), 0);
}

function pickPart(l: League, t: TeamState, plan: Plan, way: Approach, queued: boolean): PartKey | null {
  const { which } = plan;
  if (which === 'none') return null;
  const running = new Set(t.jobs.filter((j) => j.kind === 'part').map((j) => j.part!));
  const waiting = new Set(t.queue.map((q) => q.part));
  // Somebody with a favourite part puts it in line behind itself; everybody else moves on to another.
  if (which === 'floor' || which === 'two') {
    const mine: PartKey[] = which === 'floor' ? ['floor'] : ['floor', 'powerUnit'];
    return mine.find((p) => t.car[p].level < MAX_LEVEL && !waiting.has(p) && (queued || !running.has(p))) ?? null;
  }
  if (which === 'app') return benchPart({ me: t, rounds: l.rounds, round: l.now + 1 });
  const open = PARTS.filter((p) => t.car[p].level < MAX_LEVEL && !running.has(p) && !waiting.has(p));
  const worth = (p: PartKey) => partWorth(t.car, p, coming(l));
  const at = (p: PartKey) => t.car[p].level + t.car[p].xp / need(t.car[p].level);
  if (which === 'low') return open.sort((a, b) => t.car[a].level - t.car[b].level || worth(b) - worth(a))[0] ?? null;
  if (which === 'high') return open.sort((a, b) => t.car[b].level - t.car[a].level || at(b) - at(a))[0] ?? null;
  return open.sort((a, b) => gainOf(l, t, b, way, leanOf(l, b, plan)) - gainOf(l, t, a, way, leanOf(l, a, plan)))[0] ?? null;
}

/** Hours until this player looks again. */
function gap(l: League, now: number, hours: readonly number[]): number {
  const local = (((now + l.config.utcOffset * 60_000) / HOUR) % 24 + 24) % 24;
  return Math.min(...hours.map((h) => (h - local + 24) % 24).map((x) => (x < 0.5 ? x + 24 : x)));
}

function develop(plan: Plan, hours: readonly number[]) {
  return (l: League, t: TeamState, now: number): void => {
    const go = (c: Parameters<typeof act>[2]) => act(l, t.key, c, now).ok;
    // The page of the car offers next season's work in one way only, the long one.
    if (!plan.noFuture && l.rounds.length - l.now <= 3) go({ do: 'future', approach: 'safe' });
    if (l.now + 1 < (plan.from ?? 0)) return;
    const wait = gap(l, now, hours);
    const wayFor = (part: PartKey | null, queued: boolean): Approach => {
      if (plan.way !== 'smart') return plan.way;
      if (queued) return wait >= 6 ? 'safe' : 'normal';
      const level = part ? t.car[part].level : 8;
      return (['safe', 'normal'] as const).find((a) => partHours(level, a, t.facilities.factory) <= wait + 0.5) ?? 'bold';
    };
    const busy = () => t.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length;
    const lean = (part: PartKey): Lean => leanOf(l, part, plan);
    for (let i = busy(); i < partSlots(t.facilities.factory); i++) {
      const first = pickPart(l, t, plan, wayFor(null, false), false);
      if (!first) break;
      const way = wayFor(first, false);
      if (!go({ do: 'part', part: first, approach: way, lean: lean(first) })) break;
    }
    while (t.queue.length < queueSize(t.facilities.factory)) {
      const way = wayFor(null, true);
      const part = pickPart(l, t, plan, way, true);
      if (!part || t.money < partCost(t.car[part].level, way) || !go({ do: 'queue', part, approach: way, lean: lean(part) })) break;
    }
    // The longer line. It is started, and paid for, by the game's own code like any other.
    while (l.phase === 'racing' && t.queue.length < (plan.queue ?? 0)) {
      const way = wayFor(null, true);
      const part = pickPart(l, t, plan, way, true);
      if (!part || t.money < partCost(t.car[part].level, way)) break;
      t.queue.push({ part, approach: way, lean: lean(part) });
    }
  };
}

// ── Other habits ───────────────────────────────────────────────────────────

/** The best driver the till can pay, if better than the weaker one in a seat. */
function buyStar(keep: number) {
  return (l: League, t: TeamState, now: number): void => {
    if (l.step !== 0 || t.drivers.length >= 4) return;
    const [a, b] = seatDrivers(t);
    const weak = overall(a) < overall(b) ? a : b;
    const best = l.market.filter((m) => m.person.kind === 'driver' && m.seller !== t.key && m.price <= t.money - keep && overall(m.person) >= overall(weak) + 2)
      .sort((x, y) => overall((y.person as typeof a)) - overall((x.person as typeof a)))[0];
    if (best && act(l, t.key, { do: 'buy', listing: best.id }, now).ok) act(l, t.key, { do: 'seat', seat: t.seats[0] === weak.id ? 0 : 1, driverId: best.person.id }, now);
  };
}
/** Everything at once: the best driver, then every wall the till can pay, without a reserve. */
function spendAll(l: League, t: TeamState, now: number): void {
  buyStar(0)(l, t, now);
  for (const f of FACILITIES.slice().sort((a, b) => t.facilities[a] - t.facilities[b])) if (t.facilities[f] < 5 && t.money >= buildCost(t.facilities[f] + 1)) act(l, t.key, { do: 'build', facility: f }, now);
}
function engineEveryRace(l: League, t: TeamState, now: number): void {
  if (l.step === 0) for (const car of [0, 1] as const) act(l, t.key, { do: 'engine', car }, now);
}
function futureEarly(l: League, t: TeamState, now: number): void {
  act(l, t.key, { do: 'future', approach: 'safe' }, now);
}

const BASE: Habit = { name: '', hours: [], misses: 0, trades: false, ads: false, pays: false, smart: true };
const SMART: Plan = { which: 'gain', way: 'smart' };

const STRATEGIES: Record<string, [string, Plan]> = {
  kisaci: ['Hep en kısa (en düşük parça, Hızlı)', { which: 'low', way: 'bold' }],
  kritikci: ['Hep en kritik (en çok kazandıran, Normal)', { which: 'gain', way: 'normal' }],
  uzuncu: ['Hep en uzun (en yüksek parça, Uzun)', { which: 'high', way: 'safe' }],
  buton: ['Mühendisin önerisi (Normal)', { which: 'app', way: 'normal' }],
  akilli: ['Saate bakan (kritik parça, süreyi girişe göre)', SMART],
};

const GRID: Record<string, [string, Plan]> = Object.fromEntries(
  ([['gain', 'kritik parça'], ['low', 'en düşük parça'], ['high', 'en yüksek parça']] as const).flatMap(([which, a]) =>
    ([['bold', 'Hızlı'], ['normal', 'Normal'], ['safe', 'Uzun']] as const).map(([way, b]) => [`${which}-${way}`, [`${a} + ${b}`, { which, way }] as [string, Plan]])),
);

const OTHER: Record<string, [string, Plan]> = {
  referans: ['Referans: her şeyi yapan, saate bakan oyuncu', SMART],
  riskli: ['Hep Riskli iş', { which: 'gain', way: 'grey' }],
  tek_parca: ['Tek parçaya yüklenen (taban)', { which: 'floor', way: 'smart' }],
  iki_parca: ['İki parçaya yüklenen (taban, güç ünitesi)', { which: 'two', way: 'smart' }],
  gelistirme_yok: ['Hiç parça geliştirmeyen', { which: 'none', way: 'smart' }],
  motor_ihmal: ['Motoru hiç değiştirmeyen', { ...SMART, habit: { never: ['engine'] } }],
  motor_her_yaris: ['Her yarış motor değiştiren', { ...SMART, habit: { before: engineEveryRace, never: ['engine'] } }],
  onarim_yok: ['Hiç onarmayan', { ...SMART, habit: { never: ['repair'] } }],
  antrenman_yok: ['Yarış antrenmanına çıkmayan', { ...SMART, habit: { never: ['practice'] } }],
  calisma_yok: ['Sürücü ve pit çalışması yaptırmayan', { ...SMART, habit: { never: ['train', 'crew'] } }],
  plan_yok: ['Yarış planına dokunmayan', { ...SMART, habit: { never: ['plan'] } }],
  sponsor_yok: ['Sponsor almayan', { ...SMART, habit: { never: ['sponsor'] } }],
  tesis_yok: ['Tesis yapmayan', { ...SMART, habit: { never: ['build'] } }],
  yildiz_surucu: ['Parası yettikçe iyi sürücü alan', { ...SMART, habit: { before: buyStar(1) } }],
  erken_harcayan: ['Bütün parayı başta harcayan (sürücü, tesis)', { ...SMART, habit: { before: spendAll } }],
  biriktiren: ['Parça için 10. yarışa kadar bekleyen', { ...SMART, from: 10 }],
  tuccar: ['Al-sat yapan', { ...SMART, habit: { trades: true } }],
  gelecek_erken: ['4. yarıştan beri gelecek sezona çalışan', { ...SMART, habit: { before: futureEarly } }],
  gelecek_yok: ['Gelecek sezona hiç çalışmayan', { ...SMART, noFuture: true }],
  reklam: ['Reklamla bekleme kısaltan', { ...SMART, habit: { ads: true } }],
  gun_atlayan: ['Her üç günden birini atlayan', { ...SMART, habit: { misses: 0.33 } }],
  yok_3gun: ['7-9. yarışlarda hiç girmeyen', { ...SMART, habit: { away: [7, 9] } }],
  yok_7gun: ['7-13. yarışlarda hiç girmeyen', { ...SMART, habit: { away: [7, 13] } }],
};

/** A spy job takes no bench: what it brings is added to the next job on that part. */
function spyAlways(l: League, t: TeamState, now: number): void {
  if (t.money < 2 || t.jobs.some((j) => j.kind === 'spy')) return;
  const best = Object.values(l.teams).filter((x) => x.key !== t.key).sort((a, b) => carRating(b.car) - carRating(a.car))[0];
  act(l, t.key, { do: 'spy', target: best.key }, now);
}
/** Signs the two cheapest drivers on the market, sells the two the team began with and lives on the difference. */
function sellStars(l: League, t: TeamState, now: number): void {
  if (l.season !== 1 || l.now !== 0 || l.step !== 0) return;
  const own = t.drivers.filter((d) => d.since === 0);
  if (own.length < 2) return;
  for (const m of l.market.filter((x) => x.person.kind === 'driver' && x.seller !== t.key).sort((a, b) => a.price - b.price).slice(0, 4 - t.drivers.length)) act(l, t.key, { do: 'buy', listing: m.id }, now);
  for (const d of own) act(l, t.key, { do: 'quickSale', person: d.id }, now);
}
function testsAtOnce(l: League, t: TeamState, now: number): void {
  if (l.season === 1 && l.now < 2) act(l, t.key, { do: 'test', part: 'floor' }, now);
}
function wallFirst(facility: 'factory' | 'tunnel') {
  return (l: League, t: TeamState, now: number): void => {
    if (t.facilities[facility] < 5 && t.money >= buildCost(t.facilities[facility] + 1) + 1) act(l, t.key, { do: 'build', facility }, now);
  };
}

const EXTRA: Record<string, [string, Plan]> = {
  referans: ['Referans: her şeyi yapan, saate bakan oyuncu', SMART],
  casus: ['Sürekli casus gönderen', { ...SMART, habit: { before: spyAlways } }],
  yildiz_satan: ['Yıldızlarını satıp ucuz sürücüyle koşan', { ...SMART, habit: { before: sellStars } }],
  yon_yok: ['Yönü hep "ikisine de" bırakan', { ...SMART, lean: 'none' }],
  yon_ters: ['Yönü hep pistlerin tersine veren', { ...SMART, lean: 'against' }],
  test_basta: ['Gizli testleri ilk iki yarışta harcayan', { ...SMART, habit: { before: testsAtOnce } }],
  atolye_once: ['Önce atölye (üçüncü mekanik)', { ...SMART, habit: { before: wallFirst('factory') } }],
  tunel_once: ['Önce rüzgâr tüneli', { ...SMART, habit: { before: wallFirst('tunnel') } }],
};

/** Two people in one league, both doing everything and minding the clock: the one who is measured, and the rival in the favourite's seat. */
const DUEL: Record<string, [string, Plan]> = {
  referans: ['İki oyuncu da aynı sıklıkta, aynı akılla', SMART],
};

/** Only the ones who stay away, with their measure stick: the rule for an empty seat is what they test. */
const ABSENT: Record<string, [string, Plan]> = Object.fromEntries(['referans', 'gun_atlayan', 'yok_3gun', 'yok_7gun'].map((k) => [k, OTHER[k]]));

/** The line today holds as many jobs as there are mechanics (two, later three). */
const QUEUE: Record<string, [string, Plan]> = {
  referans: ['Saate bakan, sıra bugünkü gibi', SMART],
  sira4: ['Saate bakan, sıra 4 işlik olsaydı', { ...SMART, queue: 4 }],
  normal: ['Hep Normal, sıra bugünkü gibi', { which: 'gain', way: 'normal' }],
  normal4: ['Hep Normal, sıra 4 işlik olsaydı', { which: 'gain', way: 'normal', queue: 4 }],
};

interface Cell { set: string; team: TeamKey; visits: Visits; key: string; label: string; plan: Plan; seasons: number; rival?: TeamKey }
const SETS: Record<string, { plans: Record<string, [string, Plan]>; teams: TeamKey[]; visits: Visits[]; seasons: number; seeds: number; rival?: TeamKey }> = {
  duel: { plans: DUEL, teams: ['jaguare', 'montclair'], visits: ['one', 'four'], seasons: 2, seeds: 40, rival: 'kestrel' },
  main: { plans: STRATEGIES, teams: ['jaguare', 'montclair', 'kestrel'], visits: ['one', 'four', 'eight'], seasons: 2, seeds: 48 },
  grid: { plans: GRID, teams: ['jaguare', 'montclair', 'kestrel'], visits: ['one', 'four'], seasons: 1, seeds: 40 },
  other: { plans: OTHER, teams: ['jaguare', 'montclair'], visits: ['one', 'four'], seasons: 2, seeds: 32 },
  extra: { plans: EXTRA, teams: ['jaguare', 'montclair', 'kestrel'], visits: ['one', 'four'], seasons: 1, seeds: 32 },
  queue: { plans: QUEUE, teams: ['jaguare', 'montclair', 'kestrel'], visits: ['one', 'four'], seasons: 1, seeds: 32 },
  absent: { plans: ABSENT, teams: ['jaguare', 'montclair'], visits: ['one', 'four'], seasons: 2, seeds: 32 },
};
const cellsOf = (set: string): Cell[] => {
  const s = SETS[set];
  return s.teams.flatMap((team) => s.visits.flatMap((visits) => Object.entries(s.plans).map(([key, [label, plan]]) => ({ set, team, visits, key, label, plan, seasons: s.seasons, rival: s.rival }))));
};

// ── One league, watched ────────────────────────────────────────────────────

export interface Season {
  pos: number; points: number; wins: number; podiums: number;
  /** Place of the car among eleven, mean over the races, after the last one, and after each. */
  speed: number; speedEnd: number; curve: number[];
  /** Seconds a lap behind the fastest car: mean over the races, and after the last one. */
  gap: number; gapEnd: number;
  /** Mean level of the six parts, when the season began and when it ended. */
  from: number; to: number;
  /** Part jobs started by the player, started by the idle mechanics, and drawings for next season. */
  jobs: number; own: number; future: number;
  /** Share of the time the benches stood empty. */
  idle: number;
  parts: number; build: number; rest: number; money: number;
  trust: number; engine: number; drops: number; mech: number; crash: number;
  /** Where the other person in the league ended, when there is one. */
  rival?: number;
  /** The seat was gone when the next season began, and with nobody else there the league closed. */
  closed?: true;
}

function run(cell: Cell, i: number): Season[] {
  const l = league(5000 + i * 131);
  const key = cell.team;
  join(l, key, 'u1', 'Deneme', START);
  // The owner keeps the seat however long the absence; anybody else would lose it after four days.
  l.owner = 'u1';
  const hours = VISITS[cell.visits];
  const habit: Habit = { ...BASE, ...cell.plan.habit, hours: [...hours], develop: develop(cell.plan, hours) };
  const t = l.teams[key];

  const out: Season[] = [];
  const level = () => PARTS.reduce((s, p) => s + t.car[p].level + t.car[p].xp / need(t.car[p].level), 0) / PARTS.length;
  const blank = () => ({ from: level(), jobs: 0, own: 0, future: 0, idle: 0, open: 0, parts: 0, build: 0, rest: 0, trust: [] as number[], engine: [] as number[], drops: 0, mech: 0, crash: 0, wins: 0, podiums: 0 });
  let s = blank();
  const seen = new Set<string>();
  let last = l.at;
  let season = 1;
  let step = l.step;
  let raced = '';

  /** Books the time up to `until` with the benches as they are now. */
  const count = (until: number) => {
    if (l.phase === 'racing' && until > last) {
      const slots = partSlots(t.facilities.factory);
      s.open += slots * (until - last);
      s.idle += Math.max(0, slots - t.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length) * (until - last);
    }
    last = Math.max(last, until);
  };
  const look = () => {
    for (const j of t.jobs) {
      if (seen.has(j.id)) continue;
      seen.add(j.id);
      const cost = j.cost ?? 0;
      if (j.kind === 'part') { if (j.own) s.own++; else s.jobs++; s.parts += cost; }
      else if (j.kind === 'future') { s.future++; s.parts += cost; }
      else if (j.kind === 'build') s.build += cost;
      else s.rest += cost;
    }
    if (l.season !== season) { season = l.season; s = blank(); }
    if (step === 0 && l.step >= 1 && l.race) {
      s.trust.push(trustOf(t.car));
      for (const e of l.race.recipe.entries) if (e.team === key) { s.engine.push(e.engine); if (t.drop[e.car % 2]) s.drops++; }
    }
    step = l.step;
    const race = l.last ? `${l.season}-${l.last.round}` : raced;
    if (race !== raced) {
      raced = race;
      for (const r of l.last!.rows) if (r.team === key) {
        if (r.status === 'mechanical') s.mech++;
        else if (r.status !== 'finished') s.crash++;
        if (r.pos === 1) s.wins++;
        if (r.pos <= 3) s.podiums++;
      }
    }
    if (l.phase === 'break' && out.length < l.season) {
      const all = l.speed!;
      const places: number[] = [];
      const gaps: number[] = [];
      for (let n = 1; n < all[key].length; n++) {
        const mine = all[key][n];
        const every = TEAMS.map((x) => all[x.key][n]);
        places.push(1 + every.filter((x) => x > mine).length);
        gaps.push((Math.max(...every) - mine) * K_CAR * trackOf(l.rounds[n - 1].track).lapSec);
      }
      const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
      const { open, idle, trust, engine, ...rest } = s;
      out.push({
        ...rest, ...(cell.rival ? { rival: standings(l).findIndex((x) => x.key === cell.rival) + 1 } : {}), pos: standings(l).findIndex((x) => x.key === key) + 1, points: t.points, speed: mean(places), speedEnd: places.at(-1)!, curve: places, gap: mean(gaps), gapEnd: gaps.at(-1)!,
        to: level(), idle: idle / Math.max(1, open), money: t.money, trust: mean(trust), engine: mean(engine),
      });
    }
  };

  const seats = [{ team: key as string, habit }];
  if (cell.rival) {
    join(l, cell.rival, 'u2', 'Rakip', START);
    seats.push({ team: cell.rival, habit: { ...BASE, hours: [...hours], develop: develop(SMART, hours) } });
  }

  play(l, seats, undefined, cell.seasons, (league, at) => {
    look();
    for (let guard = 0; guard < 100_000; guard++) {
      const due = nextDue(league);
      if (due > at) break;
      count(due);
      advance(league, due);
      look();
    }
    count(at);
    advance(league, at);
    look();
  });
  // The game drops whoever has not looked in for two days when a new season begins, the owner too.
  if (out.length === cell.seasons - 1 && l.phase === 'closed') out[out.length - 1].closed = true;
  else if (out.length !== cell.seasons) throw new Error(`${cell.team} ${cell.key} seed ${i}: ${out.length} of ${cell.seasons} seasons`);
  return out;
}

// ── Running and telling ────────────────────────────────────────────────────

export interface Result { cell: number; seed: number; seasons: Season[] }

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const se = (a: number[]) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1) / Math.max(1, a.length)); };
const f = (x: number, n = 1) => x.toFixed(n).padStart(n ? 5 : 4);

function tell(cells: Cell[], results: Result[]): void {
  const of = (cell: number) => results.filter((r) => r.cell === cell).sort((a, b) => a.seed - b.seed);
  const groups = [...new Set(cells.map((c) => `${c.team} ${c.visits}`))];
  for (const g of groups) {
    const mine = cells.map((c, i) => ({ c, i })).filter((x) => `${x.c.team} ${x.c.visits}` === g);
    const { team, visits } = mine[0].c;
    // The measure stick of every group: the player who does everything and minds the clock.
    const ref = mine.find((x) => x.c.key === 'akilli' || x.c.key === 'referans') ?? mine[0];
    const base = of(ref.i);
    console.log(`\n## ${TEAMS.find((x) => x.key === team)!.short}, ${VISITS_LABEL[visits]} (${base.length} lig)`);
    console.log('strateji'.padEnd(46) + ' sıra  fark±     puan şamp% ilk3% galib. aracSıra turFarkı(sn) seviye  iş  kendi gelecek boş%  parça tesis kalan  güven motor ceza arıza kaza | 2.sezon sıra puan');
    for (const { c, i } of mine) {
      const rows = of(i);
      const one = (k: keyof Season, at = 0) => rows.filter((r) => r.seasons[at]).map((r) => r.seasons[at][k] as number);
      const diff = rows.map((r, n) => r.seasons[0].pos - base[n].seasons[0].pos);
      const lost = rows.filter((r) => r.seasons[0].closed).length;
      const two = c.seasons > 1 ? `${f(mean(one('pos', 1)))} ${f(mean(one('points', 1)), 0)}${lost ? `  koltuğu giden lig %${Math.round((100 * lost) / rows.length)}` : ''}` : '';
      console.log([
        c.label.padEnd(46), f(mean(one('pos'))), i === ref.i ? '    ref  ' : `${diff.length && mean(diff) >= 0 ? '+' : ''}${mean(diff).toFixed(1)}±${se(diff).toFixed(1)}`.padStart(9), f(mean(one('points')), 0), f(100 * mean(one('pos').map((p) => (p === 1 ? 1 : 0))), 0), f(100 * mean(one('pos').map((p) => (p <= 3 ? 1 : 0))), 0), f(mean(one('wins'))), f(mean(one('speed'))),` ${f(mean(one('gap')), 2)}/${f(mean(one('gapEnd')), 2)}`,
        f(mean(one('from'))) + '>' + mean(one('to')).toFixed(1), f(mean(one('jobs')), 0), f(mean(one('own')), 0), f(mean(one('future')), 0), f(100 * mean(one('idle')), 0), f(mean(one('parts')), 0), f(mean(one('build')), 0), f(mean(one('money')), 0), f(mean(one('trust')), 0), f(mean(one('engine')), 0), f(mean(one('drops'))), f(mean(one('mech'))), f(mean(one('crash'))), '|', two,
      ].join(' '));
    }
    if (base[0]?.seasons[0].rival !== undefined) for (const { c, i } of mine) {
      const rows = of(i);
      console.log(rows[0].seasons.map((_, n) => `${n + 1}. sezon: rakip (${TEAMS.find((x) => x.key === c.rival)!.short}) sıra ${f(mean(rows.map((r) => r.seasons[n].rival!)))}, şampiyon %${f(100 * mean(rows.map((r) => (r.seasons[n].rival === 1 ? 1 : 0))), 0)}, onu geçtiğin lig %${f(100 * mean(rows.map((r) => (r.seasons[n].pos < r.seasons[n].rival! ? 1 : 0))), 0)}`).join(' | '));
    }
    // How fast the car came: its place after these races, in the first season.
    const races = [1, 3, 6, 9, 12, 18];
    if (base[0]?.seasons[0].curve) {
      console.log('araç hız sırası, şu yarışlardan sonra:'.padEnd(46) + races.map((n) => String(n).padStart(5)).join(' '));
      for (const { c, i } of mine) console.log(c.label.padEnd(46) + races.map((n) => f(mean(of(i).map((r) => r.seasons[0].curve[Math.min(n, r.seasons[0].curve.length) - 1])))).join(' '));
    }
  }
}

if (process.argv[1]?.endsWith('strategies.ts')) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
  const set = args[0] ?? 'main';
  // The tables again, from a file written with --json.
  if (set === 'show') {
    const saved = JSON.parse(readFileSync(args[1], 'utf8')) as { cells: Cell[]; results: Result[] };
    tell(saved.cells, saved.results);
    process.exit(0);
  }
  if (!SETS[set]) throw new Error(`unknown set ${set}: ${Object.keys(SETS).join(', ')}`);
  const seeds = Number(args[1] ?? SETS[set].seeds);
  const cells = cellsOf(set);
  const share = flag('worker');
  if (share) {
    const [k, n] = share.split('/').map(Number);
    let at = 0;
    for (let seed = 0; seed < seeds; seed++) for (let cell = 0; cell < cells.length; cell++) if (at++ % n === k) process.stdout.write(`${JSON.stringify({ cell, seed, seasons: run(cells[cell], seed) })}\n`);
  } else {
    const t0 = Date.now();
    const workers = Number(flag('workers') ?? Math.max(1, os.availableParallelism() - 3));
    const results: Result[] = [];
    await Promise.all(Array.from({ length: workers }, (_, k) => new Promise<void>((done, fail) => {
      const child = spawn(process.execPath, [...process.execArgv, process.argv[1], set, String(seeds), `--worker=${k}/${workers}`], { stdio: ['ignore', 'pipe', 'inherit'] });
      let rest = '';
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        const lines = (rest + chunk).split('\n');
        rest = lines.pop()!;
        for (const line of lines) if (line) results.push(JSON.parse(line) as Result);
      });
      child.on('close', (code) => (code ? fail(new Error(`worker ${k} stopped with ${code}`)) : done()));
    })));
    const out = flag('json');
    if (out) writeFileSync(out, JSON.stringify({ set, seeds, cells: cells.map(({ plan: _plan, ...c }) => c), results }));
    console.log(`STRATEJİLER: ${set}, ${seeds} tohum, ${cells.length} hücre, ${results.length} koşu, ${Math.round((Date.now() - t0) / 1000)} sn`);
    tell(cells, results);
  }
}
