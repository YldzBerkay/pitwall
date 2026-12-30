// Oynatilabilir araba: evreler, renkler, sponsorlar, aktif kanat, tekerlekler.
// Goz onunde uc cizim vardir (boya, palet, reklam); golge, temas ve yansima icin tek parca sade model kullanilir.
import * as THREE from 'three';
import { unpack, attributes, Slice } from './buffers.js';
import { rigUniforms, liveryUniforms, paintMaterial, baseMaterial, decalMaterial, depthMaterial, contactMaterial, miniMaterial, probeLivery, PATTERNS, TYRES, MI } from './materials.js';
import { drawSponsor, drawNumber } from './decals.js';

export const PARTS = ['frontWing', 'floor', 'sidepod', 'rearWing', 'suspension', 'powerUnit'];
const CORNERS = ['FL', 'FR', 'RL', 'RR'], B = { frontWing: 1, flapFront: 2, rearWing: 3, flapRear: 4, floor: 5, sidepod: 6, powerUnit: 7, suspension: 8, wheel: 9, hub: 13 };
export const DEFAULT = {
  colors: { primary: '#0B5FD9', secondary: '#FFFFFF', accent: '#FF7A1A' }, pattern: 'sweep', number: 7,
  parts: { frontWing: 1, floor: 1, sidepod: 1, rearWing: 1, suspension: 1, powerUnit: 1 }, tyre: 'soft', sponsors: {}, helmet: null,
};
// reklam atlasi (2048 x 1024): bolge -> x, y, en, boy
const CELL = {
  sidepodL: [0, 0, 1000, 180], sidepodR: [1024, 0, 1000, 180], engineCoverL: [0, 196, 620, 156], engineCoverR: [636, 196, 620, 156], rearWingMain: [1272, 196, 752, 100], frontWingFlap: [1272, 312, 500, 170],
  rearWingEndplateL: [0, 368, 400, 200], rearWingEndplateR: [416, 368, 400, 200], noseTop: [832, 368, 300, 180], halo: [1148, 498, 620, 78], mirrors: [1784, 312, 240, 72],
  numberNose: [0, 584, 272, 256], numberCoverL: [288, 584, 272, 256], numberCoverR: [576, 584, 272, 256],
}, AW = 2048, AH = 856;
const ZONE = { noseTop: 0, numberNose: 0, frontWingFlap: 3.5, sidepodL: 2, sidepodR: 2, engineCoverL: 5, engineCoverR: 5, numberCoverL: 5, numberCoverR: 5, rearWingMain: 4.5, rearWingEndplateL: 4, rearWingEndplateR: 4, halo: 8, mirrors: 9 };

export async function loadCar(b64, renderer) { const raw = await unpack(b64), c = new Car(raw, renderer); c.sibling = () => new Car(raw, renderer, c); return c; }

