/** Stand-ins for people, to measure the balance: how often they look in and how well they choose. */
import { act } from '../src/act';
import { AXIS_PARTS, axesOf, MAX_LEVEL, need, partGain } from '../src/car';
import { DAY, HOUR, MIN, SKILL_WEIGHT, buildCost, driverValue, overall, partCost, partSlots, trainGain, wantsEngine } from '../src/economy';
import { leanFor } from '../src/bot';
import { trustOf } from '../src/car';
import { advance, roundNow, seatDrivers, standingOf, standings } from '../src/league';
import { threeIdeas } from '../src/race';
import { trackOf } from '../src/tracks';
import { FACILITIES, PARTS, SKILLS } from '../src/types';
import type { League, TeamState } from '../src/types';

export interface Habit {
  name: string;
  /** Local hours at which this player opens the game. */
  hours: number[];
  /** Skips a whole day this often. */
  misses: number;
  /** Buys low, trains, sells high. */
  trades: boolean;
  /** Uses the ad skips. */
  ads: boolean;
  /** Buys time with Jeton, up to the ceiling. */
  pays: boolean;
  /** Picks the part the next circuits want; otherwise the lowest one. The direction is the app's own suggestion for everybody. */
  smart: boolean;
  // The rest is for measuring one behaviour against another (sim/strategies.ts).
  /** Replaces the choice of what goes on the benches. */
  develop?: (l: League, t: TeamState, now: number) => void;
  /** Runs before the rest of a visit: a habit that spends in its own way. */
  before?: (l: League, t: TeamState, now: number) => void;
  /** Things this player never touches. */
  never?: readonly ('repair' | 'engine' | 'sponsor' | 'practice' | 'plan' | 'build' | 'train' | 'crew')[];
  /** Races of the first season, first and last, around which the game stays closed. */
  away?: [number, number];
}
export const HABITS: Record<string, Habit> = {
  keen: { name: 'Hırslı (4 giriş, akıllı)', hours: [8.3, 13.2, 18.4, 23], misses: 0.02, trades: true, ads: true, pays: false, smart: true },
  payer: { name: 'Hırslı ve ödeyen', hours: [8.3, 13.2, 18.4, 23], misses: 0.02, trades: true, ads: true, pays: true, smart: true },
  normal: { name: 'Normal (2-3 giriş)', hours: [9, 18.5, 22.5], misses: 0.1, trades: false, ads: false, pays: false, smart: true },
  casual: { name: 'Gevşek (1 giriş)', hours: [19], misses: 0.2, trades: false, ads: false, pays: false, smart: false },
};

