/**
 * The managers nobody plays.
 *
 * A bot looks in a few times a day, like a person would, and makes its moves
 * through `act`. It weighs what a move brings on the next circuits against
 * what it costs; `botSkill` blurs that judgement and `bot` (its style) bends it.
 */
import { HEAD_START } from './market';
import { AXIS_PARTS, LEAN_CARE, MAX_LEVEL, axesOf, leanWish, need, partGain, partWorth as worthOn, trustOf } from './car';
import {
  ENGINE_COST, wantsEngine, FUTURE_FROM, HOUR, MAX_FACILITY, SKILL_WEIGHT, buildCost, driverValue, overall, partCost, partHours, partSlots, prizeOf, repairCost, trainGain, valueOfPerson,
} from './economy';
import { act, MAX_DRIVERS } from './act';
import { botSuspects } from './scrutiny';
import { roundNow, seatDrivers, standingOf, standings } from './league';
import { clamp, gauss, mix, rng, round2 } from './rng';
import type { Rand } from './rng';
import { lapWetness, strategies } from './race';
import { teamInfo } from './teams';
import { trackOf } from './tracks';
import { FACILITIES, PARTS, SETUP, SKILLS } from './types';
import type { Approach, DriverPlan, FacilityKey, League, Lean, PartKey, SetupKey, SponsorDeal, TeamState } from './types';

/** How often a bot looks in per waking hour, and at night. */
const WAKE = 0.065;
const WAKE_SKILL = 0.125;
const NIGHT = 0.015;

const roundsLeft = (l: League): number => l.rounds.length - l.now;

/** Some years go well and some do not: the same team is not the same rival every season. */
export const seasonForm = (l: Pick<League, 'seed' | 'season'>, t: Pick<TeamState, 'key'>): number => 0.68 + rng(mix(l.seed, 'form', l.season, t.key))() * 0.72;
/** Whoever can still catch the leader works like it. */
function heat(l: League, t: TeamState): number {
  if (l.now < 4) return 1;
  const table = standings(l);
  const top = table[0].points;
  const place = table.indexOf(t);
  return place > 0 && place <= 4 && top - t.points <= 14 + roundsLeft(l) * 14 ? 1.4 : 1;
}

/** What one more level of a part is worth over the next races; near races count more. */
function partWorth(l: League, part: PartKey): number {
  let sum = 0;
  let weight = 0;
  for (let i = 0; i < 5; i++) {
    const r = l.rounds[l.now + i];
    if (!r) break;
    const w = 1 / (1 + i * 0.25);
    const track = trackOf(r.track);
    sum += w * (partGain(part, track) + (AXIS_PARTS.tyre[part] ?? 0) * track.wear * 0.7 + (AXIS_PARTS.reliability[part] ?? 0) * 0.55);
    weight += w;
  }
  return sum / Math.max(weight, 0.01);
}

/** The character the next five circuits want from a part; a dull bot sometimes does not look. */
export function leanFor(l: League, part: PartKey, look = 5): Lean {
  const wish = leanWish(part, l.rounds.slice(l.now, l.now + look).map((x) => trackOf(x.track)));
  return wish > LEAN_CARE ? 1 : wish < -LEAN_CARE ? -1 : 0;
}

/** Does this team put a bench aside for next season? The end of the season, a goal out of reach and a title that is safe all speak for it. */
function thinksAhead(l: League, t: TeamState, r: Rand): boolean {
  const n = l.now + 1;
  if (n < FUTURE_FROM || t.jobs.some((j) => j.kind === 'future')) return false;
  const left = roundsLeft(l);
  const place = standingOf(l, t.key);
  if (left <= 2) return r() < 0.9;
  if (left <= 5) return r() < 0.5;
  if (n < l.rounds.length / 2) return false;
  const lost = place > t.goal + 2;
  return r() < (lost ? 0.3 : t.bot === 'steady' || t.bot === 'builder' ? 0.14 : 0.07);
}

