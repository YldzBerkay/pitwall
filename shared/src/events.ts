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
  { key: 'foto', who: 'any', title: 'Sponsor çekim istiyor', text: '{d} yarım gün stüdyoda olacak. Para iyi, uyku az.', answers: [
    { label: 'Gitsin', hint: '+0,60 M, yorulur', effect: { money: 0.6, energy: -10 }, done: 'Fotoğraflar güzel çıktı. {d} biraz yorgun.' }, { label: 'Dinlensin', hint: 'enerjisi artar', effect: { energy: 8 }, done: '{d} teşekkür etti ve erkenden yattı.' }] },
  { key: 'aile', who: 'tired', title: '{d} eve gitmek istiyor', text: 'Bir günlüğüne ailesini görmek istiyor. Simülatör programı boş kalır.', answers: [
    { label: 'İzin ver', hint: 'enerji ve moral artar', effect: { energy: 14, form: 5 }, done: '{d} gülerek döndü.' }, { label: 'Önce simülatör', hint: 'lastik bilgisi artar, morali düşer', effect: { tyre: 20, form: -5 }, done: 'Veriler güzel. {d} ise pek konuşmuyor.' }] },
  { key: 'delege', title: 'Teknik delege tabana baktı', text: 'İkinci kez ölçtüler. Kural çizgisine çok yakınız.', answers: [
    { label: 'Payı büyüt', hint: 'sağlamlık artar', effect: { trust: 8 }, done: 'İki milim yukarı aldık. Kimse bir şey diyemez.' }, { label: 'Savun', hint: 'tutarsa 0,70 M, tutmazsa ceza', effect: { money: 0.7 }, done: 'Haklı çıktık, itiraz parası bize kaldı.', risk: { p: 0.4, effect: { money: -0.7 }, done: 'Delege ikna olmadı: 0,70 M ceza.' } }] },
  { key: 'lastikci', title: 'Lastikçi veri takası öneriyor', text: 'Kendi ölçümlerini verirler, bizimkileri isterler.', answers: [
    { label: 'Takas et', hint: 'lastik bilgisi artar, 0,20 M', effect: { tyre: 32, money: -0.2 }, done: 'Hangi hamur kaç tur yaşar, artık biliyoruz.' }, { label: 'Bize yeter', hint: 'ayar bilgisi artar', effect: { setup: 9 }, done: 'Kendi verimize gömüldük, bir şey bulduk.' }] },
  { key: 'gece', by: 'chief', title: 'Ekip bir gece daha çalışmak istiyor', text: 'En zayıf parçada ucu görünen bir fikir var.', answers: [
    { label: 'Çalışsınlar', hint: '+60 gelişim, ekip yorulur', effect: { part: 60, crew: -1.2, trust: -4 }, done: 'Sabah altıda çizim bitti, kahve de.' }, { label: 'Herkes eve', hint: 'pit ekibi ve sağlamlık artar', effect: { crew: 1, trust: 6 }, done: 'Dinlenmiş eller daha az hata yapar.' }] },
  { key: 'yayin', by: 'p1', title: 'Yayın ekibi garajda çekim istiyor', text: 'Bir gün boyunca kablolar, kameralar, sorular.', answers: [
    { label: 'Buyursunlar', hint: '+0,50 M, işler aksar', effect: { money: 0.5, trust: -7 }, done: 'Güzel bir belgesel oldu. Bir kablo bir sensörü kopardı.' }, { label: 'Kapıyı kapat', hint: 'iki sürücünün morali artar', effect: { spirit: 3 }, done: 'Sessiz bir garaj, iyi bir garajdır.' }] },
  { key: 'karting', who: 'any', title: 'Çocuklar {d} ile yarışmak istiyor', text: 'Şehrin karting pisti dolu, herkes imza bekliyor.', answers: [
    { label: 'Gidelim', hint: 'morali çok artar', effect: { form: 8, energy: -5 }, done: '{d} iki tur geride kaldı ve buna bayıldı.' }, { label: 'Başka zaman', hint: 'enerjisi artar', effect: { energy: 6 }, done: 'İmzalı şapkalar gönderdik.' }] },
  { key: 'karbon', title: 'Karbon fiyatı yükseldi', text: 'Tedarikçi zam yaptı. Ucuz olanı da var, ama tanımıyoruz.', answers: [
    { label: 'İyisini al', hint: '−0,45 M, sağlamlık artar', effect: { money: -0.45, trust: 13 }, done: 'Parçalar pırıl pırıl.' }, { label: 'Ucuzunu dene', hint: 'sağlamlık düşebilir', effect: { trust: 2 }, done: 'Şaşırtıcı: ucuzu da iyiymiş.', risk: { p: 0.55, effect: { trust: -15 }, done: 'Presten çatlak ses geldi. Parçalara dikkat.' } }] },
  { key: 'soylenti', by: 'p1', who: 'any', title: '{d} gidiyor mu?', text: 'Padokta dedikodu var: başka takımla yemek yemiş.', answers: [
    { label: 'Yanında dur', hint: '−0,15 M, morali artar', effect: { form: 7, money: -0.15 }, done: 'Basının önünde omzuna elini koydun. Konu kapandı.' }, { label: 'Sus, geçer', hint: 'belki geçer', effect: { form: 3 }, done: 'Üç gün sonra kimse hatırlamadı.', risk: { p: 0.5, effect: { form: -8 }, done: '{d} sessizliğini sessizlikle ödüyor.' } }] },
  { key: 'bulut', title: 'Yerel balıkçı havayı biliyor', text: 'Kırk yıldır yanılmamış. Raporu ucuz.', answers: [
    { label: 'Raporu al', hint: '−0,15 M, ayar bilgisi', effect: { money: -0.15, setup: 15 }, done: 'Rüzgâr öğleden sonra dönecekmiş. Kanadı ona göre kurduk.' }, { label: 'Bulutlara bakarız', hint: 'lastik bilgisi', effect: { tyre: 8 }, done: 'Pisti yürüdük, asfaltı elle yokladık.' }] },
  { key: 'zarf', title: 'İmzasız bir zarf geldi', text: 'İçinde bir çizim var. Kimin olduğu belli değil.', answers: [
    { label: 'Bak', hint: '+80 gelişim, ceza ihtimali', effect: { part: 80 }, done: 'Çizim işe yaradı. Zarfı yaktık.', risk: { p: 0.28, effect: { part: 80, money: -0.8 }, done: 'Çizim işe yaradı ama biri konuştu: 0,80 M ceza.' } }, { label: 'Geri yolla', hint: 'sağlamlık ve moral', effect: { trust: 6, spirit: 3 }, done: 'Ekip bununla gurur duydu.' }] },
  { key: 'klima', by: 'chief', title: 'Fabrikanın kliması bozuldu', text: 'Reçine fırınının yanı kırk derece.', answers: [
    { label: 'Hemen tamir', hint: '−0,30 M', effect: { money: -0.3, trust: 5 }, done: 'Bir saatte serinledik.' }, { label: 'Pencereleri aç', hint: 'ekip yorulur', effect: { crew: -1.3, trust: -3 }, done: 'Herkes tişörtle çalıştı, kimse mutlu değildi.' }] },
  { key: 'taraftar', title: 'Taraftarlar kapıda', text: 'Yüz kişi, davullar, bir pasta.', answers: [
    { label: 'İçeri al', hint: 'moral artar, iş aksar', effect: { spirit: 6, part: -18 }, done: 'Pasta güzeldi. Akşama kadar kimse çalışmadı.' }, { label: 'El salla', hint: 'biraz moral', effect: { spirit: 2 }, done: 'Bir şarkı söyleyip gittiler.' }] },
  { key: 'maraton', who: 'any', title: '{d} simülatörden çıkmıyor', text: 'Gece on bir. "Bir tur daha" diyor.', answers: [
    { label: 'Bırak sürsün', hint: 'ayar bilgisi artar, yorulur', effect: { setup: 18, energy: -12 }, done: 'Sabaha karşı ikide aradığı ayarı buldu.' }, { label: 'Fişi çek', hint: 'enerjisi artar', effect: { energy: 9 }, done: '{d} homurdandı ve uyudu.' }] },
  { key: 'iddia', by: 'chief', title: 'Pit ekibi iddiaya girdi', text: 'İki saniyenin altı. Bijon tabancaları ısındı.', answers: [
    { label: 'Yapın', hint: 'ekip gelişir, parça hırpalanabilir', effect: { crew: 2 }, done: 'Bir virgül doksan dokuz! Bağırış karşı garajdan duyuldu.', risk: { p: 0.3, effect: { crew: 1.4, trust: -10 }, done: 'Süre geldi, bir jant gitti.' } }, { label: 'Kitaba göre', hint: 'ekip biraz gelişir', effect: { crew: 0.7 }, done: 'Elli tekrar, sıfır hata.' }] },
  { key: 'kasa', title: 'Kanat kasası yanlış ülkede', text: 'Yedek kanatlar başka havalimanına inmiş.', answers: [
    { label: 'Özel uçak', hint: '−0,55 M', effect: { money: -0.55, trust: 8 }, done: 'Kasa gece yarısı geldi.' }, { label: 'Eskisiyle idare', hint: 'sağlamlık düşer', effect: { trust: -9 }, done: 'Eski kanadı parlattık. Umarız tutar.' }] },
  { key: 'akademi', who: 'young', title: '{d} için bir koç geldi', text: 'Eski bir şampiyon, bir günlüğüne boş.', answers: [
    { label: 'Tut', hint: '−0,30 M, form artar', effect: { money: -0.3, form: 9 }, done: 'Fren noktalarını konuştular. {d} not aldı.' }, { label: 'Teşekkür et', hint: 'enerjisi artar', effect: { energy: 5 }, done: '{d} kendi yolunu arıyor.' }] },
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

const SIGN: [keyof Effect, string][] = [['part', 'gelişim'], ['trust', 'sağlamlık'], ['form', 'moral'], ['spirit', 'moral'], ['energy', 'enerji'], ['crew', 'pit ekibi'], ['setup', 'ayar bilgisi'], ['tyre', 'lastik bilgisi']];
/** What an answer does, as short signs instead of a sentence: money first, then what goes up or down, then the odds of trouble. */
export function signsOf(a: Answer): { text: string; good: boolean }[] {
  const e = a.effect;
  const out = e.money ? [{ text: `${e.money > 0 ? '+' : ''}${money(e.money)}`, good: e.money > 0 }] : [];
  for (const [k, word] of SIGN) if (e[k]) out.push({ text: k === 'part' ? `${e.part! > 0 ? '+' : '−'}${Math.abs(e.part!)} ${word}` : `${e[k]! > 0 ? '▲' : '▼'} ${word}`, good: e[k]! > 0 });
  if (a.risk) out.push({ text: `%${Math.round(a.risk.p * 100)} ters tepebilir`, good: false });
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