export function visit(l: League, t: TeamState, h: Habit, now: number): void {
  if (l.phase !== 'racing') {
    act(l, t.key, { do: 'stay', stay: true }, now);
    return;
  }
  if (h.away && l.season === 1 && l.now + 1 >= h.away[0] && l.now + 1 <= h.away[1]) return;
  const go = (c: Parameters<typeof act>[2]) => act(l, t.key, c, now).ok;
  const does = (x: NonNullable<Habit['never']>[number]) => !h.never?.includes(x);
  const left = l.rounds.length - l.now;
  go({ do: 'read' });
  if (t.choice?.pick === null) go({ do: 'choose', pick: ((l.seed + l.now) % 2) as 0 | 1 });
  if (l.vote) go({ do: 'vote', rule: l.vote.options[0] });
  h.before?.(l, t, now);
  if (does('repair') && l.step !== 2) for (const car of [0, 1] as const) if (t.condition[car] < 90) go({ do: 'repair', car });
  if (does('engine') && l.step === 0) {
    const here = trackOf(roundNow(l).track);
    for (const car of [0, 1] as const) if (left > 1 && (t.spares[car] > 0 ? wantsEngine(t.engines[car], t.spares[car], l.rounds.length, left, h.smart && here.demand.straight >= 0.4 ? 45 : 28) : h.smart && t.engines[car] < 24 && here.passing > 0.6)) go({ do: 'engine', car });
  }
  for (const zone of does('sponsor') ? new Set(t.offers.map((o) => o.zone)) : []) {
    const best = t.offers.filter((o) => o.zone === zone).map((o) => {
      const usual = t.history.length ? Math.min(...t.history[t.history.length - 1].pos) : t.expected * 2 - 1;
      const p = o.type === 'points' ? Math.max(0.05, Math.min(0.95, (14 - usual) / 8)) : o.type === 'podium' ? Math.max(0.02, (7 - usual) / 7) : o.type === 'beat' ? 0.5 : 0;
      return { o, s: o.fee + o.bonus * p + o.signing / o.races };
    }).sort((a, b) => b.s - a.s)[0];
    if (best && !t.sponsors[zone]) go({ do: 'sign', offer: best.o.id });
  }
  const round = roundNow(l);
  if (l.step === 0) {
    for (const s of [0, 1, 2] as const) if (does('practice') && now >= round.practice[s] && !t.knowledge.runs.some((x) => x.session === s)) go({ do: 'practice', session: s, program: h.smart && s > 0 && trustOf(t.car) < 58 ? 'parts' : s === 1 ? 'long' : t.knowledge.setup > 80 ? 'parts' : 'setup' });
    const track = trackOf(round.track);
    const [a, b] = seatDrivers(t);
    const ax = axesOf(t.car);
    const ia = threeIdeas(track, ax, a, 0.5);
    const ib = threeIdeas(track, ax, b, 0.5);
    if (does('plan')) go({ do: 'plan', quali: 'normal', drivers: [{ stints: ia[0].stints, pace: 'normal', scPit: true, rain: 'normal' }, { stints: ib[h.smart ? 1 : 0].stints, pace: 'normal', scPit: true, rain: 'normal' }] });
  }
  // Facilities early, when they still pay back.
  if (does('build') && left > 6) {
    const f = FACILITIES.filter((x) => t.facilities[x] < (x === 'pitHall' ? 1 : 4)).sort((x, y) => buildCost(t.facilities[x] + 1) - buildCost(t.facilities[y] + 1))[0];
    if (f && t.money > buildCost(t.facilities[f] + 1) + 5) go({ do: 'build', facility: f });
  }
  if (h.trades && left > 2) {
    const [a, b] = seatDrivers(t);
    const weak = overall(a) < overall(b) ? a : b;
    const buy = l.market.filter((m) => m.person.kind === 'driver' && m.seller !== t.key && m.price < t.money - 4).map((m) => {
      const d = m.person as typeof a;
      return { m, d, s: driverValue(d) * 1.12 - m.price + Math.max(0, overall(d) - overall(weak)) * 0.45 * Math.min(1, left / 8) };
    }).sort((x, y) => y.s - x.s)[0];
    if (buy && buy.s > 0.9 && t.drivers.length < 4 && go({ do: 'buy', listing: buy.m.id }) && overall(buy.d) > overall(weak)) go({ do: 'seat', seat: t.seats[0] === weak.id ? 0 : 1, driverId: buy.d.id });
    const [c, e] = seatDrivers(t);
    for (const d of t.drivers) if (d !== c && d !== e) go({ do: 'list', person: d.id, price: driverValue(d) * 1.18 });
    const staff = l.market.filter((m) => m.person.kind === 'staff' && m.price < Math.min(3.2, t.money * 0.25)).map((m) => ({ m, s: m.person.kind === 'staff' ? m.person.skill - (t.staff[m.person.role]?.skill ?? 20) - m.price * 5 : 0 })).sort((x, y) => y.s - x.s)[0];
    if (staff && staff.s > 14) go({ do: 'buy', listing: staff.m.id });
  }
  for (const d of does('train') ? seatDrivers(t) : []) {
    if (d.energy < 70) continue;
    const k = SKILLS.map((s) => ({ s, g: trainGain(d, s, t.facilities.simulator, t.staff.coach?.skill ?? 0) * SKILL_WEIGHT[s] })).sort((x, y) => y.g - x.g)[0].s;
    go({ do: 'train', driverId: d.id, skill: k });
  }
  if (does('crew')) go({ do: 'crew' });
  if (h.develop) h.develop(l, t, now);
  else develop(l, t, h, now);
  if (h.smart && t.tests > 0 && standingOf(l, t.key) > 1 && left < 9 && t.money > 4) go({ do: 'test', part: 'floor' });
  void MIN;
}

