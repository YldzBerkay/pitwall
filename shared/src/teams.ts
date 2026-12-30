/**
 * The eleven teams. Invented names and colours; the spread between them
 * follows the real field: about two and a half percent of a lap from the
 * first to the last car when the season begins.
 */
import type { BotStyle, FacilityKey, Look, PartKey, TeamKey } from './types';

export type Livery = 'sweep' | 'split' | 'stripe' | 'block' | 'fade' | 'chevron';
/** Every way the page can cut the colours, and what a player calls it. */
export const PATTERNS = { sweep: 'Kavis', split: 'Bölünmüş', stripe: 'Şerit', block: 'Blok', fade: 'Nokta', chevron: 'Ok', wave: 'Dalga', dazzle: 'Kırık' } as const;
/** The paints on the shelf: strong ones first, then the quiet ones. */
export const PAINTS = ['#E5202B', '#8E1524', '#F2551C', '#F5A300', '#FFD23F', '#D7F05B', '#7BC043', '#0E6B45', '#0FA3A3', '#5AA9E6', '#0B5FD9', '#1C2B6B', '#6A35C9', '#8C2F7B', '#F06AA8', '#F5C6DD', '#FFFFFF', '#F0E3C8', '#B9BEC2', '#5C6468', '#16181A'] as const;

export interface TeamInfo {
  key: TeamKey;
  name: string;
  /** For tight tables. */
  short: string;
  code: string;
  nat: string;
  city: string;
  primary: string;
  secondary: string;
  accent: string;
  /** Text that reads on `primary`. */
  on: string;
  livery: Livery;
  /** Pre-season order, 1 is the favourite. */
  expected: number;
  /** One line for the choice of team. */
  story: string;
  /** Mean level of the car, and which parts are ahead or behind. */
  level: number;
  tilt: Partial<Record<PartKey, number>>;
  /** Overall of the two drivers it starts with. */
  drivers: [number, number];
  crew: number;
  money: number;
  facilities: Record<FacilityKey, number>;
  bot: BotStyle;
  botSkill: number;
}

const f = (tunnel: number, factory: number, simulator: number, pitHall: number, marketing: number): Record<FacilityKey, number> => ({ tunnel, factory, simulator, pitHall, marketing });

