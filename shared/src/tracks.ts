/**
 * Twenty-four circuits, all invented: names, outlines and race titles of real
 * ones are protected, so only the country is real. The numbers follow the
 * kinds of circuit the real calendar has.
 */
import { clamp } from './rng';

export interface Track {
  key: string;
  /** Circuit name. */
  name: string;
  /** Country as shown, and its code. */
  country: string;
  nat: string;
  kind: 'street' | 'power' | 'flow' | 'mixed' | 'twisty';
  night: boolean;
  /** What a lap rewards; the three sum to 1. */
  demand: { corner: number; straight: number; traction: number };
  /** 0-1, how hard it is on tyres. */
  wear: number;
  /** 0-1, how easy it is to pass. */
  passing: number;
  /** Chance of rain in the race. */
  rain: number;
  /** Chance of at least one safety car, virtual safety car, red flag. */
  sc: number;
  vsc: number;
  red: number;
  /** 0-1, how close the walls are. */
  walls: number;
  laps: number;
  lapSec: number;
  pitLoss: number;
  /** Corners of the outline on a 100x100 sheet: x,y,radius. The start line is on the first side. */
  shape: string;
}

const t = (
  key: string, name: string, country: string, nat: string, kind: Track['kind'], night: boolean,
  [corner, straight, traction]: [number, number, number], wear: number, passing: number, rain: number,
  [sc, vsc, red]: [number, number, number], walls: number, laps: number, lapSec: number, pitLoss: number, shape: string,
): Track => ({ key, name, country, nat, kind, night, demand: { corner, straight, traction }, wear, passing, rain, sc, vsc, red, walls, laps, lapSec, pitLoss, shape });