function parts(l: League, t: TeamState, r: Rand, at: number, late: boolean): void {
  const slots = partSlots(t.facilities.factory);
  if (thinksAhead(l, t, r) && t.money > 3) act(l, t.key, { do: 'future', approach: r() < 0.5 ? 'safe' : 'normal' }, at);
  for (let guard = 0; guard < slots; guard++) {
    const busy = t.jobs.filter((j) => j.kind === 'part' || j.kind === 'future');
    if (busy.length >= slots) return;
    const behind = standingOf(l, t.key) - t.goal;
    const scored = PARTS.filter((p) => t.car[p].level < MAX_LEVEL && !busy.some((j) => j.part === p)).map((p) => {
      const { level } = t.car[p];
      const spy = (t.spyBonus[p] ?? 0) / 100;
      return { p, s: (partWorth(l, p) * (1 + spy)) / (0.35 + partHours(level, 'normal', 0) * 0.14 + partCost(level, 'normal') * 0.5) / need(level) * 100 * (1 + gauss(r) * 0.22 * (1.25 - t.botSkill)) };
    }).sort((a, b) => b.s - a.s);
    if (!scored[0]) return;
    const reserve = roundsLeft(l) > 3 ? 1.6 : 0.3;
    const { p } = scored[0];
    const approach: Approach = late && r() < 0.35 + t.botSkill * 0.5 ? 'safe' : t.bot === 'racer' && behind > 0 ? (r() < 0.6 ? 'bold' : 'normal') : t.bot === 'steady' || behind < -1 ? (r() < 0.5 ? 'safe' : 'normal') : r() < 0.2 ? 'bold' : r() < 0.25 ? 'safe' : 'normal';
    if (t.money - partCost(t.car[p].level, approach) < reserve) return;
    // The gambler steps on the line now and then when the goal slips away.
    const way: Approach = t.bot === 'racer' && behind > 0 && !t.grey.length && r() < 0.15 ? 'grey' : approach;
    if (!act(l, t.key, { do: 'part', part: p, approach: way, lean: r() < 0.35 + t.botSkill * 0.6 ? leanFor(l, p) : 0 }, at).ok) return;
  }
}

function people(l: League, t: TeamState, r: Rand, at: number): void {
  const [a, b] = seatDrivers(t);
  const bench = t.drivers.filter((d) => d !== a && d !== b);
  for (const d of [...bench, b, a]) {
    if (d.injured || t.jobs.some((j) => j.driverId === d.id) || d.energy < (bench.includes(d) ? 45 : 74)) continue;
    const best = SKILLS.map((k) => ({ k, s: trainGain(d, k, t.facilities.simulator, t.staff.coach?.skill ?? 0) * SKILL_WEIGHT[k] * (1 + gauss(r) * 0.2) })).sort((x, y) => y.s - x.s)[0];
    if (best.s > 0.03 && t.money > 2) act(l, t.key, { do: 'train', driverId: d.id, skill: best.k }, at);
  }
  if (t.money > 2.5 && t.crew < 92 && r() < 0.7) act(l, t.key, { do: 'crew' }, at);
}

/** A tired engine goes out where the straights are long; with none left on the shelf, only where the places can be won back. */
function engines(l: League, t: TeamState, at: number): void {
  if (l.step !== 0 || t.money < ENGINE_COST + 0.5) return;
  const track = trackOf(roundNow(l).track);
  const left = roundsLeft(l);
  for (const car of [0, 1] as const) {
    const h = t.engines[car];
    if (left <= 1 && h > 12) continue;
    if (t.spares[car] > 0 ? wantsEngine(h, t.spares[car], l.rounds.length, left + 1, track.demand.straight >= 0.4 ? 46 : 30) : h < 24 && track.passing >= 0.6) act(l, t.key, { do: 'engine', car }, at);
  }
}

function repairs(l: League, t: TeamState, at: number): void {
  for (const car of [0, 1] as const) if (t.condition[car] < 88 && t.money > repairCost(t.condition[car]) + 0.2) act(l, t.key, { do: 'repair', car }, at);
}