export const TEAMS: readonly TeamInfo[] = [
  { key: 'kestrel', name: 'Kestrel Racing', short: 'Kestrel', code: 'KES', nat: 'GBR', city: 'Bristol', primary: '#0B5FD9', secondary: '#FFFFFF', accent: '#FF7A1A', on: '#FFFFFF', livery: 'sweep', expected: 1, story: 'Son şampiyon. En hızlı araba, sınırlı bütçe.', level: 7.7, tilt: { floor: 0.8, frontWing: 0.8 }, drivers: [91, 86], crew: 78, money: 27, facilities: f(3, 3, 3, 2, 3), bot: 'builder', botSkill: 0.9 },
  { key: 'vespera', name: 'Vespera Corse', short: 'Vespera', code: 'VES', nat: 'ITA', city: 'Parma', primary: '#8E1524', secondary: '#F0C987', accent: '#1A1412', on: '#FFFFFF', livery: 'split', expected: 2, story: 'En hızlı ikinci araba. Podyum bekleniyor.', level: 7.35, tilt: { powerUnit: 1.2, floor: -0.4 }, drivers: [90, 85], crew: 74, money: 27, facilities: f(3, 3, 2, 2, 3), bot: 'racer', botSkill: 0.85 },
  { key: 'rheinwerk', name: 'Rheinwerk', short: 'Rheinwerk', code: 'RHW', nat: 'GER', city: 'Köln', primary: '#B9BEC2', secondary: '#16181A', accent: '#E0262B', on: '#16181A', livery: 'stripe', expected: 3, story: 'Güvenilir araba, güçlü mühendis kadrosu.', level: 7.1, tilt: { powerUnit: 1.6, suspension: -0.8 }, drivers: [88, 84], crew: 82, money: 28, facilities: f(3, 2, 3, 3, 2), bot: 'steady', botSkill: 0.88 },
  { key: 'solaris', name: 'Solaris Motorsport', short: 'Solaris', code: 'SOL', nat: 'ESP', city: 'Sevilla', primary: '#F5A300', secondary: '#1B1715', accent: '#E4431B', on: '#1B1715', livery: 'block', expected: 4, story: 'Hızlı ama istikrarsız araba.', level: 6.5, tilt: { frontWing: 1.2, sidepod: -0.8 }, drivers: [87, 81], crew: 70, money: 28, facilities: f(2, 2, 3, 2, 2), bot: 'talent', botSkill: 0.8 },
  { key: 'nordlys', name: 'Nordlys Racing', short: 'Nordlys', code: 'NOR', nat: 'NOR', city: 'Bergen', primary: '#0FA3A3', secondary: '#0E2A33', accent: '#FFFFFF', on: '#0E2A33', livery: 'fade', expected: 5, story: 'Virajda güçlü, düzlükte yavaş.', level: 5.9, tilt: { suspension: 1.6, powerUnit: -1.2 }, drivers: [84, 80], crew: 72, money: 28, facilities: f(2, 2, 2, 2, 2), bot: 'steady', botSkill: 0.78 },
  { key: 'montclair', name: 'Montclair', short: 'Montclair', code: 'MON', nat: 'FRA', city: 'Lyon', primary: '#5AA9E6', secondary: '#12233F', accent: '#E8384F', on: '#12233F', livery: 'chevron', expected: 6, story: 'Orta sıra takımı. Düzlükte hızlı.', level: 5.4, tilt: { rearWing: 1.2, floor: -0.8 }, drivers: [82, 79], crew: 66, money: 29, facilities: f(2, 2, 1, 1, 2), bot: 'trader', botSkill: 0.8 },
  { key: 'albion', name: 'Albion Works', short: 'Albion', code: 'ALB', nat: 'GBR', city: 'Derby', primary: '#0E6B45', secondary: '#D7F05B', accent: '#FFFFFF', on: '#FFFFFF', livery: 'stripe', expected: 7, story: 'Bütçesi iyi, arabası orta sırada.', level: 4.8, tilt: { sidepod: 1.2, frontWing: -0.8 }, drivers: [81, 77], crew: 64, money: 33, facilities: f(2, 1, 2, 1, 2), bot: 'builder', botSkill: 0.75 },
  { key: 'kitsune', name: 'Kitsune Racing', short: 'Kitsune', code: 'KIT', nat: 'JPN', city: 'Nagoya', primary: '#F2551C', secondary: '#FFFFFF', accent: '#17130F', on: '#17130F', livery: 'sweep', expected: 8, story: 'Genç sürücüler, gelişmeye açık araba.', level: 4.3, tilt: { powerUnit: 1.2, rearWing: -0.8 }, drivers: [78, 76], crew: 68, money: 30, facilities: f(1, 2, 2, 1, 1), bot: 'talent', botSkill: 0.78 },
  { key: 'erguvan', name: 'Erguvan Racing', short: 'Erguvan', code: 'ERG', nat: 'TUR', city: 'İstanbul', primary: '#8C2F7B', secondary: '#F5C6DD', accent: '#FFFFFF', on: '#FFFFFF', livery: 'split', expected: 9, story: 'İstanbul takımı. Dengeli araba, iyi bütçe.', level: 3.7, tilt: { suspension: 0.8, powerUnit: -0.8 }, drivers: [77, 74], crew: 60, money: 31, facilities: f(1, 1, 1, 1, 1), bot: 'racer', botSkill: 0.75 },
  { key: 'prairie', name: 'Prairie Motorsports', short: 'Prairie', code: 'PRA', nat: 'USA', city: 'Tulsa', primary: '#1C2B6B', secondary: '#FFFFFF', accent: '#E23D3D', on: '#FFFFFF', livery: 'block', expected: 10, story: 'Lige yeni katıldı. Zayıf araba, iyi bütçe.', level: 3.2, tilt: { rearWing: 0.8, floor: -0.4 }, drivers: [75, 73], crew: 57, money: 32, facilities: f(1, 1, 0, 1, 2), bot: 'trader', botSkill: 0.72 },
  { key: 'jaguare', name: 'Jaguaré Racing', short: 'Jaguaré', code: 'JAG', nat: 'BRA', city: 'Curitiba', primary: '#7BC043', secondary: '#14361F', accent: '#FFD23F', on: '#14361F', livery: 'chevron', expected: 11, story: 'Son sıradan başlıyor. En zayıf araba, en yüksek bütçelerden biri.', level: 2.7, tilt: { sidepod: 0.4 }, drivers: [73, 71], crew: 55, money: 33, facilities: f(1, 0, 1, 0, 1), bot: 'talent', botSkill: 0.7 },
];

export const TEAM_KEYS: readonly TeamKey[] = TEAMS.map((t) => t.key);
const BY_KEY = new Map(TEAMS.map((t) => [t.key, t]));
export const teamInfo = (key: TeamKey): TeamInfo => {
  const t = BY_KEY.get(key);
  if (!t) throw new Error(`unknown team ${key}`);
  return t;
};

/** How hard the job is, for the choice of team. */
export const difficulty = (expected: number): 'Kolay' | 'Orta' | 'Zor' | 'Çok zor' =>
  expected <= 3 ? 'Kolay' : expected <= 6 ? 'Orta' : expected <= 9 ? 'Zor' : 'Çok zor';

/** The team's own paint. */
export const ownLook = (key: TeamKey): Look => { const t = teamInfo(key); return { primary: t.primary, secondary: t.secondary, accent: t.accent, pattern: t.livery }; };
export const lookOf = (key: TeamKey, look?: Look | null): Look => look ?? ownLook(key);
/** Only what the shelf holds, or the team's own colours; two different ones on the body, or the pattern would vanish. */
export function validLook(key: TeamKey, x: Look): boolean {
  const own = ownLook(key);
  const known = (c: unknown): boolean => typeof c === 'string' && ((PAINTS as readonly string[]).includes(c) || [own.primary, own.secondary, own.accent].includes(c));
  return !!x && known(x.primary) && known(x.secondary) && known(x.accent) && x.primary !== x.secondary && Object.hasOwn(PATTERNS, x.pattern);
}
