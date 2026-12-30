/**
 * The question of the day: something small happens in the garage and the
 * manager has to say yes or no. Neither answer is wrong; one costs today and
 * pays tomorrow, the other the other way round. Unanswered it goes away.
 */
import { addXp, prove } from './car';
import { money, pay } from './economy';
import { learnSetup } from './league';
import { ENGINEER, PRESENTERS, WHO } from './people';
import { clamp, mix, rng, round1 } from './rng';
import { PARTS } from './types';
import type { Driver, League, TeamState } from './types';

export interface Effect {
  money?: number;
  /** On the driver of the question. */
  energy?: number;
  form?: number;
  /** On both race drivers. */
  spirit?: number;
  trust?: number;
  /** Knowledge of this weekend. */
  setup?: number;
  tyre?: number;
  crew?: number;
  /** Points for the weakest part. */
  part?: number;
}
export interface Answer { label: string; hint: string; effect: Effect; done: string; /** What may go wrong, and how often. */ risk?: { p: number; effect: Effect; done: string } }
/** `by`: who brings it. The driver it is about, a presenter, the chief mechanic, or the engineer when nothing is said. */
export interface Question { key: string; by?: 'p1' | 'chief'; who?: 'any' | 'young' | 'tired'; title: string; text: string; answers: [Answer, Answer] }

