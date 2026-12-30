/** Colour sums, so that any team can dress the whole app and stay readable. */
const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const hex = (c: number[]): string => `#${c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`;
/** `t` of the way from a to b. */
export const blend = (a: string, b: string, t: number): string => {
  const [x, y] = [rgb(a), rgb(b)];
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};
export const alpha = (c: string, a: number): string => `rgba(${rgb(c).join(',')},${a})`;
const light = (c: string): number => {
  const [r, g, b] = rgb(c).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string): number => {
  const [x, y] = [light(a), light(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
/** The colour itself, or as much darker as it takes to be read on `ground`. */
export function readable(c: string, ground: string, need = 4.5): string {
  let out = c;
  for (let i = 0; i < 20 && contrast(out, ground) < need; i++) out = blend(out, light(ground) > 0.4 ? '#000000' : '#FFFFFF', 0.08);
  return out;
}
/** Has hardly any colour of its own. */
export const dull = (c: string): boolean => Math.max(...rgb(c)) - Math.min(...rgb(c)) < 40;
