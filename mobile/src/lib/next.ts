/** What Selin would tell the player to do now: one thing, the most useful one. */
import { ENGINEER, PART_LABEL, PARTS, overall, partCost, partSlots, teamInfo, trackOf, trustOf } from '@pitwall/shared';
import type { LeagueView } from '@pitwall/shared';
import { span } from '@/ui/time';

export interface Step {
  say: string;
  label: string;
  /** Where the button leads, or the move it makes. */
  to?: string;
  act?: 'stay' | 'repair';
}
const low = (s: string) => s.toLocaleLowerCase('tr');

export function nextStep(v: LeagueView, now: number): Step {
  const { me } = v;
  const round = v.rounds[v.round - 1];
  const track = trackOf(round.track);
  const free = partSlots(me.facilities.factory) - me.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length;
  if (v.phase === 'break') return me.stay ? { say: 'Güzel, yeni sezonda da beraberiz. Çizim masası şimdiden dolu.', label: 'Sezonun hikâyesi', to: '/bulten' } : { say: 'Sezon bitti. Aynı garajda bir sezon daha var mısın?', label: 'Kalıyorum', act: 'stay' };
  if (v.step === 2) return { say: now < (v.race?.startAt ?? 0) ? 'Formasyon turu dönülüyor. Kulaklığını tak.' : 'Yarış sürüyor! Pit duvarında yerin hazır.', label: 'Pit duvarına geç', to: '/canli' };
  if (v.step === 1) return { say: 'Izgara belli oldu. Araçlar mühürlü ama stratejiyi hâlâ değiştirebilirsin.', label: 'Izgaraya bak', to: '/yaris' };
  const offer = v.bids.find((b) => b.to === me.key);
  if (offer) return { say: `${teamInfo(offer.from).short} sürücümüz için teklif yolladı. Masanda duruyor.`, label: 'Teklife bak', to: '/kadro' };
  const dare = v.duels.find((d) => d.state === 'asked' && d.b === me.key);
  if (dare) return { say: `${teamInfo(dare.a).short} bize meydan okuyor. Ne diyoruz?`, label: 'Meydan okumaya bak', to: '/lig?tab=paddock' };
  const hurt = me.condition.findIndex((c, i) => c < 72 && !me.jobs.some((j) => j.kind === 'repair' && j.car === i));
  if (hurt >= 0) return { say: `${hurt + 1}. araç hırpalanmış: ${me.condition[hurt]}/100. Böyle çıkarsak hem yavaş kalır hem yolda bırakır.`, label: 'Onarımı başlat', act: 'repair' };
  const left = round.qualiAt - now;
  if (left < 3.2 * 3_600_000 && !me.plan.own) {
    const wet = round.rainChance > 0.45 ? ` Yağmur ihtimali yüzde ${Math.round(round.rainChance * 100)}.` : '';
    return { say: `Sıralamaya ${span(left)} var ve planı daha onaylamadın.${wet}`, label: 'Yarış planını kur', to: '/yaris' };
  }
  const tiredEngine = me.engines.findIndex((h, i) => h < 26 && me.spares[i] > 0);
  if (tiredEngine >= 0) return { say: `${tiredEngine + 1}. aracın motoru yorgun: %${Math.round(me.engines[tiredEngine])}. Rafta yenisi var.`, label: 'Motorlara bak', to: '/arac' };
  const session = round.practice.findIndex((at, i) => now >= at && !me.knowledge.runs.some((r) => r.session === i));
  if (session >= 0) return { say: `${session + 1}. antrenman açık. ${session === 0 ? `${track.name} için ayar aramaya başlayalım.` : trustOf(me.car) < 60 ? 'Yeni parçalar daha yol görmedi, bir parça denemesi iyi olur.' : 'Biraz daha veri işimize yarar.'}`, label: `${session + 1}. seansa çık`, to: '/yaris' };
  if (free > 0) {
    const cheap = PARTS.reduce((a, b) => (partCost(me.car[a].level, 'normal') < partCost(me.car[b].level, 'normal') ? a : b));
    if (me.money > partCost(me.car[cheap].level, 'bold')) return { say: free > 1 ? 'Tezgâhlar boş duruyor. Boş tezgâh, rakibe hediyedir.' : 'Bir tezgâh boş. Oraya da bir iş koyalım.', label: 'Parça işi başlat', to: '/arac' };
  }
  if (!me.plan.own) return { say: `${track.country} için ilk fikirlerim hazır. Bir göz at.`, label: 'Yarış planını kur', to: '/yaris' };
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
export { low };