/** `{d}` is the first name of the driver it is about. */
export const QUESTIONS: readonly Question[] = [
  { key: 'foto', who: 'any', title: 'Sponsor fotoğraf çekimi istiyor', text: '{d} yarım gün stüdyoda kalacak.', answers: [
    { label: 'Gitsin', hint: '+0,60 M, yorulur', effect: { money: 0.6, energy: -10 }, done: 'Çekim yapıldı. {d} yoruldu.' }, { label: 'Dinlensin', hint: 'enerjisi artar', effect: { energy: 8 }, done: '{d} dinlendi.' }] },
  { key: 'aile', who: 'tired', title: '{d} bir gün izin istiyor', text: 'Ailesinin yanına gidecek. Simülatör çalışması yapılmaz.', answers: [
    { label: 'İzin ver', hint: 'enerji ve moral artar', effect: { energy: 14, form: 5 }, done: '{d} izinden dinlenmiş döndü.' }, { label: 'İzin verme', hint: 'lastik bilgisi artar, morali düşer', effect: { tyre: 20, form: -5 }, done: '{d} simülatörde çalıştı ama keyfi kaçtı.' }] },
  { key: 'delege', title: 'Denetçiler tabanı ölçtü', text: 'Taban kural sınırına çok yakın.', answers: [
    { label: 'Güvenli ayarla', hint: 'güvenilirlik artar', effect: { trust: 8 }, done: 'Taban iki milim yükseltildi.' }, { label: 'İtiraz et', hint: 'kazanırsan 0,70 M, kaybedersen ceza', effect: { money: 0.7 }, done: 'İtiraz kabul edildi: 0,70 M kazandın.', risk: { p: 0.4, effect: { money: -0.7 }, done: 'İtiraz reddedildi: 0,70 M ceza.' } }] },
  { key: 'lastikci', title: 'Lastik üreticisi veri satıyor', text: 'Hangi hamurun kaç tur dayandığını gösteren ölçümler.', answers: [
    { label: 'Satın al', hint: 'lastik bilgisi artar, −0,20 M', effect: { tyre: 32, money: -0.2 }, done: 'Ölçümler geldi, lastik tahminlerimiz netleşti.' }, { label: 'Kendi verimiz yeter', hint: 'ayar bilgisi artar', effect: { setup: 9 }, done: 'Kendi verimizi inceledik, ayar biraz netleşti.' }] },
  { key: 'gece', by: 'chief', title: 'Ekip gece mesaisi istiyor', text: 'En zayıf parçada bir iyileştirme buldular.', answers: [
    { label: 'Çalışsınlar', hint: 'araba gelişir, ekip yorulur', effect: { part: 60, crew: -1.2, trust: -4 }, done: 'İyileştirme arabaya işlendi. Ekip yorgun.' }, { label: 'Dinlensinler', hint: 'pit ekibi ve güvenilirlik artar', effect: { crew: 1, trust: 6 }, done: 'Ekip dinlendi.' }] },
  { key: 'yayin', by: 'p1', title: 'Yayıncı garajda çekim istiyor', text: 'Bir gün sürecek, işler aksayacak.', answers: [
    { label: 'Kabul et', hint: '+0,50 M, işler aksar', effect: { money: 0.5, trust: -7 }, done: 'Çekim yapıldı. Bu arada bir sensör bozuldu.' }, { label: 'Reddet', hint: 'iki sürücünün morali artar', effect: { spirit: 3 }, done: 'Sürücüler rahat çalıştı.' }] },
  { key: 'karting', who: 'any', title: '{d} karting etkinliğine davetli', text: 'Şehirdeki çocuklarla bir gün geçirecek.', answers: [
    { label: 'Gidelim', hint: 'morali çok artar', effect: { form: 8, energy: -5 }, done: '{d} etkinlikten keyifle döndü.' }, { label: 'Gitmesin', hint: 'enerjisi artar', effect: { energy: 6 }, done: '{d} günü dinlenerek geçirdi.' }] },
  { key: 'karbon', title: 'Karbon fiyatı yükseldi', text: 'Tedarikçi zam yaptı. Daha ucuz bir firma var ama denenmedi.', answers: [
    { label: 'Aynı firma', hint: '−0,45 M, güvenilirlik artar', effect: { money: -0.45, trust: 13 }, done: 'Parçalar her zamanki kalitede.' }, { label: 'Ucuzunu dene', hint: 'güvenilirlik düşebilir', effect: { trust: 2 }, done: 'Ucuz karbon testten geçti.', risk: { p: 0.55, effect: { trust: -15 }, done: 'Bazı parçalarda çatlak çıktı.' } }] },
  { key: 'soylenti', by: 'p1', who: 'any', title: '{d} gidiyor mu?', text: 'Basın, başka bir takımla görüştüğünü yazdı.', answers: [
    { label: 'Açıklama yap', hint: '−0,15 M, morali artar', effect: { form: 7, money: -0.15 }, done: '{d} ile devam ettiğini açıkladın.' }, { label: 'Yorum yapma', hint: 'unutulur ya da morali düşer', effect: { form: 3 }, done: 'Haber unutuldu.', risk: { p: 0.5, effect: { form: -8 }, done: '{d} desteklenmediğini düşünüyor, morali düştü.' } }] },
  { key: 'bulut', title: 'Özel hava raporu satılıyor', text: 'Rüzgâr tahminini saat saat veriyor.', answers: [
    { label: 'Raporu al', hint: '−0,15 M, ayar bilgisi', effect: { money: -0.15, setup: 15 }, done: 'Rapor geldi, kanat ayarı rüzgâra göre yapıldı.' }, { label: 'Gerek yok', hint: 'lastik bilgisi', effect: { tyre: 8 }, done: 'Ekip pisti yürüyerek inceledi.' }] },
  { key: 'zarf', title: 'Rakip takımın çizimi elimize geçti', text: 'Kullanırsak araba gelişir, fark edilirse ceza var.', answers: [
    { label: 'Kullan', hint: 'araba gelişir, ceza riski', effect: { part: 80 }, done: 'Çizim işe yaradı, kimse fark etmedi.', risk: { p: 0.28, effect: { part: 80, money: -0.8 }, done: 'Çizim işe yaradı ama fark edildi: 0,80 M ceza.' } }, { label: 'Geri gönder', hint: 'güvenilirlik ve moral', effect: { trust: 6, spirit: 3 }, done: 'Çizim geri gönderildi. Ekibin morali yükseldi.' }] },
  { key: 'klima', by: 'chief', title: 'Fabrikanın kliması bozuldu', text: 'Ekip sıcakta çalışıyor.', answers: [
    { label: 'Tamir ettir', hint: '−0,30 M', effect: { money: -0.3, trust: 5 }, done: 'Klima çalışıyor.' }, { label: 'Beklesin', hint: 'ekip yorulur', effect: { crew: -1.3, trust: -3 }, done: 'Ekip sıcakta yoruldu.' }] },
  { key: 'taraftar', title: 'Taraftarlar garajı gezmek istiyor', text: 'Yüz kişi kapıda bekliyor.', answers: [
    { label: 'Gezsinler', hint: 'moral artar, araba işi aksar', effect: { spirit: 6, part: -18 }, done: 'Sürücüler mutlu, ama o gün iş yapılamadı.' }, { label: 'Sadece selamla', hint: 'moral biraz artar', effect: { spirit: 2 }, done: 'Taraftarlar memnun ayrıldı.' }] },
  { key: 'maraton', who: 'any', title: '{d} gece simülatörde kalmak istiyor', text: 'Ayar üzerinde çalışacak, uykusuz kalacak.', answers: [
    { label: 'Çalışsın', hint: 'ayar bilgisi artar, yorulur', effect: { setup: 18, energy: -12 }, done: '{d} iyi bir ayar buldu ama yoruldu.' }, { label: 'Uyusun', hint: 'enerjisi artar', effect: { energy: 9 }, done: '{d} dinlendi.' }] },
  { key: 'iddia', by: 'chief', title: 'Pit ekibi rekor denemek istiyor', text: 'Hedef iki saniyenin altında bir pit durağı.', answers: [
    { label: 'Denesinler', hint: 'ekip gelişir, parça zarar görebilir', effect: { crew: 2 }, done: '1,99 saniye! Yeni rekor.', risk: { p: 0.3, effect: { crew: 1.4, trust: -10 }, done: 'Süre iyiydi ama bir jant hasar gördü.' } }, { label: 'Normal çalışma', hint: 'ekip biraz gelişir', effect: { crew: 0.7 }, done: 'Elli durak çalışıldı, hata çıkmadı.' }] },
  { key: 'kasa', title: 'Yedek kanatlar yolda kaldı', text: 'Kargo yanlış havalimanına inmiş.', answers: [
    { label: 'Hızlı kargo', hint: '−0,55 M', effect: { money: -0.55, trust: 8 }, done: 'Kanatlar yarıştan önce geldi.' }, { label: 'Eskisini kullan', hint: 'güvenilirlik düşer', effect: { trust: -9 }, done: 'Eski kanatla yarışacağız.' }] },
  { key: 'akademi', who: 'young', title: '{d} için özel antrenör', text: 'Eski bir şampiyon bir gün ders verebilir.', answers: [
    { label: 'Tut', hint: '−0,30 M, form artar', effect: { money: -0.3, form: 9 }, done: '{d} fren noktalarını çalıştı.' }, { label: 'Gerek yok', hint: 'enerjisi artar', effect: { energy: 5 }, done: '{d} kendi programına devam etti.' }] },
];
const BY = new Map(QUESTIONS.map((q) => [q.key, q]));
export const questionOf = (key: string): Question | null => BY.get(key) ?? null;

