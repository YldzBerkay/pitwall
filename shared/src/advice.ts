/** What the engineer would tell the player to do now: one thing, the most useful one. Whatever it proposes must be possible. */
import { MAX_LEVEL, PART_LABEL, trustOf } from './car';
import { overall, partCost, partSlots, repairCost } from './economy';
import { ENGINEER } from './people';
import { teamInfo } from './teams';
import { trackOf } from './tracks';
import { PARTS } from './types';
import type { PartKey } from './types';
import { span } from './tr';
import type { LeagueView } from './view';

export interface Step {
  say: string;
  label: string;
  /** Where the button leads, or the move it makes. */
  to?: string;
  act?: 'stay' | 'repair';
  /** The car a repair is for. */
  car?: 0 | 1;
  /** The part the car page should open on. */
  part?: PartKey;
  /** What it opens on the spot, in the garage. */
  open?: { plan: true } | { session: 0 | 1 | 2 };
}
const low = (s: string) => s.toLocaleLowerCase('tr');

/** The part an empty bench is best filled with: the cheapest one that is not being worked on. */
export function benchPart(me: LeagueView['me']): PartKey | null {
  const open = PARTS.filter((p) => me.car[p].level < MAX_LEVEL && !me.jobs.some((j) => j.part === p) && !me.queue.some((q) => q.part === p));
  return open.sort((a, b) => partCost(me.car[a].level, 'normal') - partCost(me.car[b].level, 'normal'))[0] ?? null;
}

export function nextStep(v: LeagueView, now: number): Step {
  const { me } = v;
  const round = v.rounds[v.round - 1];
  const track = trackOf(round.track);
  const free = partSlots(me.facilities.factory) - me.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length;
  if (v.phase === 'break') return { say: me.stay ? 'Güzel, yeni sezonda da beraberiz. Çizim masası şimdiden dolu.' : 'Sezon bitti, kupa verildi. Aynı garajda bir sezon daha var mısın?', label: 'Törene git', to: '/toren' };
  if (v.step === 2) return { say: now < (v.race?.startAt ?? 0) ? 'Formasyon turu dönülüyor. Kulaklığını tak.' : 'Yarış sürüyor! Pit duvarında yerin hazır.', label: 'Pit duvarına geç', to: '/canli' };
  if (v.step === 1) return { say: 'Izgara belli oldu. Araçlar mühürlü ama stratejiyi hâlâ değiştirebilirsin.', label: 'Izgaraya bak', to: '/yaris' };
  const offer = v.bids.find((b) => b.to === me.key);
  if (offer) return { say: `${teamInfo(offer.from).short} sürücümüz için teklif yolladı. Masanda duruyor.`, label: 'Teklife bak', to: '/kadro' };
  const dare = v.duels.find((d) => d.state === 'asked' && d.b === me.key);
  if (dare) return { say: `${teamInfo(dare.a).short} bize meydan okuyor. Ne diyoruz?`, label: 'Meydan okumaya bak', to: '/lig?tab=paddock' };
  const hurt = me.condition.findIndex((c, i) => c < 72 && me.money >= repairCost(c) && !me.jobs.some((j) => j.kind === 'repair' && j.car === i));
  if (hurt >= 0) return { say: `${hurt + 1}. araç hırpalanmış: ${me.condition[hurt]}/100. Böyle hem yavaş hem kırılgan.`, label: `${hurt + 1}. aracı onar`, act: 'repair', car: hurt as 0 | 1 };
  const left = round.qualiAt - now;
  if (left < 3.2 * 3_600_000 && !me.plan.own) {
    const wet = round.rainChance > 0.45 ? ` Yağmur ihtimali yüzde ${Math.round(round.rainChance * 100)}.` : '';
    return { say: `Sıralamaya ${span(left)} var ve planı daha onaylamadın.${wet}`, label: 'Yarış planına bak', open: { plan: true } };
  }
  const tiredEngine = me.engines.findIndex((h, i) => h < 26 && me.spares[i] > 0);
  if (tiredEngine >= 0) return { say: `${tiredEngine + 1}. aracın motoru yorgun: %${Math.round(me.engines[tiredEngine])}. Rafta yenisi var.`, label: 'Motorlara bak', to: '/arac' };
  const session = round.practice.findIndex((at, i) => now >= at && !me.knowledge.runs.some((r) => r.session === i));
  if (session >= 0) return { say: `${session + 1}. antrenman açık. ${session === 0 ? `${track.name} için ayar aramaya başlayalım.` : trustOf(me.car) < 60 ? 'Yeni parçalar daha yol görmedi, bir parça denemesi iyi olur.' : 'Biraz daha veri işimize yarar.'}`, label: `${session + 1}. seansa çık`, open: { session: session as 0 | 1 | 2 } };
  const next = benchPart(me);
  if (free > 0 && next) {
    if (me.money > partCost(me.car[next].level, 'bold')) return { say: free > 1 ? 'Tezgâhlar boş duruyor. Boş tezgâh, rakibe hediyedir.' : 'Bir tezgâh boş. Oraya da bir iş koyalım.', label: 'Parça işi başlat', to: '/arac', part: next };
  }
  if (!me.plan.own) return { say: `${track.country} için ilk fikirlerim hazır. Bir göz at.`, label: 'Yarış planına bak', open: { plan: true } };
  const tired = me.drivers.find((d) => me.seats.includes(d.id) && d.energy > 80 && !me.jobs.some((j) => j.driverId === d.id) && d.potential > overall(d));
  if (tired && !me.tasks.includes('train')) return { say: `${tired.name.split(' ')[0]} dinç görünüyor. Bugün çalıştırmak için iyi gün.`, label: 'Sürücüyü çalıştır', to: '/kadro' };
  const soon = me.jobs.slice().sort((a, b) => a.endsAt - b.endsAt)[0];
  return { say: soon ? `Her şey yolunda. ${soon.kind === 'part' ? `${PART_LABEL[soon.part!]}` : 'Sıradaki iş'} ${span(soon.endsAt - now)} sonra biter, o zaman uğra.` : 'Her şey yolunda. Akşama yarışta görüşürüz.', label: 'Bülteni oku', to: '/bulten' };
}

/** The moment everything is counting down to. */
export function nextMoment(v: LeagueView, now: number): { label: string; at: number } | null {
  if (v.phase === 'break') return v.nextSeasonAt ? { label: 'Yeni sezona', at: v.nextSeasonAt } : null;
  const r = v.rounds[v.round - 1];
  if (v.step === 0) return { label: 'Sıralamaya', at: r.qualiAt };
  if (v.step === 1 || now < (v.race?.startAt ?? r.raceAt)) return { label: 'Yarışa', at: v.race?.startAt ?? r.raceAt };
  return { label: 'Damalı bayrağa', at: r.endAt - 30_000 };
}
export const ENGINEER_NAME = ENGINEER.name.split(' ')[0];
