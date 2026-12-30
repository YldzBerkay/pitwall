// Ham GLB -> sahnenin kendi paketi. Butun evreler tek nokta tamponunda; sayfa yalnizca index listesi secer.
//   nokta: Int16 x,y,z + kemik no | Int8 normal + malzeme no | Uint8 golge, bolge, -, -
//   her parca/evre icin iki liste: tam ayrinti ve yansima/golge icin sadelestirilmis (ayni noktalar)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

export const BONES = { core: 0, frontWing: 1, flapFront: 2, rearWing: 3, flapRear: 4, floor: 5, sidepod: 6, powerUnit: 7, suspension: 8, wFL: 9, wFR: 10, wRL: 11, wRR: 12, hFL: 13, hFR: 14, hRL: 15, hRR: 16 };
export const MATS = ['Paint', 'Carbon', 'Metal', 'Dark', 'Rubber', 'Rim', 'Helmet', 'Visor', 'Suit', 'Headrest', 'TyreBand', 'Accent', 'Light', 'Screen'];
const PARTS = ['frontWing', 'floor', 'sidepod', 'rearWing', 'suspension', 'powerUnit'];

const mul = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const rot = (m, p) => { const v = [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]], l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
// yalniz donme + oteleme (hub) icin ters
const rigidInv = (m) => { const r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1], t = [m[12], m[13], m[14]]; r[12] = -(r[0] * t[0] + r[4] * t[1] + r[8] * t[2]); r[13] = -(r[1] * t[0] + r[5] * t[1] + r[9] * t[2]); r[14] = -(r[2] * t[0] + r[6] * t[1] + r[10] * t[2]); return r; };
const mm = (a, b) => { const o = Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };

class Bucket { // ayni ozellikli noktalari birlestirerek ucgen toplar
  constructor() { this.map = new Map(); this.v = []; this.i = []; }
  add(q) { const k = q.join(); let n = this.map.get(k); if (n === undefined) { n = this.v.length; this.map.set(k, n); this.v.push(q); } this.i.push(n); }
}
class Buffers {
  constructor(scale) { this.S = scale; this.pos = []; this.nrm = []; this.bake = []; this.n = 0; this.idx = []; }
  // kova -> tampona yaz, onbellek sirasina diz; index listesinin yerini dondur
  put(b) { if (!b.i.length) return null; const ix = Uint32Array.from(b.i), [re, un] = MeshoptEncoder.reorderMesh(ix, true, true), at = Array(un); b.v.forEach((q, k) => { if (re[k] !== 0xffffffff) at[re[k]] = q; });
    const base = this.n; for (const q of at) { this.pos.push(...q.slice(0, 4)); this.nrm.push(...q.slice(4, 8)); this.bake.push(...q.slice(8, 12)); } this.n += un; return this.list(Array.from(ix, (k) => k + base)); }
  list(a) { const s = this.idx.length; for (const k of a) this.idx.push(k); return [s, a.length]; }
  xyz(k) { const p = this.pos, s = this.S / 32767; return [p[k * 4] * s, p[k * 4 + 1] * s, p[k * 4 + 2] * s]; }
}
function simplify(B, lists, ratio, err) { // konuma gore kaynastir: keskin kenarlardaki cift noktalar sadelestirmeyi kilitlemesin
  const first = new Map(), src = []; for (const l of lists) if (l) for (let k = l[0]; k < l[0] + l[1]; k++) { const i = B.idx[k], q = `${B.pos[i * 4]},${B.pos[i * 4 + 1]},${B.pos[i * 4 + 2]},${B.pos[i * 4 + 3]}`; if (!first.has(q)) first.set(q, i); src.push(first.get(q)); }
  // her kemik ayri yere konur: tekerlekler yerel konumda ust uste biner
  if (!src.length) return null; const loc = new Map(), P = [], ix = new Uint32Array(src.length); src.forEach((i, k) => { let n = loc.get(i); if (n === undefined) { n = loc.size; loc.set(i, n); const q = B.xyz(i); q[0] += B.pos[i * 4 + 3] * 8; P.push(...q); } ix[k] = n; }); const back = [...loc.keys()];
  const [r] = MeshoptSimplifier.simplify(ix, Float32Array.from(P), 3, Math.max(24, Math.floor(src.length * ratio / 3) * 3), err, ['ErrorAbsolute', 'Prune']); return B.list(Array.from(r, (k) => back[k]));
}
const vert = (B, p, n, mat, bone, col) => { const s = 32767 / B.S; return [...p.map((x) => Math.max(-32767, Math.min(32767, Math.round(x * s)))), bone, ...n.map((x) => Math.round(x * 127)), mat, ...col]; };
const c8 = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));