/** Who stands at the desk with this question: the face, the name and what they do here. */
export function askerOf(t: Pick<TeamState, 'choice' | 'drivers' | 'seats' | 'staff'>): { face: string; name: string; role: string } {
  const q = t.choice && questionOf(t.choice.key);
  if (q?.by === 'p1') return { face: PRESENTERS.p1.face, name: PRESENTERS.p1.name, role: WHO.p1 };
  const chief = q?.by === 'chief' ? t.staff.chief : undefined;
  if (chief) return { face: chief.face, name: chief.name, role: 'baş mekaniğin' };
  const d = q?.who ? t.drivers.find((x) => x.id === t.choice!.driverId) : undefined;
  return d ? { face: d.face, name: d.name, role: t.seats.includes(d.id) ? 'sürücün' : 'yedek sürücün' } : { face: ENGINEER.face, name: ENGINEER.name, role: WHO.e1 };
}

const SIGN: [keyof Effect, string][] = [['part', 'araba'], ['trust', 'güvenilirlik'], ['form', 'moral'], ['spirit', 'moral'], ['energy', 'enerji'], ['crew', 'pit ekibi'], ['setup', 'ayar bilgisi'], ['tyre', 'lastik bilgisi']];
/** What an answer does, as short signs instead of a sentence: money first, then what goes up or down, then the odds of trouble. */
export function signsOf(a: Answer): { text: string; good: boolean }[] {
  const e = a.effect;
  const out = e.money ? [{ text: `${e.money > 0 ? '+' : ''}${money(e.money)}`, good: e.money > 0 }] : [];
  for (const [k, word] of SIGN) if (e[k]) out.push({ text: `${e[k]! > 0 ? '▲' : '▼'} ${word}`, good: e[k]! > 0 });
  if (a.risk) out.push({ text: `%${Math.round(a.risk.p * 100)} risk`, good: false });
  return out;
}

