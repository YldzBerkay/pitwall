/**
 * What a team can do. People and bots use the same door: a bot has no move
 * that a player lacks, and the server adds nothing but the check of who asks.
 */
import { answerQuestion } from './events';
import { protest } from './scrutiny';
import { answerBid, answerDuel, askDuel, castVote, dealt, dropBid, honest, makeBid, say } from './paddock';
import {
  AD_SKIPS_PER_RACE, AD_SKIP_MS, CREW_HOURS, ENGINE_COST, ENGINE_DROP, ENGINE_HOURS, FUTURE_FROM, VEIL_COST, HOUR, MAX_FACILITY, queueSize, SKIPS_PER_RACE, SPY_COST, SPY_HOURS, PAINT_HOURS, PRACTICE_HOURS, TEST_COST, TEST_HOURS, TRAIN_ENERGY, TRAIN_HOURS, buildCost, buildHours, crewCost, partCost, partHours, partSlots, pay,
  repairCost, repairHours, skipPrice, trainCost, valueOfPerson,
} from './economy';
import { quickPrice } from './market';
import { finishJob, fixSeats, isTeam, lapAt, midOf, personOf, roundNow, sell } from './league';
import { clamp, round2 } from './rng';
import { openZones } from './sponsors';
import { lookOf, validLook } from './teams';
import { trackOf } from './tracks';
import { APPROACHES, FACILITIES, PARTS, SETUP, SKILLS } from './types';
import type { Approach, Compound, DriverPlan, FacilityKey, Job, League, Lean, Look, PaceMode, PartKey, Program, QualiRisk, RuleKey, SetupKey, SkillKey, TeamKey, TeamState, ZoneKey } from './types';
import { MAX_LEVEL } from './car';

export type Command =
  | { do: 'part'; part: PartKey; approach: Approach; lean?: Lean }
  | { do: 'queue'; part: PartKey; approach: Approach; lean?: Lean }
  | { do: 'future'; approach: Approach }
  | { do: 'choose'; pick: 0 | 1 }
  | { do: 'say'; line: string; to?: TeamKey }
  | { do: 'duel'; target: TeamKey }
  | { do: 'duelAnswer'; from: TeamKey; yes: boolean }
  | { do: 'bid'; team: TeamKey; person: string; price: number; give?: string }
  | { do: 'bidAnswer'; id: string; yes: boolean }
  | { do: 'bidDrop'; id: string }
  | { do: 'vote'; rule: RuleKey }
  | { do: 'engine'; car: 0 | 1 }
  | { do: 'veil' }
  | { do: 'protest'; target: TeamKey; part: PartKey }
  | { do: 'unqueue'; index: number }
  | { do: 'train'; driverId: string; skill: SkillKey }
  | { do: 'crew' }
  | { do: 'build'; facility: FacilityKey }
  | { do: 'spy'; target: TeamKey }
  | { do: 'repair'; car: 0 | 1 }
  | { do: 'test'; part: PartKey }
  | { do: 'paint'; look: Look | null }
  | { do: 'practice'; session: 0 | 1 | 2; program: Program }
  | { do: 'setup'; setup: Record<SetupKey, number> }
  | { do: 'advice' }
  | { do: 'plan'; quali: QualiRisk; drivers: [DriverPlan, DriverPlan] }
  | { do: 'sign'; offer: string }
  | { do: 'dropSponsor'; zone: ZoneKey }
  | { do: 'buy'; listing: string }
  | { do: 'list'; person: string; price: number }
  | { do: 'unlist'; listing: string }
  | { do: 'quickSale'; person: string }
  | { do: 'fire'; person: string }
  | { do: 'seat'; seat: 0 | 1; driverId: string }
  | { do: 'call'; car: 0 | 1; compound: Compound }
  | { do: 'pace'; car: 0 | 1; pace: PaceMode }
  | { do: 'hold'; car: 0 | 1 }
  | { do: 'seen'; ids: string[] }
  | { do: 'read' }
  | { do: 'stay'; stay: boolean };