function finish(B, head, extra = []) {
  const u32 = Uint32Array.from(B.idx), blobs = [MeshoptEncoder.encodeVertexBuffer(new Uint8Array(Int16Array.from(B.pos).buffer), B.n, 8), MeshoptEncoder.encodeVertexBuffer(new Uint8Array(Int8Array.from(B.nrm).buffer), B.n, 4), MeshoptEncoder.encodeVertexBuffer(Uint8Array.from(B.bake), B.n, 4), MeshoptEncoder.encodeIndexBuffer(new Uint8Array(u32.buffer), u32.length, 4), ...extra];
  const H = Buffer.from(JSON.stringify({ ...head, scale: B.S, n: B.n, ni: u32.length, sizes: blobs.map((b) => b.length) })), len = Buffer.alloc(4); len.writeUInt32LE(H.length); return Buffer.concat([len, H, ...blobs.map((b) => Buffer.from(b))]);
}

export async function packCar(file) {
  const doc = await io.read(file), B = new Buffers(2.95), buckets = new Map(), decals = [], hubs = {}, flaps = { front: {}, rear: {} }, D = { pos: [], nrm: [], uv: [], idx: [], n: 0 };
  const walk = (node, path) => {
    const P = [...path, node], nm = node.getName(), W = node.getWorldMatrix(); let m;
    if ((m = nm.match(/^hub_(..)$/))) hubs[m[1]] = W.map((x) => +x.toFixed(6)); if ((m = nm.match(/^flap(Front|Rear)_(\d)$/))) flaps[m[1].toLowerCase()][m[2]] = [W[12], W[13], W[14]].map((x) => +x.toFixed(5));
    const mesh = node.getMesh(); if (mesh) {
      const names = P.map((q) => q.getName()), hub = P.find((q) => /^hub_/.test(q.getName())), corner = hub && hub.getName().slice(4); let part = 'core', phase = 0, bone = 0, spin = names.some((q) => /^wheel_/.test(q));
      for (const q of names) { const a = q.match(/^(frontWing|floor|sidepod|rearWing|suspension|powerUnit)_(\d)$/), b = q.match(/^(?:brake|cover)_(\d)_/); if (a) { part = a[1]; phase = +a[2]; bone = BONES[part]; } if (b) { part = 'suspension'; phase = +b[1]; } if (/^flapFront/.test(q)) bone = BONES.flapFront; if (/^flapRear/.test(q)) bone = BONES.flapRear; if (/^spokes/.test(q)) { part = 'suspension'; phase = 1; } }
      if (corner && part === 'core') part = 'wheel'; if (corner) bone = BONES[(spin ? 'w' : 'h') + corner]; const M = hub ? mm(rigidInv(hub.getWorldMatrix()), W) : W; const ex = P.map((q) => q.getExtras()).find((e) => e && e.decal);
      for (const pr of mesh.listPrimitives()) {
        const pos = pr.getAttribute('POSITION'), nor = pr.getAttribute('NORMAL'), col = pr.getAttribute('COLOR_0'), uv = pr.getAttribute('TEXCOORD_0'), ix = pr.getIndices().getArray(), a = [], b = [], c = [], d = []; let mat = pr.getMaterial().getName();
        if (ex) { const base = D.n, n = pos.getCount(), pts = []; for (let i = 0; i < n; i++) { const p = mul(M, pos.getElement(i, a)), q = rot(M, nor.getElement(i, b)); D.pos.push(...vert(B, p, q, 0, bone, []).slice(0, 4)); D.nrm.push(...q.map((x) => Math.round(x * 127)), 0); D.uv.push(...uv.getElement(i, d).slice(0, 2)); }
          for (let k = 0; k < 9; k++) { const i = Math.floor((k + .5) / 9 * n); pts.push([...mul(M, pos.getElement(i, a)), ...rot(M, nor.getElement(i, b))].map((x) => +x.toFixed(4))); } const s = D.idx.length; for (const i of ix) D.idx.push(base + i); D.n += n; decals.push({ zone: ex.zone_name, part, phase, aspect: ex.aspect, i: [s, ix.length], probe: pts }); continue; }
        if (mat === 'TyreBand' && !names.some((q) => /^tyre/.test(q))) mat = 'Accent'; if (mat === 'Light' && names.some((q) => /cockpit/.test(q))) mat = 'Screen'; if (mat === 'Suit' && names.some((q) => /cockpit/.test(q))) mat = 'Headrest';
        const mi = MATS.indexOf(mat), key = `${part}|${phase}|${mi < 2 ? 0 : 1}`; if (mi < 0) throw new Error('malzeme? ' + mat); let bk = buckets.get(key); if (!bk) buckets.set(key, (bk = new Bucket()));
        for (const i of ix) { const e = col ? col.getElement(i, c) : [1, 0, 0]; bk.add(vert(B, mul(M, pos.getElement(i, a)), rot(M, nor.getElement(i, b)), mi, bone, [c8(e[0]), c8(e[1]), 0, 0])); }
      }
    }
    for (const c of node.listChildren()) walk(c, P);
  };
  for (const s of doc.getRoot().listScenes()) for (const n of s.listChildren()) walk(n, []);
  const groups = {}; for (const [k, b] of buckets) { const [part, phase, m] = k.split('|'); ((groups[part] ||= {})[phase] ||= {})[m === '0' ? 'paint' : 'base'] = B.put(b); }
  for (const p in groups) for (const n in groups[p]) { const g = groups[p][n]; g.lod = simplify(B, [g.paint, g.base], p === 'floor' ? .08 : p === 'suspension' || p === 'wheel' ? .10 : .12, .03); }
  // etiket cizgilerinin ucu: parcanin gercek yuzeyindeki nokta (isin burada, bir kez atilir)
  const XS = 1.0667, AN = { frontWing: [[2.16, .22, .52], [.35, 1, .25]], floor: [[.10, .07, .70], [0, .55, 1]], sidepod: [[.05, .52, .66], [0, .35, 1]], rearWing: [[-1.95, .84, .56], [0, 0, 1]], rearWingBack: [[-1.98, .93, .20], [-.55, .8, 0]], suspension: [[1.55, .50, .44], [.2, 1, .1]], powerUnit: [[-.62, .86, .13], [0, .45, 1]] }, anchors = {};
  for (const k in AN) for (let n = 1; n <= 5; n++) { const part = k.replace('Back', ''), [p0, d0] = AN[k], p = [p0[0] * XS, p0[1], p0[2]], l = Math.hypot(...d0), d = d0.map((x) => x / l), o = p.map((x, i) => x + d[i] * .5), g = groups[part][n]; let best = 1.1; for (const L of [g.paint, g.base]) if (L) for (let t = L[0]; t < L[0] + L[1]; t += 3) { if (B.pos[B.idx[t] * 4 + 3] >= 9) continue; const h = hit(o, d.map((x) => -x), B.xyz(B.idx[t]), B.xyz(B.idx[t + 1]), B.xyz(B.idx[t + 2])); if (h !== null && h < best) best = h; } (anchors[k] ||= {})[n] = best < 1.1 ? o.map((x, i) => +(x - d[i] * best).toFixed(4)) : p; }
  const du = Uint32Array.from(D.idx), extra = [MeshoptEncoder.encodeVertexBuffer(new Uint8Array(Int16Array.from(D.pos).buffer), D.n, 8), MeshoptEncoder.encodeVertexBuffer(new Uint8Array(Int8Array.from(D.nrm).buffer), D.n, 4), MeshoptEncoder.encodeVertexBuffer(new Uint8Array(Uint16Array.from(D.uv, (x) => Math.round(Math.max(0, Math.min(1, x)) * 65535)).buffer), D.n, 4), MeshoptEncoder.encodeIndexBuffer(new Uint8Array(du.buffer), du.length, 4)];
  const out = finish(B, { groups, hubs, flaps, decals, dn: D.n, di: du.length, anchors, mats: MATS }, extra); const cnt = (f) => Object.entries(groups).reduce((s, [p, g]) => s + ['paint', 'base', 'lod'].filter(f).reduce((q, k) => q + ((g[p === 'core' || p === 'wheel' ? 0 : 5] || {})[k]?.[1] || 0) / 3, 0), 0);
  console.log(`araba paketi ${(out.length / 1024).toFixed(0)} KB, ${B.n} nokta, evre 5: ${cnt((k) => k !== 'lod')} ucgen, sade hali ${cnt((k) => k === 'lod')}`); return out;
}
function hit(o, d, a, b, c) { const e1 = b.map((x, i) => x - a[i]), e2 = c.map((x, i) => x - a[i]), X = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], p = X(d, e2), det = dot(e1, p); if (Math.abs(det) < 1e-12) return null; const t = o.map((x, i) => x - a[i]), u = dot(t, p) / det; if (u < 0 || u > 1) return null; const q = X(t, e1), v = dot(d, q) / det; if (v < 0 || u + v > 1) return null; const r = dot(e2, q) / det; return r > 1e-5 ? r : null; }

