/**
 * The only source of chance in the game. Everything random draws from a seeded
 * generator, so the same league and the same choices always give the same
 * result: nobody can leave a screen and come back to roll again.
 */

export function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h >>> 0;
}

export type Rand = () => number;

export function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mixes any number of small numbers and names into one seed. */
export function mix(...parts: (number | string)[]): number {
  let h = 0x9e3779b9;
  for (const p of parts) {
    const v = typeof p === 'string' ? strHash(p) : Math.floor(p) >>> 0;
    h = Math.imul(h ^ v, 0x85ebca6b) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
  }
  return h >>> 0;
}

/** One number in 0..1 that belongs to exactly these parts. No state, so the order of asking does not matter. */
export const roll = (...parts: (number | string)[]): number => rng(mix(...parts))();

/** Bell shaped, mean 0, standard deviation about 1, cut at 3. */
export function gauss(r: Rand): number {
  const u = Math.max(1e-9, r());
  const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
  return Math.max(-3, Math.min(3, g));
}

export const pick = <T>(r: Rand, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(r() * list.length))];
export const between = (r: Rand, lo: number, hi: number): number => lo + (hi - lo) * r();
export const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
export const round1 = (x: number): number => Math.round(x * 10) / 10;
export const round2 = (x: number): number => Math.round(x * 100) / 100;