const clampC = (c) => { c.r = Math.min(.92, Math.max(.012, c.r)); c.g = Math.min(.92, Math.max(.012, c.g)); c.b = Math.min(.92, Math.max(.013, c.b)); return c; };
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Car {
  // from: ayni sahnedeki ilk araba; noktalari onunla paylasir (pit yolunda yan yana birkac takim)
  constructor({ head, vb, ib }, renderer, from = null) {
    this.head = head; this.renderer = renderer; const n = head.n, src = this.src = from ? from.src : ib(3, head.ni), R = this.R = rigUniforms(head.scale), A = this.A = from ? from.A : attributes(vb(0, n, 8), vb(1, n, 4), vb(2, n, 4)); this.k = from ? .5 : 1; this.without = [];
    this.state = structuredClone(DEFAULT); this.root = new THREE.Group(); this.liv = [liveryUniforms(), liveryUniforms()];
    const big = (k) => { let s = 0; for (const p in head.groups) s += Math.max(...Object.values(head.groups[p]).map((g) => g[k]?.[1] || 0)); return s; };
    this.gPaint = new Slice(A, src, big('paint')); this.gBase = new Slice(A, src, big('base')); this.gLod = new Slice(A, src, big('lod'));
    // boyanin iki kopyasi: ikincisi yalniz takim degisirken (isik supurmesi) cizilir
    this.paints = this.liv.map((L) => paintMaterial(R, L)); this.minis = this.liv.map((L) => miniMaterial(R, L)); this.base = baseMaterial(R);
    const mk = (g, m, shadow) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = shadow; o.matrixAutoUpdate = false; return o; };
    this.mPaint = mk(this.gPaint, this.paints[0], true); this.mPaint2 = mk(this.gPaint, this.paints[1], true); this.mPaint2.visible = false; this.mBase = mk(this.gBase, this.base, true); this._decals(ib, vb, from); this.root.add(this.mPaint, this.mPaint2, this.mBase, this.mDecal);
    // yardimci gecislerin modeli: hepsi ayni sade geometri
    const D = depthMaterial(R); for (const o of [this.mPaint, this.mBase]) { o.castShadow = true; o.customDepthMaterial = D; } this.ghost = mk(this.gLod, this.minis[0], false); this.blob = mk(this.gLod, contactMaterial(R), false);
    this.off = {}; for (const p of PARTS) this.off[p] = new THREE.Vector3(); this.hub = {}; for (const c of CORNERS) this.hub[c] = new THREE.Matrix4().fromArray(head.hubs[c]); this.aero = 0; this.angle = [0, 0, 0, 0]; this.steerA = 0; this.only = null; this.pose = { camber: [.052, .026], sink: .007, rake: .0075, ride: .004 };      // on 3, arka 1,5 derece kamber; hafif burun asagi durus
    this.apply({});
  }
  _decals(ib, vb, from) {
    if (!from) this._decalPoints(ib, vb); else { this.dA = from.dA; this.dI = from.dI; }
    this.gDecal = new Slice(this.dA, this.dI, this.head.di);
    this.cv = document.createElement('canvas'); this.cv.width = AW * this.k; this.cv.height = AH * this.k; this.tmp = from ? from.tmp : document.createElement('canvas'); for (const c of [this.cv, this.tmp]) c.getContext('2d', { willReadFrequently: true });      // islemcide kalsin: dokuya kopyasi beklemesin
    const t = this.atlas = new THREE.CanvasTexture(this.cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.mDecal = new THREE.Mesh(this.gDecal, decalMaterial(this.R, t)); this.mDecal.frustumCulled = false; this.mDecal.renderOrder = 2; this.mDecal.receiveShadow = true; this.mDecal.matrixAutoUpdate = false;
  }
  _decalPoints(ib, vb) {
    const h = this.head, uv = new Uint16Array(vb(6, h.dn, 4)), U = new Float32Array(h.dn * 2), idx = ib(7, h.di), done = new Uint8Array(h.dn);
    for (const d of h.decals) { const c = CELL[d.zone], px = 2; for (let k = d.i[0]; k < d.i[0] + d.i[1]; k++) { const i = idx[k]; if (done[i]) continue; done[i] = 1; U[i * 2] = (c[0] + px + uv[i * 2] / 65535 * (c[2] - px * 2)) / AW; U[i * 2 + 1] = (c[1] + px + uv[i * 2 + 1] / 65535 * (c[3] - px * 2)) / AH; } for (const p of d.probe) p.push(ZONE[d.zone] ?? 0); }
    const A = this.dA = attributes(vb(4, h.dn, 8), vb(5, h.dn, 4)); A.uv = new THREE.BufferAttribute(U, 2); delete A.aMat; this.dI = idx;
  }

  // yardimci modelleri arabanin yerine koy (kendi sahnelerinde dururlar)
  follow() { this.root.updateWorldMatrix(true, false); for (const o of [this.ghost, this.blob]) { o.matrix.copy(this.root.matrixWorld); o.matrixWorldNeedsUpdate = true; } }

  // --- gorunen parcalarin listesi
  group(p) { return this.head.groups[p]?.[p === 'core' || p === 'wheel' ? 0 : this.state.parts[p]]; }
  compose() {
    const on = this.only ? (this.only === 'suspension' ? ['suspension', 'wheel'] : [this.only]) : ['core', 'wheel', ...PARTS].filter((p) => !this.without.includes(p)), g = on.map((p) => this.group(p)).filter(Boolean);
    this.gPaint.set(g.map((q) => q.paint)); this.gBase.set(g.map((q) => q.base)); this.gLod.set(g.map((q) => q.lod)); this.gDecal.set(this.head.decals.filter((d) => this._shown(d)).map((d) => d.i));
  }
  _shown(d) { if (d.phase && this.state.parts[d.part] !== d.phase) return false; if (this.only && d.part !== this.only) return false; if (this.without.includes(d.part)) return false; return /^number/.test(d.zone) ? this.state.number !== '' && this.state.number != null : !!this._sponsor(d.zone); }
  _sponsor(z) { const s = this.state.sponsors; return s[z] ?? (/(L|R)$/.test(z) ? s[z.slice(0, -1)] : undefined); }
  setPart(p, n) { if (this.state.parts[p] === n) return; this.state.parts[p] = n; this.compose(); this.paintDecals(); }

  // --- gorunus
  setLivery(k, colors, pattern) {
    const L = this.liv[k]; clampC(L.uP.value.set(colors.primary)); clampC(L.uS.value.set(colors.secondary)); clampC(L.uA.value.set(colors.accent));
    const i = typeof pattern === 'number' ? pattern : PATTERNS.indexOf(pattern), pat = Math.max(0, i) % PATTERNS.length; for (const m of [this.paints[k], this.minis[k]]) if (m.defines.PAT !== pat) { m.defines.PAT = pat; m.needsUpdate = true; } return pat;
  }
  apply(cfg) {
    const s = this.state; if (cfg.colors) Object.assign(s.colors, cfg.colors); if (cfg.parts) Object.assign(s.parts, cfg.parts); for (const k of ['pattern', 'number', 'tyre', 'helmet']) if (cfg[k] !== undefined && cfg[k] !== null) s[k] = cfg[k]; if (cfg.sponsors) Object.assign(s.sponsors, cfg.sponsors);
    this.pat = this.setLivery(0, s.colors, s.pattern); this.tint(); this.compose(); this.paintDecals(); this.dirty = true;
  }
  tint() {
    const s = this.state, R = this.R, h = s.helmet || { base: s.colors.secondary, accent: s.colors.accent }, pal = (n, c) => { const v = R.uPalA.value[MI[n]], q = new THREE.Color(c); v.set(q.r, q.g, q.b, v.w); };
    R.uHB.value.set(h.base); R.uHA.value.set(h.accent); pal('TyreBand', TYRES[s.tyre] || TYRES.soft); pal('Accent', s.colors.accent); R.uTread.value = s.tyre === 'inter' ? 1 : s.tyre === 'wet' ? 2 : 0;
  }
  // reklam atlasi: murekkep, altindaki boya rengine gore secilir
  paintDecals() {
    const s = this.state, jobs = [], pts = [], seen = new Set(); for (const d of this.head.decals) { if (seen.has(d.zone) || !this._shown(d)) continue; seen.add(d.zone); jobs.push([d, pts.length]); pts.push(...d.probe); }
    const key = JSON.stringify([jobs.map(([d]) => [d.zone, d.phase, this._sponsor(d.zone)]), s.number, s.colors, this.pat]); if (key === this._dk) return; this._dk = key; if (!jobs.length) return;
    const px = probeLivery(this.renderer, this.liv[0], this.pat, pts), G = this.cv.getContext('2d', { willReadFrequently: true }), t = this.tmp; G.setTransform(this.k, 0, 0, this.k, 0, 0); G.clearRect(0, 0, AW, AH);
    for (const [d, i0] of jobs) {
      const c = CELL[d.zone], H = c[3], W = Math.max(8, Math.min(1024, Math.round(H * d.aspect))), L = []; t.width = W; t.height = H; for (let k = 0; k < 9; k++) { const q = (i0 + k) * 4; L.push((.2126 * px[q] + .7152 * px[q + 1] + .0722 * px[q + 2]) / 255); }
      if (/^number/.test(d.zone)) drawNumber(t, String(s.number), s.colors); else drawSponsor(t, this._sponsor(d.zone), s.colors, L); G.drawImage(t, 0, 0, W, H, c[0] + 2, c[1] + 2, c[2] - 4, c[3] - 4);
    }
    this.atlas.needsUpdate = true;
  }

  // --- hareket
  setAero(k) { this.aero = k; this.dirty = true; }          // 0 viraj, 1 duzluk
  spin(a) { for (let i = 0; i < 4; i++) this.angle[i] = (this.angle[i] + (i % 2 ? a : -a)) % (Math.PI * 2); this.dirty = true; }
  steer(a) { this.steerA = a; this.dirty = true; }
  offset(p, x, y, z) { this.off[p].set(x, y, z); this.dirty = true; }
  bones() {
    if (!this.dirty) return false; this.dirty = false; const M = this.R.uB.value, H = this.head, pose = this.pose;
    for (const p of PARTS) M[B[p]].makeTranslation(this.off[p]);
    for (const [k, p, a] of [['flapFront', 'frontWing', .30], ['flapRear', 'rearWing', .50]]) { const c = H.flaps[k === 'flapFront' ? 'front' : 'rear'][this.state.parts[p]], o = this.off[p]; M[B[k]].makeRotationZ(a * this.aero); _m.makeTranslation(-c[0], -c[1], -c[2]); M[B[k]].multiply(_m); M[B[k]].premultiply(_m.makeTranslation(c[0] + o.x, c[1] + o.y, c[2] + o.z)); }
    // govde on aks cevresinde hafifce one egik; tekerlekler yerde kalir
    _r.makeRotationZ(-pose.rake).setPosition(0, pose.ride, 0); const X = H.hubs.FL[12]; _r.multiply(_m.makeTranslation(-X, 0, 0)).premultiply(_m.makeTranslation(X, 0, 0)); M[0].copy(_r); for (let i = 1; i < 9; i++) M[i].premultiply(_r);
    const s = this.off.suspension, out = (Math.abs(s.y) + Math.abs(s.z)) * .7;
    CORNERS.forEach((c, i) => { // gobek: direksiyon + kamber; disa dogru ayrilma sokum animasyonunda
      const f = i < 2, side = i % 2 ? 1 : -1, h = M[B.hub + i]; _r.makeRotationFromEuler(_e.set(-(f ? pose.camber[0] : pose.camber[1]) * side, f ? this.steerA : 0, 0, 'YXZ')); h.copy(this.hub[c]); const x = h.elements[12], y = h.elements[13], z = h.elements[14]; h.setPosition(0, 0, 0); h.premultiply(_r); h.setPosition(x, y - pose.sink, z);
      M[B.wheel + i].copy(h).multiply(_m.makeRotationZ(this.angle[i])); if (out) { h.elements[14] += side * out; M[B.wheel + i].elements[14] += side * out; }
    });
    return true;
  }
  anchor(p, back) { return this.head.anchors[p === 'rearWing' && back ? 'rearWingBack' : p][this.state.parts[p]]; }
  // sade modelin noktalari, araba ekseninde (kadraj icin)
  points(step = 7, clip) {
    const g = this.gLod, I = g.index.array, n = g.drawRange.count, P = g.attributes.position.data.array, S = this.head.scale / 32767, v = new THREE.Vector3(), out = [], seen = new Set();
    for (let k = 0; k < n; k += step) { const i = I[k]; if (seen.has(i)) continue; seen.add(i); v.set(P[i * 4] * S, P[i * 4 + 1] * S, P[i * 4 + 2] * S).applyMatrix4(this.R.uB.value[P[i * 4 + 3]]); if (clip && clip.some((c) => v.x * c[0] + v.y * c[1] + v.z * c[2] + c[3] < 0)) continue; out.push([v.x, v.y, v.z]); } return out;
  }
  triangles() { return Math.round((this.gPaint.drawRange.count + this.gBase.drawRange.count + this.gDecal.drawRange.count) / 3); }
}
