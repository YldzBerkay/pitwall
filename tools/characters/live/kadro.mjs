// The cast for the live scenes: who wears which light part. CAST: 72 people; needs(p): the files a person is made of
import { PEOPLE } from '../insanlar.mjs'; import { partsOf } from '../web/boya.js';
/** heights in metres, a little different for everybody, the same every time */
const tall = (p) => { const n = [...p.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) / 997; return +(p.sex === 'f' ? 1.63 + n * 0.11 : 1.72 + n * 0.13).toFixed(3); };
export const CAST = PEOPLE.map((p) => ({ id: p.id, role: p.role, sex: p.sex, age: p.age, height: p.id === 'e1' ? 1.69 : tall(p), look: { ...p.look, figure: `uzun_${p.look.figure}` }, ...(p.wear ? { wear: p.wear } : {}) }));
export function needs(p) { // the light parts (yalin.py); people.js adds the moves
  const l = p.look; const { parts } = partsOf(l); const b = l.body; const hair = l.hair === 'sifir' ? 'yan_ayrik' : l.hair; const worn = l.accessories || []; const head = worn.find((x) => x === 'sapka' || x === 'kulaklik'); const glasses = worn.find((x) => /gozlu/.test(x)); const list = [`govde_${b}`, `yuz_${l.face}_${b}`, parts.tone, parts.eyes, `kiyafet_${l.outfit}_${b}`, ...(l.hair === 'sifir' && head !== 'sapka' ? [] : [head ? `sac_${head}_${hair}_${b}` : `sac_${hair}_${b}`]), ...(head ? [`aks_${head}_${hair}_${b}`] : []), ...(glasses ? [`aks_${glasses}_${b}_${l.face}`] : [])]; return list;
}