/** Moves that cost the account something; only the server may make them, after it has been paid. */
export type PaidCommand = { do: 'skip'; job: string } | { do: 'adSkip'; job: string } | { do: 'raceAd' };

export type ActError =
  | 'closed' | 'money' | 'slot' | 'max' | 'unknown' | 'busy' | 'energy' | 'injured' | 'early' | 'late' | 'done' | 'invalid' | 'price' | 'full' | 'few' | 'fresh' | 'own' | 'limit' | 'zone' | 'race' | 'fair' | 'queue' | 'soon' | 'pair' | 'back' | 'fair2' | 'hold';
export type ActResult = { ok: true } | { ok: false; error: ActError };

export const ERROR_TEXT: Record<ActError, string> = {
  closed: 'Sezon arasındayız. Yeni sezon başlayınca açılır.', money: 'Bütçen yetmiyor.', slot: 'Tezgâhlar dolu. Biri bitince yenisini başlat.', max: 'En üst seviyede.', unknown: 'Artık burada değil.',
  busy: 'Şu an başka bir işte.', energy: 'Çok yorgun. Bir gün dinlensin.', injured: 'Sakat. İyileşmesini bekle.', early: 'Seans henüz açılmadı.', late: 'Sıralama başladı, artık değiştiremezsin.', done: 'Bu iş bugün yapıldı.',
  pair: 'Bu patronla bu sezon zaten bir sürücü alışverişi yaptın.', back: 'Bu sürücü bu sezon senden gitti, geri dönemez.', fair2: 'İki patron arasında fiyat değere yakın olmalı.', hold: 'Bu ilan yeni. Bir saat sonra senin için de açılır.', soon: 'Telsiz meşgul. Birkaç saniye sonra dene.', invalid: 'Bu seçim geçerli değil.', price: 'Fiyat değerinin yarısı ile bir buçuk katı arasında olmalı.', full: 'Kadroda yer yok. En fazla dört sürücü.', few: 'En az iki sürücün kalmalı.', fresh: 'Yeni aldığın sürücüyü bu yarıştan önce satamazsın.',
  own: 'Bu zaten senin.', limit: 'Bu yarış için hakkın doldu.', zone: 'Bu reklam alanı kapalı. Pazarlama tesisini geliştir.', race: 'Yarış sırasında yapılamaz.', fair: 'Bu ligde bekleme kısaltılmıyor.', queue: 'Sırada yer yok. Atölye büyüyünce daha çok iş bekler.',
};

export const MAX_DRIVERS = 4;
const no = (error: ActError): ActResult => ({ ok: false, error });
const yes: ActResult = { ok: true };

export const jobId = (l: League): string => `j${(l.draws++).toString(36)}`;
const start = (l: League, t: TeamState, now: number, hours: number, job: Omit<Job, 'id' | 'startedAt' | 'endsAt' | 'ads'>): void => {
  t.jobs.push({ id: jobId(l), startedAt: now, endsAt: Math.round(now + hours * HOUR), ads: 0, ...job });
};

/** Work for this weekend: it is ready before qualifying at the latest. A bot's is done at once, nobody watches it. */
const timely = (l: League, t: TeamState, now: number, hours: number, job: Omit<Job, 'id' | 'startedAt' | 'endsAt' | 'ads'>): void => {
  start(l, t, now, Math.min(hours, (roundNow(l).qualiAt - now - 1000) / HOUR), job);
  if (!t.userId) finishJob(l, t, t.jobs[t.jobs.length - 1]);
};

const validStints = (d: DriverPlan, laps: number): boolean =>
  Array.isArray(d.stints) && d.stints.length >= 1 && d.stints.length <= 5 && d.stints.every((s) => ['soft', 'medium', 'hard', 'inter', 'wet'].includes(s.compound) && Number.isInteger(s.laps) && s.laps >= 1) &&
  d.stints.reduce((n, s) => n + s.laps, 0) === laps && ['save', 'normal', 'push'].includes(d.pace) && ['early', 'normal', 'late'].includes(d.rain);