function build(l: League, t: TeamState, r: Rand, at: number): void {
  if (t.jobs.some((j) => j.kind === 'build')) return;
  const left = roundsLeft(l);
  const use: Record<FacilityKey, number> = { tunnel: 1.15, factory: 1, simulator: t.bot === 'talent' ? 0.9 : 0.45, pitHall: 0.35, marketing: 0.95 };
  const best = FACILITIES.filter((f) => t.facilities[f] < MAX_FACILITY).map((f) => {
    const cost = buildCost(t.facilities[f] + 1);
    const back = f === 'marketing' ? left * 0.62 : left * 0.42 * use[f];
    return { f, cost, s: (back / cost) * (1 + gauss(r) * 0.25 * (1.2 - t.botSkill)) };
  }).sort((x, y) => y.s - x.s)[0];
  // Money that lies about is worth nothing in the winter: the fuller the till, the sooner a wall goes up.
  const patience = (t.bot === 'builder' ? 0.8 : 1.05) * (t.money > 26 ? 0.3 : t.money > 15 ? 0.6 : 1);
  if (best && left > 2 && best.s > patience && t.money > best.cost + 3.5) act(l, t.key, { do: 'build', facility: best.f }, at);
}

/** What a deal should bring over its life, given where this team usually finishes. */
function dealWorth(t: TeamState, d: SponsorDeal, standing: number): number {
  const last = t.history.slice(-4).map((h) => Math.min(...h.pos));
  const usual = last.length ? last.reduce((s, x) => s + x, 0) / last.length : standing * 2 - 1;
  const chance = d.type === 'points' ? clamp((14 - usual) / 8, 0.05, 0.95) : d.type === 'podium' ? clamp((7 - usual) / 7, 0.02, 0.85) : d.type === 'beat' ? 0.5 : 0;
  return d.fee + d.bonus * chance + d.signing / d.races;
}

function sponsors(l: League, t: TeamState, r: Rand, at: number): void {
  const standing = l.now < 2 ? t.expected : standingOf(l, t.key);
  const zones = new Set(t.offers.map((o) => o.zone));
  for (const zone of zones) {
    if (t.sponsors[zone]) continue;
    const best = t.offers.filter((o) => o.zone === zone).map((o) => ({ o, s: dealWorth(t, o, standing) * (1 + gauss(r) * 0.12 * (1.3 - t.botSkill)) })).sort((x, y) => y.s - x.s)[0];
    if (best) act(l, t.key, { do: 'sign', offer: best.o.id }, at);
  }
}

