/** Turkish endings for names that arrive at run time: "Calvani'yi", "Brecht'i", "Osei'den". */
const VOWELS: Record<string, 'a' | 'e' | 'ı' | 'i' | 'o' | 'u' | 'ö' | 'ü'> = {
  a: 'a', á: 'a', à: 'a', â: 'a', ã: 'a', e: 'e', é: 'e', è: 'e', ê: 'e', ä: 'e', ı: 'ı', i: 'i', í: 'i', y: 'i', o: 'o', ó: 'o', ô: 'o', å: 'o', ø: 'ö', u: 'u', ú: 'u', ö: 'ö', ü: 'ü',
};
const last = (name: string) => {
  const s = name.toLocaleLowerCase('tr').replace(/[^\p{L}]/gu, '');
  let v: (typeof VOWELS)[string] = 'e';
  for (const c of s) if (VOWELS[c]) v = VOWELS[c];
  const end = s[s.length - 1] ?? 'e';
  // A y after a consonant is a vowel (McCready'nin), after a vowel it closes the word (Kayseri Bey'in).
  const open = end === 'y' ? s.length > 1 && !VOWELS[s[s.length - 2]] : !!VOWELS[end];
  return { v, open, hard: 'fstkçşhpx'.includes(end) };
};
const high = (v: string) => (v === 'a' || v === 'ı' ? 'ı' : v === 'o' || v === 'u' ? 'u' : v === 'ö' || v === 'ü' ? 'ü' : 'i');
const low = (v: string) => (v === 'a' || v === 'ı' || v === 'o' || v === 'u' ? 'a' : 'e');

export type Case = 'i' | 'e' | 'den' | 'de' | 'in' | 'le';
export function ek(name: string, c: Case): string {
  const { v, open, hard } = last(name);
  const h = high(v);
  const l = low(v);
  const end = c === 'i' ? (open ? `y${h}` : h) : c === 'e' ? (open ? `y${l}` : l) : c === 'den' ? `${hard ? 't' : 'd'}${l}n` : c === 'de' ? `${hard ? 't' : 'd'}${l}` : c === 'in' ? (open ? `n${h}n` : `${h}n`) : open ? `yl${l}` : `l${l}`;
  return `${name}'${end}`;
}

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const dayName = (localMs: number): string => DAYS[new Date(localMs).getUTCDay()];

const ORDINAL = ['', 'birinci', 'ikinci', 'üçüncü', 'dördüncü', 'beşinci', 'altıncı', 'yedinci', 'sekizinci', 'dokuzuncu', 'onuncu', 'on birinci'];
export const ordinal = (n: number): string => ORDINAL[n] ?? `${n}.`;
/** "17." and its endings: 17'ye, 3'ten */
export const numEk = (n: number, c: 'e' | 'den'): string => {
  const words = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
  const tens = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
  const word = n % 10 ? words[n % 10] : n % 100 ? tens[(n % 100) / 10] : 'yüz';
  return `${n}'${ek(word, c).split("'")[1]}`;
};

/** "3 sa 20 dk", "45 dk", "1 gün 4 sa" */
export function span(left: number): string {
  const m = Math.max(1, Math.round(left / 60_000));
  const h = Math.floor(m / 60);
  if (h >= 24) return `${Math.floor(h / 24)} gün${h % 24 ? ` ${h % 24} sa` : ''}`;
  return h ? `${h} sa${m % 60 ? ` ${m % 60} dk` : ''}` : `${m} dk`;
}