export function act(l: League, key: TeamKey, c: Command, now: number): ActResult {
  const t = l.teams[key];
  if (!t) return no('unknown');
  if (l.phase === 'closed') return no('closed');
  const round = roundNow(l);
  const res = run(l, t, c, now, round.n);
  if (res.ok && t.userId) {
    t.seenAt = now;
    if (!t.activeNow && c.do !== 'seen' && c.do !== 'say') {
      t.activeNow = true;
      t.activeRounds++;
    }
    if (dailyDone(t) && !t.tasks.includes('paid')) {
      t.tasks.push('paid');
      pay(t, now, round.n, 'daily', DAILY_MONEY);
      l.grants.push({ id: `${l.id}-${l.season}-${round.n}-${t.key}-daily`, userId: t.userId, at: now, kind: 'daily', jeton: 0, xp: 15, season: l.season, round: round.n, team: t.key, data: {} });
    }
  }
  return res;
}

/** How many drivers would be left if this one went and everybody on the market were sold tonight. Two have to stay. */
export const staying = (l: Pick<League, 'market'>, t: TeamState, but: string): number => t.drivers.filter((d) => d.id !== but && !l.market.some((m) => m.person.id === d.id)).length;

/** Whatever stands on a bench: this season's parts and next season's car share the room. */
const benches = (t: TeamState): Job[] => t.jobs.filter((j) => j.kind === 'part' || j.kind === 'future');
/** The middle level of the car: what a drawing for next season costs and lasts. */
export const midLevel = (t: Pick<TeamState, 'car'>): number => Math.max(1, Math.round(PARTS.reduce((s, p) => s + t.car[p].level, 0) / PARTS.length));

const task = (t: TeamState, key: string): void => {
  if (!t.tasks.includes(key)) t.tasks.push(key);
};