/** Drivers and staff: buys what makes the team better for its money, sells who is left over. */
function market(l: League, t: TeamState, r: Rand, at: number): void {
  const left = roundsLeft(l);
  if (left < 2) return;
  const [a, b] = seatDrivers(t);
  const weaker = overall(a) < overall(b) ? a : b;
  const keep = t.bot === 'trader' ? 3.5 : 5;
  // With a full till a place on the grid is worth more than the money.
  const rich = Math.max(0, Math.min(1, (t.money - 14) / 24));
  const free = t.money - keep;
  const drivers = l.market.filter((m) => m.person.kind === 'driver' && m.seller !== t.key && (m.seller !== null || at - m.at >= HEAD_START)).map((m) => {
    const d = m.person as typeof weaker;
    const better = overall(d) - overall(weaker);
    // A place gained is worth money every race that is left; a young one keeps its price.
    const earns = better * (0.055 + rich * 0.04) * left * (prizeOf(5, false) - prizeOf(12, false)) + (d.potential - overall(d)) * (t.bot === 'talent' ? 0.32 : 0.12);
    const resale = (t.bot === 'trader' ? 0.92 : 0.6) * driverValue(d) + (better > 0 ? 0.35 * driverValue(weaker) : 0);
    return { m, d, better, s: (earns + resale - m.price) * (1 + gauss(r) * 0.2 * (1.3 - t.botSkill)) };
  }).filter((x) => x.s > 0.4 && x.m.price <= free && (x.better >= 2 || (t.bot === 'trader' && x.m.price < driverValue(x.d) * 0.93) || (t.bot === 'talent' && x.d.age <= 22 && x.d.potential >= 84))).sort((x, y) => y.s - x.s);
  if (drivers[0] && t.drivers.length < (t.bot === 'trader' || t.bot === 'talent' ? MAX_DRIVERS : 3) && r() < 0.5 + t.botSkill * 0.3) {
    const { d, better } = drivers[0];
    if (act(l, t.key, { do: 'buy', listing: drivers[0].m.id }, at).ok && better >= 2) act(l, t.key, { do: 'seat', seat: t.seats[0] === weaker.id ? 0 : 1, driverId: d.id }, at);
  }
  const [c, e] = seatDrivers(t);
  for (const d of t.drivers) {
    if (d === c || d === e || l.market.some((m) => m.person.id === d.id)) continue;
    const grow = d.age <= 22 && d.potential - overall(d) > 5 && t.bot === 'talent' && left > 6;
    if (!grow || t.drivers.length >= MAX_DRIVERS) act(l, t.key, { do: 'list', person: d.id, price: round2(driverValue(d) * (1.02 + r() * (t.bot === 'trader' ? 0.24 : 0.14))) }, at);
  }
  // A listed driver nobody wants gets cheaper.
  for (const m of l.market.filter((x) => x.seller === t.key && at - x.at > 26 * HOUR)) {
    m.price = round2(Math.max(m.value * 0.62, m.price * 0.93));
    m.at = at;
  }
  const hire = l.market.filter((m) => m.person.kind === 'staff').map((m) => {
    const s = m.person as Extract<typeof m.person, { kind: 'staff' }>;
    const now = t.staff[s.role]?.skill ?? 22;
    const use = s.role === 'designer' ? 1.3 : s.role === 'engineer' ? 0.8 : s.role === 'coach' ? (t.bot === 'talent' ? 0.9 : 0.45) : 0.5;
    return { m, s: (s.skill - now) * use * left * 0.009 - m.price };
  }).filter((x) => x.s > 0.15 && x.m.price < free * 0.5).sort((x, y) => y.s - x.s)[0];
  if (hire && valueOfPerson(hire.m.person) * 1.35 > hire.m.price) act(l, t.key, { do: 'buy', listing: hire.m.id }, at);
}

function weekend(l: League, t: TeamState, r: Rand, at: number): void {
  if (l.step !== 0) return;
  const round = roundNow(l);
  for (const s of [0, 1, 2] as const) {
    if (at < round.practice[s] || t.knowledge.runs.some((x) => x.session === s)) continue;
    act(l, t.key, { do: 'practice', session: s, program: s > 0 && trustOf(t.car) < 58 ? 'parts' : s === 1 && t.bot !== 'steady' ? 'long' : s === 2 && t.knowledge.setup > 80 ? 'parts' : 'setup' }, at);
  }
  // Two hours before qualifying the plan is written.
  if (t.plan.own || at < round.qualiAt - 2.5 * HOUR) return;
  const track = trackOf(round.track);
  const axes = axesOf(t.car);
  const standing = l.now < 2 ? t.expected : standingOf(l, t.key);
  const plans = seatDrivers(t).map((d, i): DriverPlan => {
    const ideas = strategies(track, axes, d, t.knowledge.tyre / 100);
    // The good ideas are close together; a sharp bot takes one of the best, and splits its two cars.
    const spread = 3 + (1 - t.botSkill) * 14;
    const usable = ideas.filter((x) => x.loss < spread);
    const at2 = i === 1 && usable.length > 1 && r() < 0.55 ? 1 : 0;
    const chosen = usable[Math.min(usable.length - 1, at2 + (r() < (1 - t.botSkill) * 0.8 ? 1 : 0))];
    const wet = round.rainChance > 0.55;
    return { stints: chosen.stints, pace: t.bot === 'racer' && r() < 0.35 && track.wear < 0.6 ? 'push' : track.wear > 0.75 && r() < 0.3 ? 'save' : 'normal', scPit: r() < 0.55 + t.botSkill * 0.4, rain: wet ? (r() < 0.5 ? 'early' : 'normal') : r() < 0.25 ? 'late' : 'normal' };
  }) as [DriverPlan, DriverPlan];
  const quali = track.passing < 0.35 || t.bot === 'racer' ? (r() < 0.55 ? 'max' : 'normal') : standing <= 3 && r() < 0.4 ? 'safe' : 'normal';
  const setup = {} as Record<SetupKey, number>;
  for (const k of SETUP) setup[k] = clamp(Math.round((t.knowledge.bands[k][0] + t.knowledge.bands[k][1]) / 2 + gauss(r) * 5 * (1 - t.botSkill)), 0, 100);
  act(l, t.key, { do: 'setup', setup }, at);
  act(l, t.key, { do: 'plan', quali, drivers: plans }, at);
}