/** What the stand-in puts on its benches when nothing else is asked of it. */
function develop(l: League, t: TeamState, h: Habit, now: number): void {
  const go = (c: Parameters<typeof act>[2]) => act(l, t.key, c, now).ok;
  const left = l.rounds.length - l.now;
  const worth = (p: (typeof PARTS)[number]) => {
    if (!h.smart) return -t.car[p].level;
    let s = 0;
    for (let i = 0; i < 5; i++) if (l.rounds[l.now + i]) s += partGain(p, trackOf(l.rounds[l.now + i].track)) / (1 + i * 0.2);
    return (s + (AXIS_PARTS.reliability[p] ?? 0) * 1.4) / (need(t.car[p].level) * (0.4 + t.car[p].level * 0.05));
  };
  if (h.smart && left <= 3) go({ do: 'future', approach: 'safe' });
  for (let i = 0; i < partSlots(t.facilities.factory); i++) {
    const p = PARTS.filter((x) => t.car[x].level < MAX_LEVEL && !t.jobs.some((j) => j.part === x)).sort((x, y) => worth(y) - worth(x))[0];
    if (p && t.money > partCost(t.car[p].level, 'normal') + 0.4) go({ do: 'part', part: p, approach: h.hours.length === 1 || new Date(now + 3 * HOUR).getUTCHours() >= 22 ? 'safe' : 'normal', lean: leanFor(l, p) });
  }
  if (t.queue.length === 0) for (const p of PARTS.slice().sort((x, y) => worth(y) - worth(x)).slice(0, 2)) if (t.money > 5) go({ do: 'queue', part: p, approach: 'safe', lean: leanFor(l, p) });
}

/** Plays a league to the end of its season (or for `days`), with people in some seats. `step` moves the clock. */
export function play(l: League, seats: { team: string; habit: Habit }[], onDay?: (l: League) => void, seasons = 1, step: (l: League, at: number) => unknown = advance): void {
  const off = l.config.utcOffset * 60_000;
  let day = Math.floor((l.at + off) / DAY) * DAY - off;
  let shown = l.now;
  for (let guard = 0; guard < 90 && !(l.phase !== 'racing' && l.season >= seasons); guard++) {
    const moments = seats.flatMap((s) => (((l.seed + guard * 31 + s.team.length * 7) % 100) / 100 < s.habit.misses ? [] : s.habit.hours.map((h) => ({ at: day + h * HOUR + ((l.seed + s.team.charCodeAt(0)) % 9) * MIN, s })))).sort((a, b) => a.at - b.at);
    for (const m of moments) {
      if (m.at < l.at) continue;
      step(l, m.at);
      const t = l.teams[m.s.team];
      if (t.userId) {
        visit(l, t, m.s.habit, m.at);
        if (m.s.habit.ads || m.s.habit.pays) extra(l, t, m.s.habit, m.at);
      }
    }
    day += DAY;
    step(l, day);
    if (l.now !== shown) {
      shown = l.now;
      onDay?.(l);
    }
  }
}

import { actPaid } from '../src/act';
function extra(l: League, t: TeamState, h: Habit, now: number): void {
  if (l.phase !== 'racing') return;
  for (let i = 0; i < 3; i++) {
    const j = t.jobs.filter((x) => x.kind === 'part').sort((a, b) => a.endsAt - b.endsAt)[0];
    if (!j) return;
    if (h.pays && t.skips < 2) {
      actPaid(l, t.key, { do: 'skip', job: j.id }, now);
      advance(l, now + 1);
      visit(l, t, h, now + 2);
    } else if (h.ads) actPaid(l, t.key, { do: 'adSkip', job: j.id }, now);
  }
}
