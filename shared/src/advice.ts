/** What the engineer would tell the player to do now: one thing, the most useful one. Whatever it proposes must be possible. */
import { MAX_LEVEL, PART_LABEL, partWorth, trustOf } from './car';
import { MAX_DRIVERS } from './act';
import { ENGINE_COST, wantsEngine, FACILITY_LABEL, HOUR, MAX_FACILITY, ROLE_LABEL, buildCost, crewCost, money, overall, partCost, partSlots, queueSize, repairCost, trainCost } from './economy';
import { seatDrivers } from './league';
import { ENGINEER, lastName } from './people';
import { ZONE, openZones } from './sponsors';
import { teamInfo } from './teams';
import { trackOf } from './tracks';
import { PARTS } from './types';
import type { Driver, FacilityKey, PartKey, Staff } from './types';
import { ek, span } from './tr';
import type { LeagueView } from './view';

export interface Step {
  say: string;
  /** The same in one short line, for the board over the car. */
  brief: string;
  label: string;
  /** Where the button leads, or the move it makes. */
  to?: string;
  act?: 'stay' | 'repair' | 'crew';
  /** The car a repair is for. */
  car?: 0 | 1;
  /** The part the car page should open on. */
  part?: PartKey;
  /** The benches are full: the part waits for the next free one. */
  queue?: true;
  /** What it opens on the spot, in the garage. */
  open?: { plan: true } | { session: 0 | 1 | 2 } | { parcels: true };
}
const low = (s: string) => s.toLocaleLowerCase('tr');
/** What pays back soonest comes first. */
const BUILD_ORDER: readonly FacilityKey[] = ['marketing', 'tunnel', 'factory', 'simulator', 'pitHall'];

/** Has this session been driven, or are the cars out for it right now? */
export const drivenOr = (me: Pick<LeagueView['me'], 'knowledge' | 'jobs'>, session: 0 | 1 | 2): boolean => me.knowledge.runs.some((r) => r.session === session) || me.jobs.some((j) => j.kind === 'practice' && j.session === session);

/** The part an empty bench is best filled with: the one the coming circuits thank most for, among those the till can pay. */
export function benchPart(v: Pick<LeagueView, 'me' | 'rounds' | 'round'>): PartKey | null {
  const { me } = v;
  const next = v.rounds.slice(v.round - 1, v.round + 4).map((r) => trackOf(r.track));
  const open = PARTS.filter((p) => me.car[p].level < MAX_LEVEL && !me.jobs.some((j) => j.part === p) && !me.queue.some((q) => q.part === p));
  const paid = open.filter((p) => me.money >= partCost(me.car[p].level, 'normal'));
  if (paid.length) return paid.sort((a, b) => partWorth(me.car, b, next) - partWorth(me.car, a, next))[0];
  return open.sort((a, b) => partCost(me.car[a].level, 'normal') - partCost(me.car[b].level, 'normal'))[0] ?? null;
}