/** A bot that wants a driver from somebody who is really playing says so, with a fair price. */
function courting(l: League, t: TeamState, r: Rand, at: number): void {
  if (l.step !== 0 || roundsLeft(l) < 4 || r() > 0.05 || l.bids.some((b) => b.from === t.key)) return;
  const [a, b] = seatDrivers(t);
  const weak = Math.min(overall(a), overall(b));
  // Whoever has only two drivers cannot sell one: to them the offer is a swap, their driver for ours and the difference in money.
  const ours = t.drivers.filter((d) => !d.injured && !l.market.some((m) => m.person.id === d.id)).sort((x, y) => overall(x) - overall(y))[0];
  const swap = Object.values(l.teams).filter((x) => x.userId && x.drivers.length === 2).flatMap((x) => x.drivers.map((d) => ({ x, d })))
    .filter(({ d }) => ours && !d.injured && overall(d) > overall(ours) && overall(d) <= overall(ours) + 9)
    .map(({ x, d }) => ({ x, d, price: round2(driverValue(d) * (1.12 + r() * 0.26) - driverValue(ours)) })).filter((q) => q.price >= 0 && q.price < t.money - 3).sort((p, q) => overall(q.d) - overall(p.d))[0];
  if (swap) return void act(l, t.key, { do: 'bid', team: swap.x.key, person: swap.d.id, price: swap.price, give: ours.id }, at);
  if (t.drivers.length >= MAX_DRIVERS) return;
  const wish = Object.values(l.teams).filter((x) => x.userId && x.drivers.length > 2).flatMap((x) => x.drivers.map((d) => ({ x, d }))).filter(({ d }) => overall(d) >= weak + 2 && !d.injured)
    .map(({ x, d }) => ({ x, d, price: round2(driverValue(d) * (1.08 + r() * 0.24)) })).filter((q) => q.price < t.money - 5).sort((p, q) => overall(q.d) - overall(p.d))[0];
  if (wish) act(l, t.key, { do: 'bid', team: wish.x.key, person: wish.d.id, price: wish.price }, at);
}

/** A bot that likes a fight sometimes looks into the garage of the team just ahead. */
function spying(l: League, t: TeamState, r: Rand, at: number): void {
  if (t.bot !== 'racer' && t.bot !== 'trader') return;
  if (t.money < 6 || r() > 0.06) return;
  const place = standingOf(l, t.key);
  const ahead = Object.values(l.teams).find((x) => standingOf(l, x.key) === place - 1);
  if (ahead) act(l, t.key, { do: 'spy', target: ahead.key }, at);
}