function run(l: League, t: TeamState, c: Command, now: number, n: number): ActResult {
  if (c.do === 'seen') {
    for (const r of t.results) if (c.ids.includes(r.id)) r.seen = true;
    return yes;
  }
  if (c.do === 'read') {
    task(t, 'read');
    return yes;
  }
  if (c.do === 'stay') {
    t.stay = c.stay === true;
    return yes;
  }
  if (c.do === 'say') return say(l, t, c.line, c.to, now);
  if (l.phase === 'break') return no('closed');
  const round = roundNow(l);

  switch (c.do) {
    case 'part': {
      if (!PARTS.includes(c.part) || !APPROACHES.includes(c.approach) || ![undefined, -1, 0, 1].includes(c.lean)) return no('invalid');
      const jobs = benches(t);
      if (jobs.length >= partSlots(t.facilities.factory)) return no('slot');
      if (jobs.some((j) => j.part === c.part)) return no('busy');
      const { level } = t.car[c.part];
      if (level >= MAX_LEVEL) return no('max');
      const cost = partCost(level, c.approach);
      if (t.money < cost) return no('money');
      pay(t, now, n, 'part', -cost, c.part);
      start(l, t, now, partHours(level, c.approach, t.facilities.factory), { kind: 'part', part: c.part, approach: c.approach, ...(c.lean ? { lean: c.lean } : {}), cost });
      if (++t.started >= 2) task(t, 'parts');
      return yes;
    }
    case 'future': {
      if (!APPROACHES.includes(c.approach)) return no('invalid');
      if (n < FUTURE_FROM) return no('early');
      if (t.jobs.some((j) => j.kind === 'future')) return no('busy');
      if (benches(t).length >= partSlots(t.facilities.factory)) return no('slot');
      const level = midLevel(t);
      const cost = partCost(level, c.approach);
      if (t.money < cost) return no('money');
      pay(t, now, n, 'part', -cost, 'future');
      start(l, t, now, partHours(level, c.approach, t.facilities.factory), { kind: 'future', approach: c.approach, cost });
      if (++t.started >= 2) task(t, 'parts');
      return yes;
    }
    case 'choose': {
      if (c.pick !== 0 && c.pick !== 1) return no('invalid');
      if (!t.choice || t.choice.round !== n) return no('unknown');
      if (!answerQuestion(l, t, c.pick, n, now)) return no('done');
      task(t, 'choice');
      return yes;
    }
    case 'duel': return askDuel(l, t, c.target);
    case 'duelAnswer': return answerDuel(l, t, c.from, c.yes === true);
    case 'bid': return makeBid(l, t, c, now);
    case 'bidAnswer': return answerBid(l, t, c.id, c.yes === true, now);
    case 'bidDrop': return dropBid(l, t, c.id);
    case 'vote': return castVote(l, t, c.rule);
    case 'protest': return protest(l, t, c.target, c.part, now);
    case 'engine': {
      if (c.car !== 0 && c.car !== 1) return no('invalid');
      if (l.step !== 0) return no('late');
      if (t.jobs.some((j) => j.kind === 'engine' && j.car === c.car)) return no('busy');
      if (t.engines[c.car] >= 95) return no('done');
      if (t.money < ENGINE_COST) return no('money');
      pay(t, now, n, 'engine', -ENGINE_COST, String(c.car + 1));
      if (t.spares[c.car] > 0) t.spares[c.car]--;
      else t.drop[c.car] = ENGINE_DROP;
      timely(l, t, now, ENGINE_HOURS, { kind: 'engine', car: c.car, cost: ENGINE_COST });
      return yes;
    }
    case 'veil': {
      if (t.veil >= n) return no('done');
      if (t.money < VEIL_COST) return no('money');
      pay(t, now, n, 'spy', -VEIL_COST, 'perde');
      t.veil = n;
      return yes;
    }
    case 'queue': {
      if (!PARTS.includes(c.part) || !APPROACHES.includes(c.approach) || ![undefined, -1, 0, 1].includes(c.lean)) return no('invalid');
      if (t.queue.length >= queueSize(t.facilities.factory)) return no('queue');
      t.queue.push({ part: c.part, approach: c.approach, ...(c.lean ? { lean: c.lean } : {}) });
      nextInQueue(l, t, now);
      return yes;
    }
    case 'unqueue': {
      if (!t.queue[c.index]) return no('unknown');
      t.queue.splice(c.index, 1);
      return yes;
    }
    case 'train': {
      const d = t.drivers.find((x) => x.id === c.driverId);
      if (!d) return no('unknown');
      if (!SKILLS.includes(c.skill)) return no('invalid');
      if (d.injured) return no('injured');
      if (t.jobs.some((j) => j.kind === 'train' && j.driverId === d.id)) return no('busy');
      if (t.jobs.filter((j) => j.kind === 'train').length >= 2) return no('slot');
      if (d.energy < 30) return no('energy');
      const cost = trainCost(d);
      if (t.money < cost) return no('money');
      pay(t, now, n, 'train', -cost, d.name);
      d.energy -= TRAIN_ENERGY;
      start(l, t, now, TRAIN_HOURS, { kind: 'train', driverId: d.id, skill: c.skill, cost });
      task(t, 'train');
      return yes;
    }
    case 'crew': {
      if (t.jobs.some((j) => j.kind === 'crew')) return no('busy');
      const cost = crewCost(t.crew);
      if (t.money < cost) return no('money');
      pay(t, now, n, 'crew', -cost);
      start(l, t, now, CREW_HOURS, { kind: 'crew', cost });
      task(t, 'train');
      return yes;
    }
    case 'build': {
      if (!FACILITIES.includes(c.facility)) return no('invalid');
      if (t.jobs.some((j) => j.kind === 'build')) return no('busy');
      const to = t.facilities[c.facility] + 1;
      if (to > MAX_FACILITY) return no('max');
      const cost = buildCost(to);
      if (t.money < cost) return no('money');
      pay(t, now, n, 'build', -cost, c.facility);
      start(l, t, now, buildHours(to), { kind: 'build', facility: c.facility, cost });
      return yes;
    }
    case 'spy': {
      if (!isTeam(l, c.target) || c.target === t.key) return no('invalid');
      if (t.jobs.some((j) => j.kind === 'spy')) return no('busy');
      if (t.money < SPY_COST) return no('money');
      pay(t, now, n, 'spy', -SPY_COST, c.target);
      start(l, t, now, SPY_HOURS, { kind: 'spy', target: c.target, cost: SPY_COST });
      return yes;
    }
    case 'repair': {
      if (c.car !== 0 && c.car !== 1) return no('invalid');
      if (t.jobs.some((j) => j.kind === 'repair' && j.car === c.car)) return no('busy');
      if (l.step === 2) return no('race');
      const cond = t.condition[c.car];
      if (cond >= 99) return no('done');
      const cost = repairCost(cond);
      if (t.money < cost) return no('money');
      pay(t, now, n, 'repair', -cost);
      start(l, t, now, repairHours(cond, t.facilities.pitHall, t.staff.chief?.skill ?? 0), { kind: 'repair', car: c.car, cost });
      return yes;
    }
    case 'test': {
      if (!PARTS.includes(c.part)) return no('invalid');
      if (l.step !== 0) return no('late');
      if (t.jobs.some((j) => j.kind === 'test')) return no('busy');
      if (t.tests <= 0) return no('limit');
      if (t.money < TEST_COST) return no('money');
      pay(t, now, n, 'train', -TEST_COST, 'gizli test');
      t.tests--;
      timely(l, t, now, TEST_HOURS, { kind: 'test', part: c.part, cost: TEST_COST });
      return yes;
    }
    case 'paint': {
      if (c.look !== null && !validLook(t.key, c.look)) return no('invalid');
      if (t.jobs.some((j) => j.kind === 'paint')) return no('busy');
      const look = c.look && { primary: c.look.primary, secondary: c.look.secondary, accent: c.look.accent, pattern: c.look.pattern };
      if (JSON.stringify(lookOf(t.key, look)) === JSON.stringify(lookOf(t.key, t.look))) return no('done');
      start(l, t, now, PAINT_HOURS, { kind: 'paint', look, cost: 0 });
      return yes;
    }
    case 'practice': {
      if (l.step !== 0) return no('late');
      if (![0, 1, 2].includes(c.session) || !['setup', 'long', 'parts'].includes(c.program)) return no('invalid');
      if (now < round.practice[c.session]) return no('early');
      if (t.knowledge.runs.some((r) => r.session === c.session) || t.jobs.some((j) => j.kind === 'practice' && j.session === c.session)) return no('done');
      timely(l, t, now, PRACTICE_HOURS, { kind: 'practice', session: c.session, program: c.program, cost: 0 });
      task(t, 'practice');
      return yes;
    }
    case 'setup': {
      if (l.step !== 0) return no('late');
      if (!SETUP.every((s) => Number.isFinite(c.setup?.[s]))) return no('invalid');
      for (const s of SETUP) t.plan.setup[s] = clamp(Math.round(c.setup[s]), 0, 100);
      t.plan.hand = true;
      return yes;
    }
    case 'advice': {
      if (l.step !== 0) return no('late');
      t.plan.hand = false;
      for (const s of SETUP) t.plan.setup[s] = midOf(t.knowledge.bands[s]);
      return yes;
    }
    case 'plan': {
      if (l.step === 2) return no('race');
      const { laps } = trackOf(round.track);
      if (!Array.isArray(c.drivers) || c.drivers.length !== 2 || !c.drivers.every((d) => validStints(d, laps)) || !['safe', 'normal', 'max'].includes(c.quali)) return no('invalid');
      if (l.step === 0) t.plan.quali = c.quali;
      t.plan.drivers = c.drivers.map((d) => ({ stints: d.stints.map((s) => ({ compound: s.compound, laps: s.laps })), pace: d.pace, scPit: d.scPit !== false, rain: d.rain })) as [DriverPlan, DriverPlan];
      t.plan.own = true;
      task(t, 'plan');
      return yes;
    }
    case 'sign': {
      const o = t.offers.find((x) => x.id === c.offer);
      if (!o) return no('unknown');
      if (!openZones(t.facilities.marketing).includes(o.zone)) return no('zone');
      if (t.sponsors[o.zone]) return no('busy');
      t.sponsors[o.zone] = { ...o };
      t.offers = t.offers.filter((x) => x.zone !== o.zone && x.brand !== o.brand);
      pay(t, now, n, 'signing', o.signing, o.brand);
      return yes;
    }
    case 'dropSponsor': {
      const d = t.sponsors[c.zone];
      if (!d) return no('unknown');
      const fine = round2(d.fee * Math.min(2, d.races));
      if (t.money < fine) return no('money');
      pay(t, now, n, 'signing', -fine, d.brand);
      delete t.sponsors[c.zone];
      return yes;
    }
    case 'buy': {
      const m = l.market.find((x) => x.id === c.listing);
      if (!m) return no('unknown');
      if (m.seller === t.key) return no('own');
      if (t.money < m.price) return no('money');
      if (m.person.kind === 'driver' && t.drivers.length >= MAX_DRIVERS) return no('full');
      const seller = m.seller ? l.teams[m.seller] : null;
      const fair = seller ? honest(l, seller, t, m.person.id, m.price / Math.max(0.1, valueOfPerson(personOf(l, m)))) : null;
      if (fair) return no(fair);
      // For an hour a listing belongs to the rest of the paddock: nobody parks a driver for a friend.
      if (seller?.userId && t.userId && now - m.at < HOUR) return no('hold');
      if (seller) dealt(l, seller, t, m.person.id);
      sell(l, m, t, now);
      return yes;
    }
    case 'list': {
      const d = t.drivers.find((x) => x.id === c.person);
      if (!d) return no('unknown');
      if (l.market.some((m) => m.person.id === d.id)) return no('busy');
      if (staying(l, t, d.id) < 2) return no('few');
      if (d.since === n && l.now > 0) return no('fresh');
      const value = valueOfPerson(d);
      if (!(c.price >= value * 0.5 - 0.01 && c.price <= value * 1.5 + 0.01)) return no('price');
      l.market.push({ id: `m${l.draws++}`, person: d, value, price: round2(c.price), seller: t.key, at: now, until: Number.MAX_SAFE_INTEGER });
      return yes;
    }
    case 'quickSale': {
      const d = t.drivers.find((x) => x.id === c.person);
      if (!d) return no('unknown');
      const listed = l.market.findIndex((m) => m.person.id === d.id);
      if (staying(l, t, d.id) < 2) return no('few');
      if (d.since === n && l.now > 0) return no('fresh');
      if (listed >= 0) l.market.splice(listed, 1);
      t.drivers = t.drivers.filter((x) => x !== d);
      t.jobs = t.jobs.filter((j) => j.driverId !== d.id);
      pay(t, now, n, 'sell', quickPrice(d), d.name);
      l.pool.push(d);
      fixSeats(t);
      return yes;
    }
    case 'unlist': {
      const i = l.market.findIndex((m) => m.id === c.listing && m.seller === t.key);
      if (i < 0) return no('unknown');
      l.market.splice(i, 1);
      return yes;
    }
    case 'fire': {
      const role = (Object.keys(t.staff) as (keyof typeof t.staff)[]).find((r) => t.staff[r]!.id === c.person);
      if (role) {
        l.pool.push(t.staff[role]!);
        delete t.staff[role];
        return yes;
      }
      const d = t.drivers.find((x) => x.id === c.person);
      if (!d) return no('unknown');
      if (staying(l, t, d.id) < 2) return no('few');
      l.market = l.market.filter((m) => m.person.id !== d.id);
      t.drivers = t.drivers.filter((x) => x !== d);
      t.jobs = t.jobs.filter((j) => j.driverId !== d.id);
      l.pool.push(d);
      fixSeats(t);
      return yes;
    }
    case 'seat': {
      if (l.step !== 0) return no('late');
      if (c.seat !== 0 && c.seat !== 1) return no('invalid');
      if (!t.drivers.some((d) => d.id === c.driverId)) return no('unknown');
      const other = c.seat === 0 ? 1 : 0;
      if (t.seats[other] === c.driverId) t.seats = [t.seats[1], t.seats[0]];
      else t.seats[c.seat] = c.driverId;
      return yes;
    }
    case 'call':
    case 'pace':
    case 'hold': {
      if (l.step !== 2 || !l.race) return no('race');
      const lap = lapAt(l, now) + 1;
      if (lap >= l.race.recipe.laps) return no('late');
      const car = l.race.recipe.entries.findIndex((e) => e.team === t.key) + (c.car === 1 ? 1 : 0);
      const mine = l.race.orders.filter((o) => o.car === l.race!.recipe.entries[car].car);
      if (mine.length >= 40) return no('limit');
      const id = l.race.recipe.entries[car].car;
      if (c.do === 'call') {
        if (!['soft', 'medium', 'hard', 'inter', 'wet'].includes(c.compound)) return no('invalid');
        l.race.orders = l.race.orders.filter((o) => !(o.car === id && o.lap === lap && o.kind === 'pit'));
        l.race.orders.push({ lap, car: id, kind: 'pit', compound: c.compound, at: now });
      } else if (c.do === 'pace') {
        if (!['save', 'normal', 'push'].includes(c.pace)) return no('invalid');
        l.race.orders = l.race.orders.filter((o) => !(o.car === id && o.lap === lap && o.kind === 'pace'));
        l.race.orders.push({ lap, car: id, kind: 'pace', pace: c.pace, at: now });
      } else l.race.orders.push({ lap, car: id, kind: 'cancel', at: now });
      return yes;
    }
  }
  return no('invalid');
}