// Garaj esyalari: malzeme palete, pisirilmis isik renge; seviye araligina gore index listeleri
export async function packProps(file) {
  const doc = await io.read(file), B = new Buffers(8), names = [], buckets = new Map(), screens = [];
  for (const node of doc.getRoot().listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; const e = node.getExtras(), M = node.getWorldMatrix(), key = `${e.lo}|${e.hi}`; for (const pr of mesh.listPrimitives()) { const pos = pr.getAttribute('POSITION'), nor = pr.getAttribute('NORMAL'), col = pr.getAttribute('COLOR_0'), uv = pr.getAttribute('TEXCOORD_0'), ix = pr.getIndices().getArray(), a = [], b = [], c = [], d = [], mat = pr.getMaterial().getName();
    if (mat === 'Screen') { for (const i of ix) screens.push({ lo: e.lo, hi: e.hi, v: [...mul(M, pos.getElement(i, a)), ...uv.getElement(i, d)].map((x) => +x.toFixed(4)) }); continue; } let mi = names.indexOf(mat); if (mi < 0) { mi = names.length; names.push(mat); } let bk = buckets.get(key); if (!bk) buckets.set(key, (bk = new Bucket())); for (const i of ix) { const q = col ? col.getElement(i, c) : [.5, .5, .5]; bk.add(vert(B, mul(M, pos.getElement(i, a)), rot(M, nor.getElement(i, b)), mi, 0, [c8(q[0]), c8(q[1]), c8(q[2]), 0])); } } }
  const groups = []; for (const [k, b] of buckets) { const [lo, hi] = k.split('|').map(Number); groups.push({ lo, hi, full: B.put(b) }); } for (const g of groups) g.lod = simplify(B, [g.full], .3, .02);
  const out = finish(B, { groups, mats: names, screens }); console.log(`garaj paketi ${(out.length / 1024).toFixed(0)} KB, ${B.n} nokta`); return out;
}