export function nextStep(v: LeagueView, now: number): Step {
  const { me } = v;
  const round = v.rounds[v.round - 1];
  const track = trackOf(round.track);
  const free = partSlots(me.facilities.factory) - me.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length;
  if (v.phase === 'break') return { say: me.stay ? 'Yeni sezonda da bu takımdasın.' : 'Sezon bitti. Yeni sezonda bu takımda kalacak mısın?', brief: me.stay ? 'Yeni sezonda da bu takımdasın.' : 'Yeni sezonda kalacak mısın?', label: 'Törene git', to: '/toren' };
  if (v.step === 2) return { say: now < (v.race?.startAt ?? 0) ? 'Yarış birazdan başlıyor.' : 'Yarış sürüyor. Pit kararlarını sen ver.', brief: now < (v.race?.startAt ?? 0) ? 'Yarış birazdan başlıyor.' : 'Yarış sürüyor.', label: 'Pit duvarına geç', to: '/canli' };
  const done = me.results.filter((x) => !x.seen);
  if (done.length) {
    if (done.length === 1 && done[0].kind === 'retire') return { say: `${done[0].name} kaskını astı.${done[0].next ? ` Koltuğu artık ${ek(done[0].next, 'in')}.` : ''}`, brief: `${lastName(done[0].name!)} kaskını astı.`, label: 'Haberi aç', open: { parcels: true } };
    const one = done.length === 1 && done[0].kind === 'part' ? PART_LABEL[done[0].part!] : null;
    return { say: one ? `${one} hazır. Arabaya takalım.` : done.length === 1 ? 'Bir iş bitti.' : `${done.length} iş bitti.`, brief: one ? `${one} hazır, arabaya takalım.` : done.length === 1 ? 'Bir iş bitti.' : `${done.length} iş bitti.`, label: done.length === 1 ? 'Biten işi aç' : 'Biten işleri aç', open: { parcels: true } };
  }
  if (v.step === 1) return { say: 'Sıralama bitti. Stratejiyi yarışa kadar değiştirebilirsin.', brief: 'Sıralama bitti. Strateji değişebilir.', label: 'Izgaraya bak', to: '/yaris' };
  const offer = v.bids.find((b) => b.to === me.key);
  if (offer) return { say: `${teamInfo(offer.from).short} sürücün için teklif yaptı.`, brief: `${teamInfo(offer.from).short} sürücüne teklif yaptı.`, label: 'Teklife bak', to: '/kadro' };
  const hurt = me.condition.findIndex((c, i) => c < 72 && me.money >= repairCost(c) && !me.jobs.some((j) => j.kind === 'repair' && j.car === i));
  if (hurt >= 0) return { say: `${hurt + 1}. araç hasarlı: %${me.condition[hurt]}. Onarılmazsa yavaş gider ve bozulabilir.`, brief: `${hurt + 1}. araç hasarlı: %${me.condition[hurt]}.`, label: `${hurt + 1}. aracı onar`, act: 'repair', car: hurt as 0 | 1 };
  const left = round.qualiAt - now;
  if (left < 3.2 * 3_600_000 && !me.plan.own) {
    const wet = round.rainChance > 0.45 ? ` Yağmur ihtimali yüzde ${Math.round(round.rainChance * 100)}.` : '';
    return { say: `Sıralamaya ${span(left)} var, yarış planı hazır değil.${wet}`, brief: wet ? `Plan hazır değil, yağmur ihtimali %${Math.round(round.rainChance * 100)}.` : 'Yarış planı hazır değil.', label: 'Yarış planına bak', open: { plan: true } };
  }
  const session = round.practice.findIndex((at, i) => now >= at && !drivenOr(me, i as 0 | 1 | 2));
  if (session >= 0) return { say: `${session + 1}. antrenman açık. ${session === 0 ? `${track.name} için ayar aramaya başlayalım.` : trustOf(me.car) < 60 ? 'Yeni parçaları deneyelim, arıza riski düşer.' : 'Ayarı biraz daha iyileştirelim.'}`, brief: `${session + 1}. antrenman açık, ${session === 0 ? 'ayar arayalım' : trustOf(me.car) < 60 ? 'parçaları deneyelim' : 'ayarı iyileştirelim'}.`, label: `${session + 1}. antrenmana çık`, open: { session: session as 0 | 1 | 2 } };
  // Money first: an empty place on the car is money that stays away every evening.
  const zone = openZones(me.facilities.marketing).find((z) => !me.sponsors[z] && me.offers.some((o) => o.zone === z));
  if (zone) {
    const best = Math.max(...me.offers.filter((o) => o.zone === zone).map((o) => o.fee));
    return { say: `${ZONE[zone].label} reklam alanı boş. Yarış başına ${money(best)} kazandırır.`, brief: `${ZONE[zone].label} boş: yarış başına ${money(best)}.`, label: 'Reklam al', to: '/sponsor' };
  }
  const next = benchPart(v);
  if (free > 0 && next) {
    if (me.money >= partCost(me.car[next].level, 'normal')) return { say: free > 1 ? 'Mekaniklerin boşta. Bir parça geliştirelim.' : 'Bir mekanik boşta. Bir parça daha geliştirelim.', brief: free > 1 ? 'Mekanikler boşta, parça geliştirelim.' : 'Bir mekanik boşta, parça geliştirelim.', label: 'Arabayı geliştir', to: '/arac', part: next };
  }
  const tiredEngine = me.engines.findIndex((h, i) => wantsEngine(h, me.spares[i], v.rounds.length, v.rounds.length - v.round + 1) && me.money >= ENGINE_COST && !me.jobs.some((j) => j.kind === 'engine' && j.car === i));
  if (tiredEngine >= 0) return { say: `${tiredEngine + 1}. aracın motoru eskidi: %${Math.round(me.engines[tiredEngine])}. Cezasız yeni motor hakkın var.`, brief: `${tiredEngine + 1}. motor eskidi, yenisini takalım.`, label: 'Motor değiştir', to: '/arac?sayfa=motor' };
  if (!me.plan.own) return { say: `${track.country} için strateji önerim hazır.`, brief: `${track.country} için strateji önerim hazır.`, label: 'Yarış planına bak', open: { plan: true } };
  // A bench that ends its work at night stands still until somebody looks in again.
  if (free <= 0 && next && me.queue.length < queueSize(me.facilities.factory) && me.money >= partCost(me.car[next].level, 'safe')) return { say: 'Mekaniklerin çalışıyor. Sıraya bir parça daha eklersen biri bitince başlar.', brief: 'Sıraya bir parça daha ekleyelim.', label: 'Sıraya parça ekle', part: next, queue: true };
  const weak = Math.min(...seatDrivers(me).map(overall));
  const find = me.drivers.length < MAX_DRIVERS ? v.market.filter((m) => m.person.kind === 'driver' && m.seller !== me.key && now - m.at < 6 * HOUR && m.price <= me.money - 4 && overall(m.person) >= weak + 3).sort((a, b) => overall(b.person as Driver) - overall(a.person as Driver))[0] : undefined;
  if (find) return { say: `Pazara ${find.person.name} geldi. Zayıf sürücünden ${overall(find.person as Driver) - weak} puan güçlü, fiyatı ${money(find.price)}.`, brief: `Pazarda ${lastName(find.person.name)}: sürücünden +${overall(find.person as Driver) - weak}.`, label: 'Pazara bak', to: `/pazar?kim=${find.id}` };
  // Whoever stops at the end of the season leaves a seat; money does not survive the winter, a driver does.
  const old = me.drivers.length < 3 && v.round > v.rounds.length * 0.6 ? seatDrivers(me).find((d) => d.last) : undefined;
  const heir = old && v.market.filter((m): m is typeof m & { person: Driver } => m.person.kind === 'driver' && m.seller !== me.key && !m.person.last && m.price <= me.money - 2 && m.person.potential >= overall(old) - 4).sort((a, b) => overall(b.person) + b.person.potential - overall(a.person) - a.person.potential)[0];
  if (old && heir) return { say: `${ek(lastName(old.name), 'in')} son sezonu. Yerine önerim ${heir.person.name}: ${heir.person.age} yaşında, ${money(heir.price)}.`, brief: `${lastName(old.name)} sezon sonunda bırakıyor.`, label: 'Yerini doldur', to: `/pazar?kim=${heir.id}` };
  // What is left over works for tomorrow: in the winter the till is emptied.
  const left2 = v.rounds.length - v.round;
  const wall = left2 > 2 && !me.jobs.some((j) => j.kind === 'build') ? BUILD_ORDER.filter((f) => me.facilities[f] < MAX_FACILITY && me.money >= buildCost(me.facilities[f] + 1) + 4).sort((a, b) => me.facilities[a] - me.facilities[b])[0] : undefined;
  if (wall) return { say: `${FACILITY_LABEL[wall]} için paran yetiyor. Bütçe sezon sonunda sıfırlanır, tesis kalır.`, brief: `${FACILITY_LABEL[wall]} için paran yetiyor.`, label: 'Tesisi yükselt', to: '/tesis' };
  const hire = v.market.filter((m) => m.person.kind === 'staff' && !me.staff[m.person.role] && m.price <= me.money - 4).sort((a, b) => (b.person as Staff).skill - (a.person as Staff).skill)[0];
  if (hire) return { say: `${ROLE_LABEL[(hire.person as Staff).role]} yok. ${hire.person.name} pazarda, fiyatı ${money(hire.price)}.`, brief: `${ROLE_LABEL[(hire.person as Staff).role]} yok, pazardan alalım.`, label: 'Personel al', to: `/pazar?tab=staff&kim=${hire.id}` };
  if (me.crew < 85 && !me.jobs.some((j) => j.kind === 'crew') && me.money >= crewCost(me.crew) + 2) return { say: 'Pit ekibi antrenman yaparsa duraklar kısalır.', brief: 'Pit ekibi antrenman yapsın.', label: 'Pit antrenmanı', act: 'crew' };
  const tired = me.drivers.find((d) => me.seats.includes(d.id) && d.energy > 80 && !d.injured && !me.jobs.some((j) => j.driverId === d.id) && d.potential > overall(d) && me.money >= trainCost(d) + 1);
  if (tired && !me.tasks.includes('train')) return { say: `${tired.name.split(' ')[0]} dinlenmiş, antrenman yapabilir.`, brief: `${tired.name.split(' ')[0]} antrenman yapabilir.`, label: 'Sürücü antrenmanı', to: '/kadro' };
  const soon = me.jobs.slice().sort((a, b) => a.endsAt - b.endsAt)[0];
  return { say: soon ? `Şimdilik yapılacak iş yok. ${soon.kind === 'part' ? `${PART_LABEL[soon.part!]}` : 'Sıradaki iş'} ${span(soon.endsAt - now)} sonra biter.` : 'Yarışa kadar yapılacak iş yok.', brief: soon ? `${soon.kind === 'part' ? PART_LABEL[soon.part!] : 'Sıradaki iş'} ${span(soon.endsAt - now)} sonra biter.` : 'Yarışa kadar iş yok.', label: 'Bülteni oku', to: '/bulten' };
}

/** The moment everything is counting down to. */
export function nextMoment(v: LeagueView, now: number): { label: string; at: number } | null {
  if (v.phase === 'break') return v.nextSeasonAt ? { label: 'Yeni sezona', at: v.nextSeasonAt } : null;
  const r = v.rounds[v.round - 1];
  if (v.step === 0) return { label: 'Sıralamaya', at: r.qualiAt };
  if (v.step === 1 || now < (v.race?.startAt ?? r.raceAt)) return { label: 'Yarışa', at: v.race?.startAt ?? r.raceAt };
  return { label: 'Damalı bayrağa', at: r.endAt - 12_000 };
}
export const ENGINEER_NAME = ENGINEER.name.split(' ')[0];