export const TRACKS: readonly Track[] = [
  t('golparki', 'Göl Parkı', 'Avustralya', 'AUS', 'mixed', false, [0.36, 0.34, 0.3], 0.4, 0.45, 0.22, [0.5, 0.4, 0.16], 0.55, 58, 80, 19.5,
    '24,80 70,86,7 85,76,7 79,63,4 89,50,7 85,30,9 67,16,11 58,27,3 49,20,3 33,15,11 16,31,11 23,45,5 12,58,8'),
  t('inci', 'İnci Nehri', 'Çin', 'CHN', 'power', false, [0.34, 0.42, 0.24], 0.6, 0.7, 0.2, [0.35, 0.35, 0.05], 0.25, 56, 94, 22.5,
    '30,86 72,86,8 87,78,9 85,65,6 75,64,4 71,72,3 61,67,5 64,51,7 91,44,5 93,31,5 20,13,4 9,22,5 17,33,5 41,36,6 39,50,6 18,52,6 11,68,9 15,83,7'),
  t('kashima', 'Kashima', 'Japonya', 'JPN', 'flow', false, [0.5, 0.26, 0.24], 0.75, 0.35, 0.33, [0.35, 0.2, 0.1], 0.3, 53, 91, 22.5,
    '80,90 28,82,7 12,72,8 23,61,5 14,51,5 27,42,5 20,31,5 35,22,7 48,33,3 58,19,5 75,11,8 91,18,9 84,35,7 62,43,4 67,55,5 93,63,10 95,82,8'),
  t('rimal', 'El Rimal', 'Bahreyn', 'BHR', 'mixed', true, [0.28, 0.4, 0.32], 0.8, 0.75, 0.02, [0.3, 0.3, 0.05], 0.15, 57, 92, 22.8,
    '16,88 82,88,4 92,78,5 74,60,3 80,48,5 94,40,4 90,28,5 66,34,3 62,46,3 50,42,4 54,14,6 42,9,5 34,40,5 22,52,6 8,62,6 8,82,6'),
  t('kizilsahil', 'Kızıl Sahil', 'Suudi Arabistan', 'KSA', 'street', true, [0.38, 0.44, 0.18], 0.45, 0.6, 0.02, [0.6, 0.35, 0.2], 0.95, 50, 89, 20.5,
    '88,84 88,26,5 82,10,7 70,8,5 64,18,3 56,10,4 46,20,4 38,12,4 27,22,5 15,16,6 8,28,6 14,44,5 9,60,5 18,72,5 34,66,5 46,76,5 60,68,5 70,80,4 74,92,4 84,93,4'),
  t('bogaz', 'Boğaz Yokuşu', 'Türkiye', 'TUR', 'flow', false, [0.46, 0.3, 0.24], 0.78, 0.6, 0.28, [0.4, 0.3, 0.08], 0.2, 58, 86, 21.5,
    '84,82 44,90,5 34,80,4 40,68,5 26,60,6 10,66,8 8,46,8 22,34,6 30,42,4 42,30,6 36,14,6 52,8,7 62,20,5 74,10,6 92,18,8 88,36,5 72,42,4 78,56,4 94,62,6 94,78,7'),
  t('kuzeyadasi', 'Kuzey Adası', 'Kanada', 'CAN', 'power', false, [0.2, 0.44, 0.36], 0.35, 0.65, 0.35, [0.6, 0.35, 0.12], 0.75, 70, 73, 18.6,
    '88,60 70,74,3 64,68,3 40,84,4 34,78,3 14,86,5 6,74,6 12,62,3 24,64,3 40,48,4 48,52,3 68,34,4 76,37,3 90,22,4 96,30,5 90,42,3 94,52,4'),
  t('rocher', 'Rocher Limanı', 'Monako', 'MCO', 'twisty', false, [0.42, 0.08, 0.5], 0.2, 0.04, 0.2, [0.5, 0.35, 0.25], 1, 78, 72, 19.8,
    '20,70 48,76,3 54,64,3 72,52,5 70,38,3 82,30,3 80,18,3 90,12,4 94,26,5 86,44,4 92,58,4 82,72,5 66,74,3 62,84,3 44,90,5 24,86,3 10,84,5 8,72,4'),
  t('sierra', 'Sierra Blanca', 'İspanya', 'ESP', 'flow', false, [0.5, 0.28, 0.22], 0.8, 0.45, 0.1, [0.3, 0.25, 0.05], 0.15, 66, 78, 22.3,
    '12,82 70,90,5 80,82,3 90,86,5 94,68,8 78,56,6 86,42,5 92,22,8 74,12,7 64,24,4 52,16,4 40,30,5 48,44,5 34,52,5 20,40,5 8,50,6 6,74,6'),
  t('alpenring', 'Alpenring', 'Avusturya', 'AUT', 'power', false, [0.32, 0.46, 0.22], 0.45, 0.7, 0.3, [0.35, 0.35, 0.08], 0.2, 71, 66, 20.6,
    '30,86 80,78,4 92,18,3 82,10,4 30,30,3 22,42,4 50,48,5 60,60,5 46,68,5 24,62,5 10,72,6 14,87,6'),
  t('greystone', 'Greystone', 'Birleşik Krallık', 'GBR', 'flow', false, [0.52, 0.32, 0.16], 0.78, 0.55, 0.38, [0.45, 0.35, 0.1], 0.15, 52, 87, 20.8,
    '30,88 58,90,8 72,80,5 66,68,3 76,62,3 88,72,5 95,60,6 80,40,8 88,24,8 76,12,6 66,24,4 56,14,4 44,28,8 26,14,7 12,24,8 22,44,8 8,58,7 14,78,8'),
  t('tuna', 'Tuna Halkası', 'Macaristan', 'HUN', 'twisty', false, [0.46, 0.14, 0.4], 0.55, 0.2, 0.22, [0.3, 0.25, 0.06], 0.2, 70, 76, 20.9,
    '14,80 72,88,5 84,80,5 78,68,4 60,66,5 66,54,4 84,54,5 92,40,5 82,28,4 88,14,6 70,8,5 60,20,4 48,12,4 36,24,5 46,36,4 34,46,4 18,34,6 8,48,6 6,72,7'),
  t('ormanyolu', 'Yüksek Orman', 'Belçika', 'BEL', 'power', false, [0.38, 0.46, 0.16], 0.65, 0.75, 0.45, [0.5, 0.2, 0.15], 0.3, 44, 106, 18.9,
    '90,78 94,92,3 84,94,3 66,72,5 60,76,3 14,30,6 10,14,5 22,10,4 30,20,4 42,12,5 54,20,5 48,32,5 60,42,6 76,30,7 90,38,7 80,52,5 86,64,4'),
  t('kumtepe', 'Kumtepe', 'Hollanda', 'NED', 'twisty', false, [0.5, 0.18, 0.32], 0.6, 0.3, 0.3, [0.5, 0.35, 0.12], 0.45, 72, 71, 21.5,
    '20,86 74,90,7 90,80,8 80,68,4 66,72,4 58,58,5 72,46,5 90,50,6 94,34,7 80,20,7 62,28,5 50,16,6 34,22,5 38,38,5 24,48,5 10,40,6 6,56,6 16,68,4 8,80,5'),
  t('velocita', 'Velocità', 'İtalya', 'ITA', 'power', false, [0.18, 0.62, 0.2], 0.35, 0.75, 0.2, [0.4, 0.3, 0.1], 0.2, 53, 80, 23.6,
    '88,88 28,90,3 24,84,2 10,80,8 8,40,3 14,36,2 14,18,6 26,10,6 40,24,3 46,20,3 84,58,4 95,64,8 96,82,7'),
  t('plazanorte', 'Plaza Norte', 'İspanya', 'ESP', 'street', false, [0.36, 0.36, 0.28], 0.5, 0.5, 0.12, [0.5, 0.35, 0.15], 0.8, 57, 92, 22,
    '10,90 56,90,3 58,78,3 74,76,3 78,88,3 92,88,4 92,56,8 74,60,8 66,46,6 84,40,5 90,16,4 62,10,4 58,26,3 40,28,3 36,12,3 16,12,4 18,44,3 34,48,3 32,66,3 10,68,3'),
  t('hazar', 'Hazar Surları', 'Azerbaycan', 'AZE', 'street', false, [0.18, 0.54, 0.28], 0.35, 0.65, 0.08, [0.6, 0.35, 0.25], 0.95, 51, 102, 20.6,
    '92,90 10,92,3 10,74,3 28,72,3 28,56,3 14,54,3 14,20,3 40,18,3 42,34,3 52,34,2 54,14,3 66,10,3 70,26,3 82,30,4 80,44,3 94,52,5'),
  t('marina', 'Marina Işıkları', 'Singapur', 'SGP', 'street', true, [0.4, 0.16, 0.44], 0.6, 0.18, 0.35, [0.85, 0.35, 0.15], 0.95, 62, 95, 27,
    '14,62 14,28,3 28,26,3 30,10,3 60,10,3 62,24,3 88,22,4 92,40,3 76,42,3 76,54,3 92,58,3 90,76,4 66,74,3 64,88,3 46,90,3 44,76,3 30,78,3 28,90,3 12,90,4'),
  t('kizilmesa', 'Kızıl Mesa', 'ABD', 'USA', 'flow', false, [0.44, 0.34, 0.22], 0.65, 0.6, 0.18, [0.4, 0.35, 0.08], 0.15, 56, 95, 20.6,
    '10,62 34,90,3 40,78,4 52,82,4 56,70,4 68,74,4 72,62,4 86,64,4 94,50,5 66,40,3 88,16,4 78,8,5 56,22,4 48,14,4 38,26,5 24,22,6 28,38,5 12,44,5'),
  t('altiplano', 'Altiplano', 'Meksika', 'MEX', 'power', false, [0.24, 0.42, 0.34], 0.35, 0.6, 0.15, [0.45, 0.35, 0.1], 0.35, 71, 77, 22.4,
    '84,88 16,86,4 12,76,3 20,70,3 8,28,5 20,22,4 28,36,4 40,30,5 50,42,5 62,32,5 72,46,4 86,34,4 90,44,3 80,56,3 92,64,4 95,82,7'),
  t('serraalta', 'Serra Alta', 'Brezilya', 'BRA', 'mixed', false, [0.34, 0.36, 0.3], 0.55, 0.7, 0.45, [0.6, 0.35, 0.18], 0.3, 71, 70, 20.6,
    '94,56 84,14,6 70,10,5 66,24,4 50,18,5 14,50,6 14,66,5 28,68,4 40,50,5 52,48,4 50,62,4 36,72,4 44,84,5 58,72,4 66,82,4 56,92,3 74,94,6 92,80,9'),
  t('neon', 'Neon Bulvarı', 'ABD', 'USA', 'street', true, [0.16, 0.58, 0.26], 0.3, 0.7, 0.05, [0.5, 0.45, 0.1], 0.9, 50, 94, 20.3,
    '18,92 18,76,3 8,72,3 10,58,4 30,54,3 26,38,4 40,28,8 54,34,4 58,12,4 92,10,3 92,86,3 78,88,3 74,78,3 60,80,3 56,92,3'),
  t('colgulu', 'Çöl Gülü', 'Katar', 'QAT', 'flow', true, [0.54, 0.28, 0.18], 0.9, 0.45, 0.02, [0.4, 0.3, 0.06], 0.1, 57, 84, 26,
    '14,90 78,90,6 92,78,8 82,64,6 92,50,7 84,34,6 90,18,7 74,10,7 62,24,6 50,12,6 38,22,5 46,38,6 60,42,6 58,56,6 40,56,6 28,40,6 12,46,7 20,62,5 8,72,7'),
  t('lagun', 'Lagün', 'Birleşik Arap Emirlikleri', 'ARE', 'mixed', true, [0.34, 0.38, 0.28], 0.4, 0.55, 0.02, [0.4, 0.45, 0.05], 0.4, 58, 85, 21.9,
    '34,88 14,80,6 8,62,6 18,52,3 14,40,3 22,30,3 84,10,4 90,20,4 58,36,3 60,44,3 92,40,4 94,56,6 78,62,4 82,74,4 68,82,4 60,72,4 48,76,4 46,88,3'),
];

