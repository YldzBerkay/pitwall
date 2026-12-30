/** Brands on the car: eight places, four kinds of deal. All brands are invented. */
import type { DealType, SponsorDeal, TeamKey, TeamState, ZoneKey } from './types';
import { ZONES } from './types';
import { between, mix, pick, rng, round2 } from './rng';
import { teamInfo } from './teams';

export interface Brand { key: string; name: string; line: string; bg: string; fg: string; size: 1 | 2 | 3 }
const b = (key: string, name: string, line: string, bg: string, fg: string, size: 1 | 2 | 3): Brand => ({ key, name, line, bg, fg, size });
export const BRANDS: readonly Brand[] = [
  b('orbix', 'ORBIX', 'Uydu internet', '#101A3A', '#8FE3FF', 3), b('petrona', 'Volta Yağ', 'Motor yağı', '#FFD400', '#111111', 3), b('halden', 'HALDEN', 'Kol saati', '#0F3D2E', '#E9D8A6', 3),
  b('nimbus', 'nimbus', 'Bulut bilişim', '#FFFFFF', '#2B59FF', 3), b('kargu', 'KARGU', 'Kargo', '#E4002B', '#FFFFFF', 3), b('meridyen', 'Meridyen', 'Banka', '#0A2540', '#FFFFFF', 3),
  b('zest', 'zest!', 'Enerji içeceği', '#C6F91F', '#0B0B0B', 2), b('torq', 'TORQ', 'El aletleri', '#FF5A00', '#111111', 2), b('lumen', 'Lumen', 'Elektrik', '#111111', '#FFE14D', 2),
  b('pistacho', 'Pistacho', 'Kuruyemiş', '#5B8C3E', '#FFF7E0', 2), b('fenera', 'Fenera', 'Sigorta', '#00558C', '#FFFFFF', 2), b('mavera', 'Mavera', 'Havayolu', '#B5121B', '#FFFFFF', 2),
  b('kodlab', 'kodlab', 'Yazılım', '#1E1E1E', '#6CFFB0', 2), b('ondo', 'ONDO', 'Kulaklık', '#F4F1EA', '#111111', 2),
  b('simitci', 'Simitçi Rıza', 'Fırın zinciri', '#F2B544', '#5A1E0E', 1), b('gazoz', 'Gazoz 1923', 'Gazoz', '#0E7C7B', '#FFFFFF', 1), b('ustam', 'Ustam', 'Oto sanayi', '#FFFFFF', '#C8102E', 1),
  b('patika', 'Patika', 'Ayakkabı', '#3A2E5C', '#FFFFFF', 1), b('demlik', 'Demlik', 'Çay', '#7A1F1F', '#F8E8C8', 1), b('yuzde', 'Yüzde10', 'Alışveriş', '#6A00F4', '#FFFFFF', 1),
];
const BY_KEY = new Map(BRANDS.map((x) => [x.key, x]));
export const brandOf = (key: string): Brand => BY_KEY.get(key) ?? BRANDS[0];

/** `worth`: against the best place on the car. The first three are open from the start; each marketing level opens the next. */
export const ZONE: Record<ZoneKey, { label: string; worth: number }> = {
  sidepod: { label: 'Yan gövde', worth: 1 }, nose: { label: 'Burun', worth: 0.62 }, rearWing: { label: 'Arka kanat', worth: 0.72 }, engineCover: { label: 'Motor kapağı', worth: 0.66 },
  frontWing: { label: 'Ön kanat', worth: 0.5 }, halo: { label: 'Halo', worth: 0.55 }, endplate: { label: 'Kanat yanı', worth: 0.36 }, mirrors: { label: 'Aynalar', worth: 0.26 },
};
export const openZones = (marketing: number): ZoneKey[] => ZONES.slice(0, Math.min(ZONES.length, 3 + marketing));

export const DEAL: Record<DealType, { label: string; text: (d: SponsorDeal) => string }> = {
  fixed: { label: 'Garanti', text: () => 'Sonuç ne olursa olsun öder.' },
  points: { label: 'Puan', text: () => 'Bir aracın ilk 10\'a girerse prim öder.' },
  podium: { label: 'Podyum', text: () => 'Bir aracın podyuma çıkarsa büyük prim öder.' },
  beat: { label: 'Rekabet', text: (d) => `${teamInfo(d.rival!).short} takımını geçersen prim öder.` },
};

/** Fresh offers for the places that are free. `standing` 1..11. */
export function makeOffers(team: TeamState, standing: number, round: number, seed: number, rivals: TeamKey[]): SponsorDeal[] {
  const r = rng(mix(seed, 'offers', team.key, round));
  const taken = new Set(Object.values(team.sponsors).map((d) => d!.brand));
  const free = openZones(team.facilities.marketing).filter((z) => !team.sponsors[z]);
  const pull = 1.24 - standing * 0.042;
  const out: SponsorDeal[] = [];
  for (const zone of free) {
    const types: DealType[] = standing <= 5 ? ['fixed', 'points', 'podium', 'beat'] : ['fixed', 'points', 'beat', 'points'];
    const start = Math.floor(r() * types.length);
    for (let i = 0; i < 3; i++) {
      const type = i === 0 ? 'fixed' : types[(start + i) % types.length] === 'fixed' ? 'beat' : types[(start + i) % types.length];
      const size = standing <= 4 ? 3 : standing <= 8 ? 2 : 1;
      const pool = BRANDS.filter((x) => Math.abs(x.size - size) <= 1 && !taken.has(x.key) && !out.some((o) => o.brand === x.key && o.zone === zone));
      const brand = pick(r, pool.length ? pool : BRANDS);
      const worth = 0.92 * ZONE[zone].worth * pull * (1 + team.facilities.marketing * 0.07) * between(r, 0.88, 1.14);
      const near = rivals.filter((k) => k !== team.key);
      const deal: SponsorDeal = { id: `o${round}-${zone}-${i}`, brand: brand.key, zone, type, fee: 0, bonus: 0, signing: 0, races: 3 + Math.floor(r() * 4) };
      if (type === 'fixed') { deal.fee = round2(worth); deal.signing = round2(worth * between(r, 0.3, 0.9)); }
      if (type === 'points') { deal.fee = round2(worth * 0.55); deal.bonus = round2(worth * (standing <= 4 ? 0.62 : standing <= 7 ? 1.05 : 1.9)); }
      if (type === 'podium') { deal.fee = round2(worth * 0.45); deal.bonus = round2(worth * (standing <= 2 ? 0.95 : standing <= 4 ? 1.7 : 3)); }
      if (type === 'beat') { deal.fee = round2(worth * 0.55); deal.bonus = round2(worth * 1.05); deal.rival = near[Math.min(near.length - 1, Math.floor(r() * 3))]; }
      out.push(deal);
    }
  }
  return out;
}

export function dealPays(deal: SponsorDeal, bestPos: number, rivalBest: number): boolean {
  if (deal.type === 'points') return bestPos <= 10;
  if (deal.type === 'podium') return bestPos <= 3;
  if (deal.type === 'beat') return bestPos < rivalBest;
  return false;
}