/** Starts the next waiting job as soon as a bench and the money for it are there. */
export function nextInQueue(l: League, t: TeamState, at: number): void {
  while (t.queue.length) {
    const i = t.queue.findIndex((q) => !t.jobs.some((j) => j.part === q.part));
    if (i < 0) return;
    const [q] = t.queue.splice(i, 1);
    const res = run(l, t, { do: 'part', ...q }, at, roundNow(l).n);
    // A part that has reached the top falls out of the line; what only waits for a bench or for money keeps its place.
    if (res.ok || res.error === 'max' || res.error === 'invalid') continue;
    t.queue.splice(i, 0, q);
    return;
  }
}

export const canSkip = (l: League, t: TeamState, job: string, now: number, ad: boolean): ActResult & { price?: number } => {
  const j = t.jobs.find((x) => x.id === job);
  if (!j || j.endsAt <= now) return no('unknown');
  if (l.config.fair && !ad) return no('fair');
  if (ad ? t.adSkips >= AD_SKIPS_PER_RACE : t.skips >= SKIPS_PER_RACE) return no('limit');
  return { ok: true, price: ad ? 0 : skipPrice(j, now) };
};

export function actPaid(l: League, key: TeamKey, c: PaidCommand, now: number): ActResult {
  const t = l.teams[key];
  if (!t || l.phase !== 'racing') return no('closed');
  t.seenAt = now;
  if (c.do === 'raceAd') {
    if (t.raceAd <= 0) return no('done');
    pay(t, now, roundNow(l).n, 'ad', t.raceAd);
    t.raceAd = 0;
    return yes;
  }
  const ad = c.do === 'adSkip';
  const can = canSkip(l, t, c.job, now, ad);
  if (!can.ok) return can;
  const j = t.jobs.find((x) => x.id === c.job)!;
  if (ad) {
    j.endsAt = Math.max(now, j.endsAt - AD_SKIP_MS);
    j.ads++;
    t.adSkips++;
  } else {
    j.endsAt = now;
    t.skips++;
  }
  return yes;
}

/** Today's small list. All of it done pays a little money once, and keeps the streak of the account. */
export const TASKS = [
  { key: 'read', label: 'Bülteni oku' },
  { key: 'choice', label: 'Garajdaki soruyu cevapla' },
  { key: 'parts', label: 'İki parça işi başlat' },
  { key: 'train', label: 'Sürücünü çalıştır' },
  { key: 'practice', label: 'Antrenmana çık' },
  { key: 'plan', label: 'Yarış planını onayla' },
] as const;
export const DAILY_MONEY = 0.8;
export const dailyDone = (t: TeamState): boolean => TASKS.every((x) => t.tasks.includes(x.key));
