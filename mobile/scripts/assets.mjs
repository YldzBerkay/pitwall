/** Writes `src/scene/assets.ts`: the lists of pictures and pages the bundler has to know by name. Run after the art changes: `node scripts/assets.mjs`. */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const has = (p) => existsSync(root + p);
const list = (dir, end = '.webp') => (has(dir) ? readdirSync(root + dir).filter((f) => f.endsWith(end) && statSync(`${root}${dir}/${f}`).size > 0).sort() : []);
const req = (p) => `require('../../${p}')`;
const map = (rows) => `{\n${rows.map(([k, v]) => `  ${/^[a-z]\w*$|^\d+$/i.test(k) ? k : JSON.stringify(k)}: ${v},`).join('\n')}\n}`;

const carFiles = list('assets/stage/cars');
const cars = carFiles.filter((f) => !f.includes('_top')).map((f) => [f.replace('.webp', ''), req(`assets/stage/cars/${f}`)]);
const tops = carFiles.filter((f) => f.includes('_top')).map((f) => [f.replace('_top.webp', ''), req(`assets/stage/cars/${f}`)]);
const parts = list('assets/stage/parts').map((f) => [f.replace('.webp', ''), req(`assets/stage/parts/${f}`)]);
const garage = list('assets/stage').filter((f) => /^garage_\d/.test(f)).map((f) => [f.match(/\d/)[0], req(`assets/stage/${f}`)]);
const files = list('assets/cast');
const cast = new Map();
for (const f of files) {
  const m = /^(.*?)(?:_(a|b|s))?\.webp$/.exec(f);
  const row = cast.get(m[1]) ?? {};
  row[m[2] ?? 'base'] = req(`assets/cast/${f}`);
  cast.set(m[1], row);
}
const boxes = has('assets/cast/cast.json') ? JSON.parse(readFileSync(root + 'assets/cast/cast.json', 'utf8')) : {};
const out = `/* Written by scripts/assets.mjs. Do not edit. */
import type { ImageSourcePropType } from 'react-native';

export const STAGE_PAGE: number = ${has('assets/stage/stage.html') ? req('assets/stage/stage.html') : '0'};
export const PLAYER_PAGE: number = ${has('assets/stage/char/player.html') ? req('assets/stage/char/player.html') : '0'};
export const CAR_STILL: Record<string, ImageSourcePropType> = ${map(cars)};
/** From above, nose to the right. */
export const CAR_TOP: Record<string, ImageSourcePropType> = ${map(tops)};
/** The first frame of the title scene, for the moment before it lives. */
export const TITLE_POSTER: { portrait?: ImageSourcePropType; landscape?: ImageSourcePropType } = ${map(['portrait', 'landscape'].filter((k) => has(`assets/stage/title_${k}.webp`)).map((k) => [k, req(`assets/stage/title_${k}.webp`)]))};
export const PEOPLE_PAGE: number = ${has('assets/stage/people.html') ? req('assets/stage/people.html') : '0'};
/** The packed pieces the live people are put together from. */
export const PEOPLE_PART: Record<string, number> = ${map(list('assets/people', '.bin').map((f) => [f.replace('.bin', ''), req(`assets/people/${f}`)]))};
export const PART_STILL: Record<string, ImageSourcePropType> = ${map(parts)};
/** A part in a team's own paint, as it hangs in the garage: floor_albion. */
export const TEAM_PART: Record<string, ImageSourcePropType> = ${map(list('assets/stage/parts/team').map((f) => [f.replace('.webp', ''), req(`assets/stage/parts/team/${f}`)]))};
/** The things on the pit wall. The _a of each is the share of a picture that takes the team's colour. */
export const BOARD: Record<string, ImageSourcePropType> = ${map(list('assets/board').map((f) => [f.replace('.webp', ''), req(`assets/board/${f}`)]))};
export const GARAGE_STILL: Record<number, ImageSourcePropType> = ${map(garage)};
/** base: not team-coloured. a, b: masks to tint with the first and second colour. s: folds and light of the cloth. */
export interface Layers { base: ImageSourcePropType; a?: ImageSourcePropType; b?: ImageSourcePropType; s?: ImageSourcePropType }
export const CAST: Record<string, Layers> = ${map([...cast].filter(([, r]) => r.base).map(([k, r]) => [k, `{ ${Object.entries(r).map(([a, b]) => `${a}: ${b}`).join(', ')} }`]))};
/** Where the head is on the portrait: x, y, width, height as shares of the picture. */
export const HEAD: Record<string, [number, number, number, number]> = ${JSON.stringify(Object.fromEntries((Array.isArray(boxes) ? boxes : boxes.people ?? Object.values(boxes)).filter((x) => x?.head)
  .map((x) => [x.id, x.head.map((n, i) => (boxes.width ? Math.round((n / (i % 2 ? boxes.height : boxes.width)) * 1000) / 1000 : n))])))};
`;
writeFileSync(root + 'src/scene/assets.ts', out);
console.log(`${cars.length} cars, ${parts.length} parts, ${garage.length} garages, ${cast.size} people`);