export function botTurn(l: League, t: TeamState, at: number): void {
  const r = rng(mix(l.seed, 'bot', t.key, Math.floor(at / HOUR)));
  const hour = (Math.floor((at + l.config.utcOffset * 60_000) / HOUR) % 24 + 24) % 24;
  const round = roundNow(l);
  // Before bed the long jobs go on the benches, as any careful boss would do.
  const late = hour >= 20;
  const soon = l.step === 0 && round.qualiAt - at < 2.6 * HOUR;
  // Big teams have more people at work.
  const awake = hour >= 8 ? (WAKE + WAKE_SKILL * t.botSkill) * (1.5 - t.expected * 0.055) * seasonForm(l, t) * heat(l, t) : NIGHT;
  if (!soon && r() > awake) return;
  if (t.choice && t.choice.pick === null && t.choice.round === l.now + 1) act(l, t.key, { do: 'choose', pick: r() < 0.5 ? 0 : 1 }, at);
  repairs(l, t, at);
  engines(l, t, at);
  sponsors(l, t, r, at);
  parts(l, t, r, at, late);
  people(l, t, r, at);
  build(l, t, r, at);
  if (r() < 0.45) market(l, t, r, at);
  spying(l, t, r, at);
  courting(l, t, r, at);
  botSuspects(l, t, at);
  if (t.grey.length && t.veil < l.now + 1 && t.money > 6 && r() < 0.08) act(l, t.key, { do: 'veil' }, at);
  weekend(l, t, r, at);
}

/** For a player who has been away: repairs, a safe job now and then, an ordinary sponsor. No surprises on the return. */
export function assistantTurn(l: League, t: TeamState, at: number): void {
  const seen = t.seenAt;
  const active = t.activeNow;
  const rounds = t.activeRounds;
  const r = rng(mix(l.seed, 'assistant', t.key, Math.floor(at / HOUR)));
  if (r() < 0.12) {
    repairs(l, t, at);
    for (const car of [0, 1] as const) if (l.step === 0 && t.spares[car] > 0 && t.engines[car] < 25) act(l, t.key, { do: 'engine', car }, at);
    for (const o of t.offers.filter((x) => x.type === 'fixed')) if (!t.sponsors[o.zone]) act(l, t.key, { do: 'sign', offer: o.id }, at);
  }
  // None of this counts as the player having been here.
  Object.assign(t, { seenAt: seen, activeNow: active, activeRounds: rounds, tasks: [] });
}

/** After this long without a look, the mechanics no longer wait for an order. */
export const ALONE = 10 * HOUR;
/** Idle mechanics give themselves something useful: one job at a time, never with the last of the money. Whoever looks in often decides better. */
export function keepBusy(l: League, t: TeamState, at: number): void {
  if (l.phase !== 'racing' || t.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length >= partSlots(t.facilities.factory)) return;
  if (rng(mix(l.seed, 'busy', t.key, Math.floor(at / HOUR)))() > 0.13) return;
  const next = l.rounds.slice(l.now, l.now + 5).map((x) => trackOf(x.track));
  const best = PARTS.filter((p) => t.car[p].level < MAX_LEVEL && !t.jobs.some((j) => j.part === p)).sort((a, b) => worthOn(t.car, b, next) - worthOn(t.car, a, next))[0];
  if (!best || t.money < partCost(t.car[best].level, 'normal') + 3) return;
  const { seenAt, activeNow, activeRounds, started, tasks } = t;
  if (act(l, t.key, { do: 'part', part: best, approach: 'normal', lean: leanFor(l, best) }, at).ok) t.jobs.find((j) => j.kind === 'part' && j.part === best)!.own = true;
  Object.assign(t, { seenAt, activeNow, activeRounds, started, tasks });
}

/** What the rest of the paddock says about a bot, for the team page. */
export const BOT_LABEL: Record<TeamState['bot'], string> = {
  builder: 'Arabayı geliştirir', trader: 'Çok transfer yapar', racer: 'Risk alır', talent: 'Genç sürücü yetiştirir', steady: 'Risk almaz',
};
export const botName = (key: string): string => `${teamInfo(key).short} yönetimi`;
export { lapWetness };