/** Some questions need a young or a tired driver: with this many left out there is always one that fits. */
const ASK_MEMORY = 11;
/** Lays a new question on the desk; not one of the last days again. */
export function askQuestion(l: League, t: TeamState, round: number, at: number): void {
  const r = rng(mix(l.seed, 'question', l.season, round, t.key));
  const who = (kind: Question['who']): Driver | null => {
    const two = t.drivers.filter((d) => t.seats.includes(d.id));
    const fit = kind === 'young' ? t.drivers.filter((d) => d.age <= 23) : kind === 'tired' ? two.filter((d) => d.energy < 88) : two;
    return fit.length ? fit[Math.floor(r() * fit.length)] : null;
  };
  // A fixed walk through the list from a seat of its own. A question that was passed over comes later, so the last ones are kept in mind.
  const asked = t.asked ?? [];
  const start = mix(l.seed, 'first', t.key, l.season) % QUESTIONS.length;
  for (let i = 0; i < QUESTIONS.length; i++) {
    const q = QUESTIONS[(start + round * 5 + i) % QUESTIONS.length];
    const d = q.who ? who(q.who) : null;
    if ((q.who && !d) || asked.includes(q.key)) continue;
    t.asked = [...asked, q.key].slice(-ASK_MEMORY);
    t.choice = { key: q.key, round, pick: null, at, ...(d ? { driverId: d.id } : {}) };
    return;
  }
}

/** Carries out an answer. */
export function answerQuestion(l: League, t: TeamState, pick: 0 | 1, round: number, at: number): boolean {
  const c = t.choice;
  const q = c && questionOf(c.key);
  if (!c || !q || c.pick !== null) return false;
  const a = q.answers[pick];
  const bad = !!a.risk && rng(mix(l.seed, 'answer', l.season, round, t.key))() < a.risk.p;
  const e = bad ? a.risk!.effect : a.effect;
  Object.assign(c, { pick, bad });
  const d = t.drivers.find((x) => x.id === c.driverId);
  if (e.money) pay(t, at, round, 'event', e.money, q.key);
  if (d && e.energy) d.energy = clamp(d.energy + e.energy, 5, 100);
  if (d && e.form) d.form = clamp(d.form + e.form, 5, 98);
  if (e.spirit) for (const x of t.drivers.filter((y) => t.seats.includes(y.id))) x.form = clamp(x.form + e.spirit, 5, 98);
  if (e.trust) prove(t.car, e.trust);
  if (e.setup) learnSetup(l, t, e.setup);
  if (e.tyre) t.knowledge.tyre = clamp(t.knowledge.tyre + e.tyre, 0, 100);
  if (e.crew) t.crew = round1(clamp(t.crew + e.crew, 1, 99));
  if (e.part) {
    const part = PARTS.slice().sort((x, y) => t.car[x].level - t.car[y].level)[0];
    if (e.part > 0) addXp(t.car, part, e.part);
    else t.car[part].xp = Math.max(0, t.car[part].xp + e.part);
  }
  return true;
}
/** The sentence after the answer. */
export function answerText(c: { key: string; pick: number | null; bad?: boolean }, name: string): string {
  const q = questionOf(c.key);
  if (!q || c.pick === null) return '';
  const a = q.answers[c.pick as 0 | 1];
  return (c.bad && a.risk ? a.risk.done : a.done).replaceAll('{d}', name);
}
