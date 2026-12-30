/**
 * Two people at the desk tell the race: Defne (p1) calls what happens, Kerem
 * (p2) says what it means. The lines are chosen by the race's own seed, so
 * everybody in the league hears the same broadcast.
 */
import { COMPOUND_LABEL } from './race';
import { lastName } from './people';
import { mix } from './rng';
import { teamInfo } from './teams';
import { trackOf } from './tracks';
import { ek, numEk } from './tr';
import type { Entry, EventKind, RaceEvent, RaceRecipe } from './types';

export interface Line {
  lap: number;
  by: 'p1' | 'p2';
  text: string;
  /** 3 stops the show, 2 matters, 1 is colour. */
  weight: 1 | 2 | 3;
  kind: EventKind;
  car?: number;
  other?: number;
}

interface Ctx { other2?: string; a: string; b: string; team: string; teamB: string; n: number; v: string; tyre: string; track: string; left: number; lap: number; raw: number; A: (c: Parameters<typeof ek>[1]) => string; B: (c: Parameters<typeof ek>[1]) => string }
type Say = (c: Ctx) => string;

const SAY: Partial<Record<EventKind | 'startWet' | 'passLead' | 'passPoints' | 'passPodium' | 'launchNone' | 'pitWet' | 'finalClose' | 'flagClose' | 'vscDebris' | 'orderPush' | 'orderSave' | 'leadStart', { by: 'p1' | 'p2'; w: 1 | 2 | 3; say: Say[] }>> = {
  start: { by: 'p1', w: 3, say: [
    (c) => `Işıklar söndü ve ${c.track} için start verildi!`,
    (c) => `Beş ışık da söndü! ${c.track} başladı, yirmi iki araç ilk viraja akıyor.`,
    (c) => `Ve gidiyorlar! ${c.track}, ilk viraj, herkes aynı kapıdan geçmek istiyor.`,
  ] },
  startWet: { by: 'p1', w: 3, say: [
    (c) => `Pist ıslak, ışıklar söndü! ${c.track} başlıyor ve kimse önünü göremiyor.`,
    () => 'Start verildi! Su perdesinin içinden yirmi iki araç, ilk viraj tam bir kumar.',
  ] },
  launch: { by: 'p2', w: 2, say: [
    (c) => `Kalkışın galibi ${c.a}. İlk turda ${c.n} sıra birden aldı.`,
    (c) => `Şu kalkışa bak, ${c.a} ${c.n} arabayı geçti! ${c.other2 ?? ''}`.trim(),
    (c) => `${c.A('in')} refleksi müthiş, artı ${c.n} sıra.`,
  ] },
  launchNone: { by: 'p2', w: 1, say: [() => 'Temiz bir ilk tur. Herkes yerini korudu, sabırlı başladılar.', () => 'İlk tur olaysız. Demek ki bugün strateji konuşacak.'] },
  overtake: { by: 'p1', w: 1, say: [
    (c) => `${c.a}, ${c.B('i')} geçti. Şimdi ${c.n}. sırada.`,
    (c) => `Frende geç kaldı ama tuttu! ${c.a} artık ${c.B('in')} önünde.`,
    (c) => `${c.a} içeriden girdi, ${c.b} kapıyı kapatamadı.`,
    (c) => `Düzlükte yan yana... ve ${c.a} geçti! ${c.n}. sıra onun.`,
    (c) => `${c.team} için bir sıra daha. ${c.a}, ${c.B('i')} geride bıraktı.`,
    (c) => `Enerjiyi doğru yere sakladı ${c.a}. ${c.b} karşılık veremedi.`,
    (c) => `${c.a} dışarıdan denedi, dışarıdan geçti. ${c.b} inanamıyor.`,
    (c) => `Lastiği daha taze ${ek(c.a, 'in')}. ${c.b} için yapacak bir şey yok.`,
    (c) => `${c.B('in')} aynasında bir süredir ${c.a} vardı. Artık önünde.`,
    (c) => `Çapraz yaptı ${c.a}, çıkışta hızlandı ve ${c.n}. sırayı aldı.`,
  ] },
  passPoints: { by: 'p1', w: 2, say: [
    (c) => `${c.a} puan bölgesine girdi! ${c.b} dışarıda kaldı.`,
    (c) => `İşte puan! ${c.a}, ${c.B('i')} geçip ilk ona yazıldı.`,
  ] },
  passPodium: { by: 'p1', w: 2, say: [
    (c) => `Podyum el değiştirdi! ${c.a}, ${c.B('i')} geçti ve ${numEk(c.n, 'e')} yerleşti.`,
    (c) => `${c.a} podyumda! ${c.b} ne kadar dirense de olmadı.`,
  ] },
  passLead: { by: 'p1', w: 3, say: [
    (c) => `LİDER DEĞİŞTİ! ${c.a}, ${c.B('i')} geçti!`,
    (c) => `Ve liderlik ${c.A('in')}! ${c.b} artık kovalayan taraf.`,
  ] },
  lead: { by: 'p1', w: 2, say: [(c) => `Yarışın yeni lideri ${c.a}.`, (c) => `Pit duraklarıyla sıralama karıştı, önde şimdi ${c.a} var.`] },
  leadStart: { by: 'p1', w: 2, say: [(c) => `İlk virajdan önde çıkan ${c.a}!`, (c) => `${c.a} kalkışta kapıyı kaptı, ilk turun lideri o.`] },
  pit: { by: 'p1', w: 1, say: [
    (c) => `${c.a} pite girdi. ${c.v} saniyede ${c.tyre} takıldı.`,
    (c) => `${c.team} garajı hazır. ${c.A('e')} ${c.tyre}, duruş ${c.v}.`,
    (c) => `Pit yolunda ${c.a}. ${c.v} saniye, ${c.tyre} ile devam.`,
  ] },
  slowPit: { by: 'p1', w: 2, say: [
    (c) => `Olamaz, tekerlek takılmıyor! ${c.a} pitte ${c.v} saniye bekledi.`,
    (c) => `${c.team} ekibi zorlandı. ${c.v} saniyelik duruş, ${c.a} direksiyonu yumrukluyor.`,
  ] },
  crash: { by: 'p1', w: 3, say: [
    (c) => `${c.a} pist dışında! Aracı bıraktı, sürücü iyi görünüyor.`,
    (c) => `Kaza var! ${c.a} bariyerde. ${c.team} için yarış bitti.`,
    (c) => `Arkayı kaybetti ${c.a}! Duvara yaslandı ve yarış dışı.`,
  ] },
  heavy: { by: 'p1', w: 3, say: [
    (c) => `Çok sert bir kaza! ${c.a} yüksek hızda duvara gitti. Telsizden ses bekliyoruz.`,
    (c) => `Aman! ${c.a} büyük bir kaza yaptı. Sağlık aracı yola çıktı.`,
  ] },
  mechanical: { by: 'p2', w: 2, say: [
    (c) => `${c.A('in')} arabasından duman çıkıyor. Dayanıklılık bugün ${c.team} tarafında değil.`,
    (c) => `${c.a} yavaşladı... ve kenara çekti. Mekanik arıza.`,
    (c) => `Motor sustu. ${c.a} yarış dışı, ${c.team} garajında başlar öne eğik.`,
  ] },
  mistake: { by: 'p2', w: 1, say: [
    (c) => `${c.a} geniş kaldı, ${c.v} saniye gitti.`,
    (c) => `Lastiği kilitledi ${c.a}. Küçük hata, ${c.v} saniyelik fatura.`,
    (c) => `${c.a} çakılın kıyısından döndü. ${c.v} saniye kaybı var, ama devam.`,
    (c) => `Bir anlık dalgınlık. ${c.a} virajı kaçırdı.`,
  ] },
  sc: { by: 'p1', w: 3, say: [
    () => 'Güvenlik aracı pistte! Bütün farklar siliniyor.',
    () => 'Güvenlik aracı çıktı! Pit duvarlarında herkes aynı anda konuşuyor.',
  ] },
  vsc: { by: 'p1', w: 2, say: [() => 'Sanal güvenlik aracı. Herkes yavaşlıyor, pite girmek şimdi daha ucuz.', () => 'Sanal güvenlik aracı devrede. Hesap makineleri çalışıyor.'] },
  vscDebris: { by: 'p1', w: 2, say: [() => 'Pistte parça var, sanal güvenlik aracı devrede.', () => 'Görevliler pistten parça topluyor. Sanal güvenlik aracı.'] },
  red: { by: 'p1', w: 3, say: [() => 'KIRMIZI BAYRAK! Yarış durdu, araçlar pit yoluna alınıyor. Lastik değiştirmek serbest.', () => 'Kırmızı bayrak! Bariyer onarılacak. Duran başlangıçla her şey yeniden.'] },
  green: { by: 'p1', w: 2, say: [() => 'Yeşil bayrak! Yarış yeniden başlıyor.', () => 'Pist açıldı, tam gaz!'] },
  rainStart: { by: 'p2', w: 3, say: [() => 'Yağmur başladı! Geçiş lastiğine ilk giren büyük kazanabilir.', () => 'Damlalar vizörlerde. Şimdi pit duvarının sinirleri sınanacak.'] },
  rainHeavy: { by: 'p2', w: 2, say: [() => 'Bardaktan boşanırcasına yağıyor. Yağmur lastiği zamanı.', () => 'Pistte su birikiyor. Bu şartlarda yağmur ustaları öne çıkar.'] },
  rainStop: { by: 'p2', w: 2, say: [() => 'Yağmur dindi, yarış çizgisi kuruyor. Kuru lastiğe ilk kim cesaret edecek?', () => 'Pist kuruyor. Geçiş lastiği birazdan erimeye başlar.'] },
  cliff: { by: 'p2', w: 1, say: [(c) => `${c.A('in')} lastiği bitti. Her tur bir saniyeye yakın kaybediyor.`, (c) => `${c.a} buz üstünde gibi. O lastik çoktan ömrünü doldurdu.`] },
  fastest: { by: 'p2', w: 1, say: [(c) => `En hızlı tur ${c.A('den')}: ${c.v}.`, (c) => `Mor sektörler! ${c.a} en hızlı turu yaptı.`] },
  battle: { by: 'p2', w: 1, say: [
    (c) => `${c.n}. sıra için ${c.a} birkaç turdur ${c.B('in')} kanadına yapışık.`,
    (c) => `${c.a} geçemiyor. ${c.b} her virajda doğru yerde.`,
    (c) => `Şu mücadeleye bakın: ${c.b} savunuyor, ${c.a} saldırıyor.`,
    (c) => `${c.a} bir sağa bir sola bakıyor. ${c.B('in')} sinirleri çelik gibi.`,
    (c) => `Burada geçmek kolay değil, ${ek(c.a, 'e')} sabır lazım. ${c.b} hata yapmıyor.`,
  ] },
  final: { by: 'p2', w: 2, say: [(c) => `Son dört tur. ${c.a} önde, ${c.b} ${c.v} saniye geride.`, (c) => `Dört tur kaldı ve fark ${c.v} saniye. ${c.a} nefesini tutuyor.`] },
  finalClose: { by: 'p1', w: 3, say: [(c) => `Son dört tur ve fark sadece ${c.v} saniye! ${c.b}, ${c.A('in')} ensesinde!`] },
  flag: { by: 'p1', w: 3, say: [(c) => `DAMALI BAYRAK! ${c.a} kazandı! ${c.team} garajı havaya uçtu.`, (c) => `Ve bitti! ${c.track} birincisi ${c.a}! ${c.b} ${c.v} saniye arkada.`] },
  flagClose: { by: 'p1', w: 3, say: [(c) => `DAMALI BAYRAK! ${c.a} kazandı, ama ne bitiriş! Fark yalnızca ${c.v} saniye!`] },
  orderPush: { by: 'p2', w: 1, say: [(c) => `${c.team} pit duvarından emir geldi: ${c.a} saldırıya geçiyor.`] },
  orderSave: { by: 'p2', w: 1, say: [(c) => `${c.a} temposunu düşürdü. Lastik mi saklıyor?`] },
};