const BY_KEY = new Map(TRACKS.map((x) => [x.key, x]));
export const trackOf = (key: string): Track => {
  const x = BY_KEY.get(key);
  if (!x) throw new Error(`unknown track ${key}`);
  return x;
};

export const KIND_LABEL: Record<Track['kind'], string> = {
  street: 'Sokak pisti', power: 'Hız pisti', flow: 'Akıcı pist', mixed: 'Karma pist', twisty: 'Dar ve virajlı',
};

// ── Outline ────────────────────────────────────────────────────────────────

export interface Outline {
  /** SVG path on the 100x100 sheet. */
  path: string;
  /** Points at even distances along the lap, the first on the start line. */
  points: [number, number][];
}

const cache = new Map<string, Outline>();

/** The corners rounded off, as a path to draw and as points to move cars along. */
export function outlineOf(track: Track, steps = 240): Outline {
  const hit = cache.get(track.key);
  if (hit) return hit;
  const v = track.shape.split(' ').map((s) => s.split(',').map(Number));
  const n = v.length;
  const corner = v.map(([x, y, r], i) => {
    const [px, py] = v[(i + n - 1) % n];
    const [nx, ny] = v[(i + 1) % n];
    const la = Math.hypot(px - x, py - y);
    const lb = Math.hypot(nx - x, ny - y);
    const ua = [(px - x) / la, (py - y) / la];
    const ub = [(nx - x) / lb, (ny - y) / lb];
    const half = Math.acos(clamp(ua[0] * ub[0] + ua[1] * ub[1], -1, 1)) / 2;
    const want = (r ?? 5) / Math.max(0.2, Math.tan(half));
    const cut = Math.min(want, la * 0.48, lb * 0.48);
    return { x, y, a: [x + ua[0] * cut, y + ua[1] * cut], b: [x + ub[0] * cut, y + ub[1] * cut] };
  });
  // The start line lies in the middle of the first side.
  const s0 = [(corner[0].b[0] + corner[1].a[0]) / 2, (corner[0].b[1] + corner[1].a[1]) / 2];
  const raw: [number, number][] = [[s0[0], s0[1]]];
  let path = `M${s0[0].toFixed(1)} ${s0[1].toFixed(1)}`;
  for (let k = 1; k <= n; k++) {
    const c = corner[k % n];
    path += `L${c.a[0].toFixed(1)} ${c.a[1].toFixed(1)}Q${c.x} ${c.y} ${c.b[0].toFixed(1)} ${c.b[1].toFixed(1)}`;
    raw.push([c.a[0], c.a[1]]);
    for (let j = 1; j <= 10; j++) {
      const u = j / 10;
      const w = 1 - u;
      raw.push([w * w * c.a[0] + 2 * w * u * c.x + u * u * c.b[0], w * w * c.a[1] + 2 * w * u * c.y + u * u * c.b[1]]);
    }
  }
  path += 'Z';
  raw.push([s0[0], s0[1]]);
  const dist = [0];
  for (let i = 1; i < raw.length; i++) dist.push(dist[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const total = dist[dist.length - 1];
  const points: [number, number][] = [];
  let i = 1;
  for (let k = 0; k < steps; k++) {
    const d = (k / steps) * total;
    while (dist[i] < d) i++;
    const u = (d - dist[i - 1]) / Math.max(1e-6, dist[i] - dist[i - 1]);
    points.push([raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * u, raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * u]);
  }
  const out = { path, points };
  cache.set(track.key, out);
  return out;
}

/** Where a car is on the sheet, `u` laps after the start line. */
/** For places too narrow for the whole name. */
const SHORT_COUNTRY: Record<string, string> = { 'Birleşik Arap Emirlikleri': 'BAE', 'Suudi Arabistan': 'S. Arabistan', 'Birleşik Krallık': 'Britanya' };
export const countryShort = (track: Track): string => SHORT_COUNTRY[track.country] ?? track.country;

export function pointAt(track: Track, u: number): [number, number] {
  const { points } = outlineOf(track);
  const n = points.length;
  const x = (((u % 1) + 1) % 1) * n;
  const i = Math.floor(x) % n;
  const f = x - Math.floor(x);
  const a = points[i];
  const b = points[(i + 1) % n];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** Which tracks a season visits. `order` is a shuffled list of indexes; home and finale are always in, and no kind crowds out the others. */
export function calendarFor(count: number, order: readonly number[]): string[] {
  const rest = order.map((i) => TRACKS[i].key).filter((k) => k !== 'bogaz' && k !== 'lagun');
  const need = Math.max(0, Math.min(rest.length, count - 2));
  const cap = Math.max(1, Math.ceil(need / 5) + 1);
  const seen = new Map<string, number>();
  const first: string[] = [];
  const later: string[] = [];
  for (const k of rest) {
    const kind = trackOf(k).kind;
    const n = seen.get(kind) ?? 0;
    seen.set(kind, n + 1);
    (n < cap ? first : later).push(k);
  }
  const chosen = [...first, ...later].slice(0, need);
  chosen.splice(Math.floor(chosen.length * 0.45), 0, 'bogaz');
  chosen.push('lagun');
  return chosen.slice(-count);
}