const dec = (x: number, n = 1) => x.toFixed(n).replace('.', ',');
export const lapTime = (s: number): string => {
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(3).padStart(6, '0').replace('.', ',')}`;
};

export function linesOf(recipe: RaceRecipe, events: readonly RaceEvent[]): Line[] {
  const byCar = new Map<number, Entry>(recipe.entries.map((e) => [e.car, e]));
  const track = trackOf(recipe.track);
  const out: Line[] = [];
  let same = 0;
  let lastLap = -1;
  const used = new Map<string, number>();
  events.forEach((e, i) => {
    const a = e.car !== undefined && e.car >= 0 ? byCar.get(e.car) : undefined;
    const b = e.other !== undefined && e.other >= 0 ? byCar.get(e.other) : undefined;
    let key: keyof typeof SAY = e.kind;
    if (e.kind === 'start' && (e.value ?? 0) >= 0.17) key = 'startWet';
    if (e.kind === 'launch' && (e.value ?? 0) < 2) key = 'launchNone';
    if (e.kind === 'overtake') {
      if (e.value === 1) key = 'passLead';
      else if (e.value === 2 || e.value === 3) key = 'passPodium';
      else if (e.value === 10) key = 'passPoints';
    }
    // The pass for the lead has already been told.
    if (e.kind === 'lead' && events.some((x) => x.lap === e.lap && x.kind === 'overtake' && x.value === 1)) return;
    if (e.kind === 'lead' && e.lap === 1) key = 'leadStart';
    if (e.kind === 'final' && (e.value ?? 9) < 1.2) key = 'finalClose';
    if (e.kind === 'flag' && (e.value ?? 9) < 1) key = 'flagClose';
    if (e.kind === 'vsc' && e.car === undefined) key = 'vscDebris';
    if (e.kind === 'order') key = e.text === 'push' ? 'orderPush' : e.text === 'save' ? 'orderSave' : 'stat';
    const say = SAY[key];
    if (!say) return;
    if (e.lap !== lastLap) same = 0;
    lastLap = e.lap;
    if (say.w === 1 && ++same > (e.lap % 3 === 0 ? 2 : 1)) return; // colour must not bury what matters
    const n = lastName(a?.driver.name ?? '');
    const m = lastName(b?.driver.name ?? '');
    const c: Ctx = {
      a: n, b: m, A: (x) => ek(n, x), B: (x) => ek(m, x), team: a ? teamInfo(a.team).short : '', teamB: b ? teamInfo(b.team).short : '', n: e.value ?? 0, raw: e.value ?? 0,
      v: e.kind === 'fastest' ? lapTime(e.value ?? 0) : dec(e.value ?? 0, e.kind === 'flag' || e.kind === 'final' ? ((e.value ?? 9) < 1 ? 2 : 1) : 1), tyre: e.compound ? COMPOUND_LABEL[e.compound].toLocaleLowerCase('tr') + (e.compound === 'inter' || e.compound === 'wet' ? ' lastiği' : ' lastik') : '',
      track: `${track.country} Yarışı`, left: recipe.laps - e.lap, lap: e.lap, other2: b ? `${m} ise kötü kalktı.` : '',
    };
    // Never the same sentence twice in a row: step on from the last one used.
    const n2 = say.say.length;
    const before = used.get(key);
    const at = before === undefined ? mix(recipe.seed, 'say', key) % n2 : n2 < 3 ? (before + 1) % n2 : (before + 1 + (mix(recipe.seed, 'say', e.lap, i) % (n2 - 1))) % n2;
    used.set(key, at);
    const text = say.say[at](c);
    out.push({ lap: e.lap, by: say.by, text, weight: say.w, kind: e.kind, car: e.car, other: e.other });
  });
  return out;
}
