// Living people in metres, for any three.js scene: one skeleton, moves worked out beforehand (pisir.mjs), life added here: breath, blinks, glances, a look at something, a mouth that talks.
// Uses three as a peer, loads nothing by itself, needs no page. See ../README.md, "Canlı insanlar".
import * as THREE from 'three';
import { open, shape } from '../web/parca.js';
import { figureOf } from '../web/beden.js';
import { DYES, beardOf, scalpOf } from '../web/boya.js';
import { CAST, needs as light } from './kadro.mjs';
import { SKIN, CLOTH, HAIR, THING, colours } from './malzeme.js';
import { gunOf, micOf, tabletOf, badgeOf, join } from './esya.js';

export { CAST };
const movesFile = (p) => `hareket_${p.look.body}_${p.look.figure.replace('uzun_', '')}_${p.look.outfit}`;
/** the packed files a person is made of */
export const needs = (spec) => [...light(spec), movesFile(spec)].map((n) => `${n}.bin`);

// ---- files are shared by everybody who wears them and go when nobody does
const shelf = new Map();
function take(name, parts) { let f = shelf.get(name); if (!f) { f = { users: 0, bytes: 0, out: {} }; f.data = Promise.resolve(parts(`${name}.bin`)).then((b) => { f.bytes = b.byteLength; return open(b); }); shelf.set(name, f); f.data.catch(() => shelf.delete(name)); } f.users++; return f; }
function give(name) { const f = shelf.get(name); if (!f || --f.users > 0) return; shelf.delete(name); f.data.then((d) => { for (const t of Object.values(d.tex || {})) { t.dispose(); t.image?.close?.(); } for (const g of Object.values(f.out)) g.dispose?.(); }).catch(() => {}); }

const lerp = (a, b, t) => a + (b - a) * t; const clamp = (x, a, b) => (x < a ? a : x > b ? b : x); const soft = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); }; const D = Math.PI / 180;
const dice = (seed) => { let s = seed % 2147483647 || 7; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
/** a value that follows its goal like something with weight: no jump, no stop */
const spring = (f, k) => ({ x: 0, v: 0, go(to, dt) { const w = 2 * Math.PI * f; const a = (to - this.x) * w * w - 2 * k * w * this.v; this.v += a * dt; this.x += this.v * dt; return this.x; } });
/** a blink: falls fast, comes up slowly (web/act.js) */
const lidAt = (d) => (d < -0.075 ? 0 : d < 0 ? soft((d + 0.075) / 0.075) : d < 0.045 ? 1 : d < 0.42 ? Math.exp(-(d - 0.045) / 0.05) : 0);
const FACES = ['smile', 'mouthw', 'brow', 'browtilt', 'cheek', 'open'];
/** what comes after a round of standing about: mostly the same, sometimes the other one, now and then a hand to the headphones */
const IDLE = new Set(['idle_a', 'idle_b']);

/** the skeleton as plain numbers: rows of 3 by 4 */
class Frame {
  constructor(bones, bind) {
    const up = (h) => [h[0], h[2], -h[1]]; const B = bones.bones; this.names = B.map((b) => b.name); this.n = B.length; this.at = Object.fromEntries(this.names.map((x, i) => [x, i])); this.parent = Int16Array.from(B, (b) => (b.parent ? this.at[b.parent] : -1)); this.head = B.map((b) => up(b.head)); this.off = new Float32Array(this.n * 3); B.forEach((_, i) => { const p = this.parent[i]; for (let c = 0; c < 3; c++) this.off[i * 3 + c] = this.head[i][c] - (p < 0 ? 0 : this.head[p][c]); });
    this.helps = B.flatMap((b, i) => (b.helps ? [[i, this.at[b.helps], b.share]] : [])); const all = this.n + 2; this.q = new Float32Array(all * 4); this.p = new Float32Array(all * 3); this.W = new Float32Array(all * 12); this.inv = new Float32Array(all * 12); const m = new THREE.Matrix4(); const t = new THREE.Matrix4();
    for (let i = 0; i < all; i++) { m.identity(); if (i < this.n) { const h = this.head[i]; m.makeTranslation(-h[0], -h[1], -h[2]); if (bind) m.multiply(bind[i]); } m.multiply(t.makeScale(2, 2, 2)); const e = m.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.inv[i * 12 + r * 4 + c] = e[c * 4 + r]; }
    this.hands(bones);
  }

  /** how fingers close: axes and the closed thumb, as in web/motion.js */
  hands(json) {
    const up = (h) => new THREE.Vector3(h[0], h[2], -h[1]); this.fingers = []; for (const [k, side] of [[1, 'left'], [-1, 'right']]) {
      const across = up(json.across).multiply(new THREE.Vector3(k, 1, 1)).normalize(); const H = (b) => new THREE.Vector3(...this.head[this.at[b]]); const out = [];
      for (const f of ['Index', 'Middle', 'Ring', 'Little']) { const j = ['Proximal', 'Intermediate', 'Distal'].map((p) => this.at[`${side}${f}${p}`]); const pts = [...['Proximal', 'Intermediate', 'Distal'].map((p) => H(`${side}${f}${p}`)), up(json.tips[`${side}${f}`])]; out.push({ j, axes: j.map((_, x) => { const d = pts[x + 1].clone().sub(pts[x]).normalize(); return across.clone().addScaledVector(d, -across.dot(d)).normalize().multiplyScalar(k); }), side: across.clone().cross(pts[1].clone().sub(pts[0]).normalize()).normalize() }); }
      const armL = H(`${side}LowerArm`).sub(H(`${side}UpperArm`)).normalize(); const palm = across.clone().cross(armL).normalize(); if (palm.x * k > 0) palm.negate(); const pts = [...['Proximal', 'Intermediate', 'Distal'].map((p) => H(`${side}Thumb${p}`)), up(json.tips[`${side}Thumb`])]; const before = new THREE.Quaternion(); const fist = [[0.72, 0.62, 0.05], [0.55, 0.45, 0.70], [0.12, 0.12, 0.98]].map(([a, n, b], x) => { const to = new THREE.Vector3().addScaledVector(armL, a).addScaledVector(palm, n).addScaledVector(across, b).normalize(); const w = new THREE.Quaternion().setFromUnitVectors(pts[x + 1].clone().sub(pts[x]).normalize(), to); const q = before.clone().invert().multiply(w); before.copy(w); return q; });
      this.fingers.push({ out, thumb: ['Proximal', 'Intermediate', 'Distal'].map((p) => this.at[`${side}Thumb${p}`]), fist: fist.map((q) => ({ x: q.x, y: q.y, z: q.z, a: Math.acos(clamp(q.w, -1, 1)) })), now: new Float32Array(6).fill(9) });
    }
  }

  /** v: thumb, index, middle, ring, little (hundredths closed), spread (tenths of a degree) */
  close(side, v, o) {
    const F = this.fingers[side]; let same = true; for (let i = 0; i < 6; i++) if (Math.abs(F.now[i] - v[o + i]) > 0.3) same = false; if (same) return; for (let i = 0; i < 6; i++) F.now[i] = v[o + i]; const { q } = this;
    F.thumb.forEach((j, x) => { const f = F.fist[x]; const s = Math.sin(f.a) || 1; const w = (v[o] / 100) * f.a; const k = Math.sin(w) / s; q[j * 4] = f.x * k; q[j * 4 + 1] = f.y * k; q[j * 4 + 2] = f.z * k; q[j * 4 + 3] = Math.cos(w); }); const curl = [62, 88, 52]; const wide = [1, 0.1, -0.7, -1.6];
    F.out.forEach((f, i) => { f.j.forEach((j, x) => { const a = (curl[x] * v[o + i + 1] * D) / 200; const s = Math.sin(a); const A = f.axes[x]; q[j * 4] = A.x * s; q[j * 4 + 1] = A.y * s; q[j * 4 + 2] = A.z * s; q[j * 4 + 3] = Math.cos(a); }); const a = (wide[i] * v[o + 5] * D) / 20; const s = Math.sin(a); turnBefore(q, f.j[0], f.side.x * s, f.side.y * s, f.side.z * s, Math.cos(a)); });
  }

  /** from the turns of the bones to their places; out: what the graphics chip gets (columns of 4 by 4) */
  world(from, to) {
    const { q, p, W, parent } = this; for (let i = from; i < to; i++) {
      const x = q[i * 4]; const y = q[i * 4 + 1]; const z = q[i * 4 + 2]; const w = q[i * 4 + 3]; const x2 = x + x; const y2 = y + y; const z2 = z + z; const a = 1 - (y * y2 + z * z2); const b = x * y2 - w * z2; const c = x * z2 + w * y2; const d = x * y2 + w * z2; const e = 1 - (x * x2 + z * z2); const f = y * z2 - w * x2; const g = x * z2 - w * y2; const h = y * z2 + w * x2; const k = 1 - (x * x2 + y * y2); const X = p[i * 3]; const Y = p[i * 3 + 1]; const Z = p[i * 3 + 2]; const o = i * 12; const u = parent[i] * 12;
      if (u < 0) { W[o] = a; W[o + 1] = b; W[o + 2] = c; W[o + 3] = X; W[o + 4] = d; W[o + 5] = e; W[o + 6] = f; W[o + 7] = Y; W[o + 8] = g; W[o + 9] = h; W[o + 10] = k; W[o + 11] = Z; continue; }
      for (let r = 0; r < 12; r += 4) { const A = W[u + r]; const B = W[u + r + 1]; const C = W[u + r + 2]; W[o + r] = A * a + B * d + C * g; W[o + r + 1] = A * b + B * e + C * h; W[o + r + 2] = A * c + B * f + C * k; W[o + r + 3] = A * X + B * Y + C * Z + W[u + r + 3]; }
    }
  }

  send(out) { const { W, inv } = this; const n = this.n + 2; for (let i = 0; i < n; i++) { const o = i * 12; const t = i * 16; for (let r = 0; r < 3; r++) { const A = W[o + r * 4]; const B = W[o + r * 4 + 1]; const C = W[o + r * 4 + 2]; out[t + r] = A * inv[o] + B * inv[o + 4] + C * inv[o + 8]; out[t + 4 + r] = A * inv[o + 1] + B * inv[o + 5] + C * inv[o + 9]; out[t + 8 + r] = A * inv[o + 2] + B * inv[o + 6] + C * inv[o + 10]; out[t + 12 + r] = A * inv[o + 3] + B * inv[o + 7] + C * inv[o + 11] + W[o + r * 4 + 3]; } out[t + 15] = 1; } }
}
/** q[i] = (x y z w) * q[i] */
function turnBefore(q, i, x, y, z, w) { const o = i * 4; const a = q[o]; const b = q[o + 1]; const c = q[o + 2]; const d = q[o + 3]; q[o] = w * a + x * d + y * c - z * b; q[o + 1] = w * b - x * c + y * d + z * a; q[o + 2] = w * c + x * b - y * a + z * d; q[o + 3] = w * d - x * a - y * b - z * c; }
function yawPitch(q, i, yaw, pitch, roll = 0) { const a = yaw / 2; const b = pitch / 2; turnBefore(q, i, Math.sin(b), 0, 0, Math.cos(b)); turnBefore(q, i, 0, Math.sin(a), 0, Math.cos(a)); if (roll) turnBefore(q, i, 0, 0, Math.sin(roll / 2), Math.cos(roll / 2)); }

/** the numbers of one move at one moment: turns, places, fingers, face, eyes */
class Moment { constructor(m) { this.q = new Float32Array(m.q.length * 4); this.p = new Float32Array(m.p.length * 3); this.x = new Float32Array(12); this.f = new Float32Array(Object.keys(m.face).length); this.g = new Float32Array(2); } }
function read(c, t, M) {
  const n = c.n; let u = (t / c.s) * n; if (c.end) u = Math.min(u, n - 1.001); u = ((u % n) + n) % n; const k = Math.floor(u); const j = (k + 1) % n; const f = u - k; const w = 1 - f;
  { const { q } = c; const o = M.q; const L = o.length; const a = k * L; const b = j * L; for (let i = 0; i < L; i += 4) { const x = q[a + i] * w + q[b + i] * f; const y = q[a + i + 1] * w + q[b + i + 1] * f; const z = q[a + i + 2] * w + q[b + i + 2] * f; const v = q[a + i + 3] * w + q[b + i + 3] * f; const l = 1 / Math.sqrt(x * x + y * y + z * z + v * v); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = v * l; } }
  for (const s of ['p', 'x', 'f', 'g']) { const v = c[s]; const o = M[s]; const L = o.length; const a = k * L; const b = j * L; for (let i = 0; i < L; i++) o[i] = v[a + i] * w + v[b + i] * f; }
}
function blend(A, B, w) { // A moves towards B
  const a = A.q; const b = B.q; for (let i = 0; i < a.length; i += 4) { const d = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3]; const s = d < 0 ? -w : w; const r = 1 - w; const x = a[i] * r + b[i] * s; const y = a[i + 1] * r + b[i + 1] * s; const z = a[i + 2] * r + b[i + 2] * s; const v = a[i + 3] * r + b[i + 3] * s; const l = 1 / Math.sqrt(x * x + y * y + z * z + v * v); a[i] = x * l; a[i + 1] = y * l; a[i + 2] = z * l; a[i + 3] = v * l; }
  for (const k of ['p', 'x', 'f', 'g']) { const x = A[k]; const y = B[k]; for (let i = 0; i < x.length; i++) x[i] += (y[i] - x[i]) * w; }
}

const V = new THREE.Vector3(); const V2 = new THREE.Vector3(); const I4 = new THREE.Matrix4();

export async function makePerson(spec, parts) {
  const names = needs(spec).map((n) => n.slice(0, -4)); const files = names.map((n) => take(n, parts)); let got; try { got = await Promise.all(files.map((f) => f.data)); } catch (e) { names.forEach(give); throw e; }
  const part = (re) => { const i = names.findIndex((n) => re.test(n)); return i < 0 ? null : { ...got[i], name: names[i], file: files[i] }; };
  return new Person(spec, { body: part(/^govde_/), face: part(/^yuz_/), tone: part(/^ten_/), eyes: part(/^goz_/), cloth: part(/^kiyafet_/), hair: part(/^sac_/), head: part(/^aks_(sapka|kulaklik)_/), glasses: part(/^aks_.*gozlu/), moves: part(/^hareket_/) }, names);
}

export class Person {
  constructor(spec, w, names) {
    const l = spec.look; this.spec = spec; this.id = spec.id; this.names = names; const shapeOf = figureOf(w.body.bones, l.figure); this.frame = new Frame(shapeOf.bones, shapeOf.bind); const F = this.frame; this.rnd = dice([...spec.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 17)); for (let i = 0; i < 9; i++) this.rnd();
    this.kit = colours(); this.object = new THREE.Group(); this.object.name = `person_${spec.id}`; const inner = (this.inner = new THREE.Group()); this.object.add(inner);
    // ---- the four meshes
    const dummy = Array.from({ length: F.n + 2 }, () => new THREE.Bone()); const sk = (this.skeleton = new THREE.Skeleton(dummy, dummy.map(() => I4))); sk.update = () => { if (sk.boneTexture && this.fresh) { sk.boneTexture.needsUpdate = true; this.fresh = false; } }; this.tris = 0; this.meshes = [];
    const add = (name, g, m, cast = true) => { const q = new THREE.SkinnedMesh(g, m); q.name = name; q.bindMode = 'detached'; q.skeleton = sk; q.bindMatrix.identity(); q.bindMatrixInverse.identity(); q.castShadow = cast; q.receiveShadow = true; q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.35); q.boundingBox = new THREE.Box3(new THREE.Vector3(-0.9, -0.1, -0.9), new THREE.Vector3(0.9, 2.2, 0.9)); inner.add(q); this.meshes.push(q); this.tris += Math.min(g.index.count, g.drawRange.count === Infinity ? g.index.count : g.drawRange.count) / 3; return q; };
    const kind = l.outfit; const { deep } = w.tone; const beard = l.beard && beardOf(l.beard, l.beardColor || l.hairColor, l.skin); const buzz = l.hair === 'sifir' ? DYES[l.hairColor].c.map((x) => { const v = x * (Math.max(...DYES[l.hairColor].c) < 0.25 ? 0.42 : 0.72); return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) : null; const grid = { ...w.face.grid, f: w.face.a.G };
    this.skin = SKIN({ map: w.tone.tex.map, normal: w.body.tex.normal, eyes: w.eyes.tex.eyes, eye: w.eyes.eye, deep, beard, buzz, rx: l.body === 'kiz' ? 0.036 : 0.040, lids: lidsOf(w.tone, w.body.a) }); const g = skinOf(w.body, w.face, beard, buzz); if (/tulum|sunucu/.test(kind)) g.setDrawRange(0, w.body.tall * 3); this.head = add('skin', g, this.skin.mat); this.head.morphTargetInfluences = FACES.map(() => 0); this.head.morphTargetDictionary = Object.fromEntries(FACES.map((k, i) => [k, i]));
    const cg = (w.cloth.file.out.g ||= clothOf(w.cloth)); add('cloth', cg, CLOTH({ map: w.cloth.tex.map, mask: w.cloth.tex.mask, normal: w.cloth.tex.normal, kit: this.kit }));
    if (w.hair) { const h = shape(w.hair.a); bend(h, grid); const dye = DYES[l.hairColor]; add('hair', h, HAIR({ lum: w.hair.tex.lum, normal: w.hair.tex.normal, dye, ref: w.hair.ref, under: scalpOf(dye.c) })); }
    const things = []; const B = { body: l.body, n: F.n, head: F.at.head, grid, chin: w.body.bones.chin }; if (w.glasses) things.push(accOf(w.glasses.a, null)); if (w.head) { things.push(accOf(w.head.a, grid)); if (/kulaklik/.test(w.head.name)) things.push(...micOf(w.head.a, B, bend)); else things.push(...badgeOf(w.head.a, B, bend)); }
    const M = w.moves; const has = Object.values(M.clips).map((c) => c.prop); if (has.includes('tablet') && spec.role !== 'manager') things.push(...tabletOf(F.n)); if (has.includes('gun') && spec.role === 'staff') things.push(...gunOf(F.n + 1)); if (things.length) add('things', join(things), THING(this.kit), false);
    // ---- size: soles on the floor, as tall as the list says
    const top = l.body === 'kiz' ? 1.4885 : 1.5597; const hb = shapeOf.bind ? V.set(0, top, 0).applyMatrix4(shapeOf.bind[F.at.head]).y : top; const low = -(w.cloth.file.out.low ??= lowOf(w.cloth.a)); const size = (this.size = spec.height / (hb + 0.012 + low)); inner.scale.setScalar(size); inner.position.y = low * size;
    // ---- moves
    this.moves = {}; this.names3 = M.q; for (const [k, c] of Object.entries(M.clips)) { this.moves[k] = { ...c, name: k, q: M.a[`q_${k}`], p: M.a[`p_${k}`], x: M.a[`x_${k}`], f: M.a[`f_${k}`], g: M.a[`g_${k}`] }; }
    this.jq = Int16Array.from(M.q, (b) => F.at[b]); this.jp = Int16Array.from(M.p, (b) => F.at[b]); this.fmax = Object.values(M.face); this.fkey = Object.fromEntries(Object.keys(M.face).map((k, i) => [k, i])); this.A = new Moment(M); this.B = new Moment(M); this.prop = M.prop; this.scale3 = M.scale;
    for (let i = 0; i < F.n + 2; i++) { F.q[i * 4 + 3] = 1; for (let c = 0; c < 3; c++) F.p[i * 3 + c] = i < F.n ? F.off[i * 3 + c] : 0; } this.chain = ['root', 'hips', 'spine', 'chest', 'upperChest', 'neck', 'head'].map((b) => F.at[b]);
    this.yaw = spring(1.15, 0.92); this.pitch = spring(1.25, 0.95); this.sway = [this.rnd() * 9, this.rnd() * 9, this.rnd() * 9]; this.time = this.rnd() * 20; this.near = { yaw: 0, pitch: 0, until: 0, next: 2 + this.rnd() * 4 }; this.blinkAt = this.time + 0.6 + this.rnd() * 2.5; this.eye = { x: 0, y: 0, tx: 0, ty: 0, next: 0 }; this.mouth = { open: 0, to: 0, until: 0, wide: 0, rest: 0 }; this.goal = null; this.goalW = 0; this.feel = { smile: 0, brow: 0, tilt: 0 }; this.moodTo = this.feel; this.lag = { x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0 }; this.speaking = null;
    this.stats = { tris: Math.round(this.tris), calls: this.meshes.length, bytes: names.reduce((a, n) => a + (shelf.get(n)?.bytes || 0), 0), ms: 0 }; this.play(this.moves.idle_a ? 'idle_a' : Object.keys(this.moves)[0], { fade: 0, at: this.rnd() * 6 }); this.update(0.001);
  }

  get clips() { return Object.keys(this.moves); }
  get stride() { return (this.moves.walk?.stride || 0) * this.size; } // metres in one round of `walk`
  dress(team) { this.kit.set(team); return this; }

  play(name, { loop = true, fade = 0.3, at = 0, speed = 1 } = {}) {
    const c = this.moves[name]; if (!c) return false; const far = (k) => k === 'kneel_work' || k === 'stand_work' || !!this.moves[k]?.sit; if (fade > 0 && this.cur && far(name) !== far(this.cur.c.name)) fade = Math.max(fade, 0.9); /* nobody kneels down in a third of a second */ this.wanted = name; this.loop = loop; if (this.cur) { this.old = fade > 0 ? { ...this.cur } : null; this.fade = fade; this.fadeT = 0; } this.cur = { c, t: at % c.s, speed: speed * (IDLE.has(name) || c.speaks ? 0.94 + 0.12 * this.rnd() : 1), base: speed }; this.idle = true; return true;
  }

  /** where head and eyes go: a point in the world, or null */
  look(p) { if (p) (this.goal ||= new THREE.Vector3()).copy(p); else this.goal = null; return this; }
  /** a feeling on top of every clip, comes softly: {smile, brow, tilt} (metres of the corner of the mouth and the brow, degrees), or null */
  mood(m) { this.moodTo = { smile: 0, brow: 0, tilt: 0, ...m }; return this; }
  /** the mouth moves although the clip does not talk, or keeps still although it does; null: as the clip says */
  talk(on = null) { this.speaking = on; return this; }

  update(dt) {
    if (!(dt > 0) || !this.cur) return false; const t0 = performance.now(); dt = Math.min(dt, 0.1); this.time += dt; const { cur, A, B, frame: F } = this; cur.t += dt * cur.speed;
    if (cur.t >= cur.c.s) { // a round is over
      const over = cur.t - cur.c.s; if (!this.loop) { const back = this.moves.idle_a ? 'idle_a' : cur.c.name; this.play(back, { fade: 0.45, at: 0 }); } else if (IDLE.has(this.wanted)) { const r = this.rnd(); const other = this.wanted === 'idle_a' ? 'idle_b' : 'idle_a'; const next = this.moves.headset && cur.c.name !== 'headset' && r < 0.16 ? 'headset' : r < 0.42 ? other : this.wanted; this.old = { ...cur, t: cur.c.s - 1e-3, speed: 0 }; this.fade = 0.5; this.fadeT = 0; this.cur = { c: this.moves[next], t: over, speed: 0.92 + 0.16 * this.rnd(), base: 1 }; } else { cur.t = over; if (cur.c.speaks || cur.c.name === 'arms_crossed' || cur.c.prop) cur.speed = cur.base * (0.94 + 0.12 * this.rnd()); }
    }
    const now = this.cur; read(now.c, now.t, A); if (this.old) { this.fadeT += dt; const w = this.fade > 0 ? soft(this.fadeT / this.fade) : 1; if (w >= 1) this.old = null; else { this.old.t += dt * this.old.speed; read(this.old.c, this.old.t, B); blend(B, A, w); this.swap(); } } const M = this.A;
    const { q, p, off } = F; const { jq, jp } = this; for (let i = 0; i < jq.length; i++) { const o = jq[i] * 4; q[o] = M.q[i * 4]; q[o + 1] = M.q[i * 4 + 1]; q[o + 2] = M.q[i * 4 + 2]; q[o + 3] = M.q[i * 4 + 3]; } for (let i = 0; i < jp.length; i++) { const o = jp[i] * 3; for (let c = 0; c < 3; c++) p[o + c] = off[o + c] + M.p[i * 3 + c] / 32767; } F.close(0, M.x, 0); F.close(1, M.x, 6);
    // ---- nobody stands quite still: three slow waves that never meet again
    const T = this.time; const [s1, s2, s3] = this.sway; const still = now.c.name === 'walk' ? 0.2 : 1; yawPitch(q, F.at.spine, 0.012 * still * Math.sin(T * 0.53 + s1), 0.008 * still * Math.sin(T * 0.71 + s2), 0.008 * still * Math.sin(T * 0.43 + s3)); yawPitch(q, F.at.head, 0.016 * Math.sin(T * 0.61 + s2) + 0.008 * Math.sin(T * 1.37 + s1), 0.010 * Math.sin(T * 0.83 + s3), 0.010 * Math.sin(T * 0.47 + s1));
    this.attend(dt, now); const { helps } = F; for (let i = 0; i < helps.length; i++) { const [a, b, k] = helps[i]; share(q, a, b, k); p[a * 3] = p[b * 3]; p[a * 3 + 1] = p[b * 3 + 1]; p[a * 3 + 2] = p[b * 3 + 2]; }
    this.strands(dt); F.world(0, F.n); this.hold(now); F.send(this.skeleton.boneMatrices); this.fresh = true; this.express(dt, now, M); const ms = performance.now() - t0; this.stats.ms = this.stats.ms ? this.stats.ms * 0.95 + ms * 0.05 : ms; return true;
  }
  swap() { const a = this.A; this.A = this.B; this.B = a; }

  /** head and eyes: at what they were told to look at, else here and there */
  attend(dt, now) {
    const F = this.frame; const { q } = F; const n = this.near; const T = this.time; const busy = now.c.name === 'walk' || now.c.prop === 'gun';
    if (T > n.next) { if (n.until < T && !busy) { n.yaw = (this.rnd() - 0.5) * 36 * D; n.pitch = (this.rnd() - 0.55) * 12 * D; n.until = T + (this.goal ? 0.6 + this.rnd() * 0.9 : 0.7 + this.rnd() * 1.8); n.next = n.until + (this.goal ? 4 : 1.8) + this.rnd() * 5; this.near.lead = T; } else { n.next = T + 1; } } const on = T < n.until && !busy; let yaw = on ? n.yaw * 0.72 : 0; let pitch = on ? n.pitch * 0.7 : 0; let ex = on ? n.yaw * 0.40 : 0; let ey = on ? -n.pitch * 0.3 : 0;
    this.goalW = clamp(this.goalW + (this.goal ? dt : -dt) / 0.5, 0, 1); if (this.goal) { this.last ||= new THREE.Vector3(); this.last.copy(this.goal); }
    if (this.goalW > 0 && this.last) {
      for (let i = 0; i < 7; i++) F.world(this.chain[i], this.chain[i] + 1); const W = F.W; const h = F.at.head * 12; const c = F.at.upperChest * 12; this.inner.worldToLocal(V.copy(this.last)); V2.set(W[h + 3] + W[h + 1] * 0.09 + W[h + 2] * 0.05, W[h + 7] + W[h + 5] * 0.09 + W[h + 6] * 0.05, W[h + 11] + W[h + 9] * 0.09 + W[h + 10] * 0.05); V.sub(V2); const chest = Math.atan2(W[c + 2], W[c + 10]); const hy = Math.atan2(W[h + 2], W[h + 10]) - chest; const hp = Math.atan2(W[h + 6], Math.hypot(W[h + 2], W[h + 10])); let wy = Math.atan2(V.x, V.z) - chest; wy = Math.atan2(Math.sin(wy), Math.cos(wy)); const wp = Math.atan2(V.y, Math.hypot(V.x, V.z)); const far = Math.abs(wy) > 2.2 ? 0 : 1; const gy = clamp(wy, -66 * D, 66 * D) * far; const gp = clamp(wp, -34 * D, 28 * D) * far; this.off = clamp((this.off || 0) + (on ? dt : -dt) / 0.3, 0, 1); const w = soft(this.goalW) * (1 - 0.65 * this.off); yaw = lerp(yaw, gy * 0.80 - wrap(hy) * 0.85, w); pitch = lerp(pitch, -(gp * 0.75 - hp * 0.85), w); ex = lerp(ex, gy * 0.20, w); ey = lerp(ey, gp * 0.25, w);
    }
    yaw = this.yaw.go(yaw, dt); pitch = this.pitch.go(pitch, dt); yawPitch(q, F.at.upperChest, yaw * 0.10, pitch * 0.05); yawPitch(q, F.at.neck, yaw * 0.36, pitch * 0.35); yawPitch(q, F.at.head, yaw * 0.54, pitch * 0.60); const e = this.eye; const lagY = ex; if (T > e.next) { e.jx = (this.rnd() - 0.5) * 0.07; e.jy = (this.rnd() - 0.5) * 0.035; e.next = T + 0.4 + this.rnd() * 1.7; } e.tx = clamp(lagY / (32 * D) * 0.30 + (e.jx || 0), -0.30, 0.30); e.ty = clamp(ey / (32 * D) * 0.26 + (e.jy || 0), -0.20, 0.20);
  }

  /** hair follows the head a moment later */
  strands(dt) { const F = this.frame; const i = F.at.hair; const h = F.at.head * 12; const { W } = F; const x = W[h + 3] + W[h + 1] * 0.25; const z = W[h + 11] + W[h + 9] * 0.25; const L = this.lag; const vx = clamp((x - L.px) / dt, -2, 2); const vz = clamp((z - L.pz) / dt, -2, 2); L.px = x; L.pz = z; L.vx += (-vx * 5.5 - L.x * 150 - L.vx * 13) * dt; L.vz += (-vz * 5.5 - L.z * 150 - L.vz * 13) * dt; L.x = clamp(L.x + L.vx * dt, -0.16, 0.16); L.z = clamp(L.z + L.vz * dt, -0.16, 0.16); const { q } = F; q[i * 4] = L.z / 2; q[i * 4 + 1] = 0; q[i * 4 + 2] = -L.x / 2; q[i * 4 + 3] = 1; }

  /** what is in the hands; an empty hand has it with size nought */
  hold(now) {
    const F = this.frame; const w = this.old ? soft(this.fadeT / this.fade) : 1; for (const [slot, name, side] of [[0, 'tablet', 'left'], [1, 'gun', 'right']]) { const o = (F.n + slot) * 12; const m = this.prop?.[name]; const a = (now.c.prop === name ? w : 0) + (this.old?.c.prop === name ? 1 - w : 0); if (!m || a < 0.01) { for (let k = 0; k < 12; k++) F.W[o + k] = 0; F.W[o + 7] = 0.9; continue; } const h = F.at[`${side}Hand`] * 12; const W = F.W; for (let r = 0; r < 3; r++) { for (let c = 0; c < 4; c++) { let v = 0; for (let k = 0; k < 3; k++) v += W[h + r * 4 + k] * m[c * 4 + k]; W[o + r * 4 + c] = c < 3 ? v * a : v + W[h + r * 4 + 3]; } } }
  }

  express(dt, now, M) {
    const f = (k) => (M.f[this.fkey[k]] / 127) * this.fmax[this.fkey[k]]; const T = this.time; const e = this.eye; const k = 1 - Math.exp(-dt * 38); const jump = Math.hypot(e.tx - e.x, e.ty - e.y); e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; const gy = (M.g[1] / 127) * 0.3 * (1 - this.goalW); const gx = (M.g[0] / 127) * 0.3 * (1 - this.goalW);
    if (jump > 0.16 && this.rnd() < 0.10 && T > this.blinkAt - 1.2 && T < this.blinkAt - 0.2) this.blinkAt = T + 0.08; let lid = lidAt(T - this.blinkAt); if (T - this.blinkAt > 0.4) { this.blinkAt = T + (this.rnd() < 0.16 ? 0.12 : 1.6 + this.rnd() * 4.2); } lid = Math.max(lid, 0.10 - e.y * 0.55 - gy * 0.6 - (e.y + gy > 0 ? 0 : 0));
    // the mouth: syllables of uneven length and size, words, and a breath between sentences
    const m = this.mouth; const speaks = this.speaking ?? !!now.c.speaks; if (T > m.until) { if (!speaks) { m.to = 0; m.until = T + 0.1; m.left = 0; m.w = 0; } else if (!(m.left > 0)) { m.left = 5 + Math.floor(this.rnd() * 11); m.to = 0; m.until = T + 0.22 + this.rnd() * 0.45; m.w = 0; } else { m.left--; m.shut = !m.shut; m.to = m.shut ? 0.04 + this.rnd() * 0.12 : 0.24 + this.rnd() * 0.62; m.w = (this.rnd() - 0.55) * 0.16; m.until = T + (m.shut ? 0.045 + this.rnd() * 0.04 : 0.075 + this.rnd() * 0.075); } } const r = 1 - Math.exp(-dt * (m.to > m.open ? 26 : 20)); m.open += (m.to - m.open) * r; m.wide += ((m.w || 0) - m.wide) * r;
    const open_ = Math.max(m.open, f('open')); const U = UNIT; const I = this.head.morphTargetInfluences; const q = this.feel; const to = this.moodTo; if (q !== to) { const h = 1 - Math.exp(-dt * 3); this.feel = { smile: lerp(q.smile, to.smile, h), brow: lerp(q.brow, to.brow, h), tilt: lerp(q.tilt, to.tilt, h) }; } const smile = (f('smile') + this.feel.smile) * (1 - 0.35 * open_); I[0] = smile / U.smile; I[1] = (f('mouthw') + m.wide) / U.mouthw; I[2] = (f('brow') + this.feel.brow + 0.006 * Math.sin(T * 0.9 + this.sway[0]) + (speaks ? 0.010 * m.open : 0)) / U.brow; I[3] = (f('browtilt') + this.feel.tilt) / U.browtilt; I[4] = f('cheek'); I[5] = open_; const u = this.skin.u; u.face.value.set(clamp(lid, 0, 1), clamp(f('low') * 0.9 + 0.2 * lid, 0, 1), open_, 0); u.gaze.value.set(clamp(e.x + gx, -0.3, 0.3), clamp(e.y + gy, -0.22, 0.2));
  }

  dispose() { for (const m of this.meshes) { m.material.dispose(); if (m.name !== 'cloth') m.geometry.dispose(); } this.skeleton.boneTexture?.dispose(); this.object.removeFromParent(); this.names.forEach(give); this.names = []; this.cur = null; }
}
const UNIT = { smile: 0.06, mouthw: 0.15, brow: 0.05, browtilt: 10 }; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** a helper bone makes a share of the turn of the joint it helps */
function share(q, a, b, k) { let w = q[b * 4 + 3]; let s = 1; if (w < 0) { w = -w; s = -1; } const an = Math.acos(w > 1 ? 1 : w); if (an < 1e-4) { q[a * 4] = q[a * 4 + 1] = q[a * 4 + 2] = 0; q[a * 4 + 3] = 1; return; } const f = (Math.sin(an * k) / Math.sin(an)) * s; q[a * 4] = q[b * 4] * f; q[a * 4 + 1] = q[b * 4 + 1] * f; q[a * 4 + 2] = q[b * 4 + 2] * f; q[a * 4 + 3] = Math.cos(an * k); }

// ---- shapes
function lowOf(a) { let y = 1e9; for (let i = 1; i < a.P.length; i += 3) y = Math.min(y, a.P[i]); return (y / 32767) * 2; }
function clothOf(c) { const g = shape(c.a); g.userData.shared = true; return g; }

/** the face type bends the space around the head: hair, caps and headphones follow */
function bend(g, L) {
  if (!L) return g; const p = g.getAttribute('position'); const [nx, ny, nz] = L.size; const out = new Float32Array(p.count * 3); const f = L.f;
  for (let v = 0; v < p.count; v++) { const x = p.getX(v) * 2; const y = -p.getZ(v) * 2; const z = p.getY(v) * 2; const a = clamp((x - L.lo[0]) / (L.hi[0] - L.lo[0]), 0, 0.9999) * (nx - 1); const b = clamp((y - L.lo[1]) / (L.hi[1] - L.lo[1]), 0, 0.9999) * (ny - 1); const c = clamp((z - L.lo[2]) / (L.hi[2] - L.lo[2]), 0, 0.9999) * (nz - 1); const i = Math.floor(a); const j = Math.floor(b); const k = Math.floor(c); const u = a - i; const t = b - j; const s = c - k; let dx = 0; let dy = 0; let dz = 0; for (let n = 0; n < 8; n++) { const A = n & 1; const B = (n >> 1) & 1; const C = n >> 2; const w = (A ? u : 1 - u) * (B ? t : 1 - t) * (C ? s : 1 - s) * L.unit; const o = (((i + A) * ny + j + B) * nz + k + C) * 3; dx += w * f[o]; dy += w * f[o + 1]; dz += w * f[o + 2]; } out[v * 3] = (x + dx) / 2; out[v * 3 + 1] = (z + dz) / 2; out[v * 3 + 2] = -(y + dy) / 2; }
  g.setAttribute('position', new THREE.BufferAttribute(out, 3)); return g;
}

function skinOf(body, face, beard, buzz) {
  const a = body.a; const n = a.P.length / 3; const at = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) at[i] = a.P[i] / 32767; const { F, D: d } = face.a; const k = face.big / 32767 / 2; for (let i = 0; i < F.length; i++) for (let c = 0; c < 3; c++) at[F[i] * 3 + c] += d[i * 3 + c] * k;
  const ring = (i) => clamp((0.0245 - Math.abs(a.P[i * 3]) / 32767) / 0.004, 0, 1); const hairs = new Uint8Array(n * 2); const thick = beard?.thick || 0; const only = beard?.only; for (let i = 0; i < n; i++) { const [all, lip, head] = [a.H[i * 3], a.H[i * 3 + 1], a.H[i * 3 + 2]]; hairs[i * 2] = !beard ? 0 : only === 2 ? lip : only === 1 ? Math.min(all, Math.max(lip, 255 * ring(i))) : all; hairs[i * 2 + 1] = buzz ? head : 0; const out = ((thick / 2) * hairs[i * 2] + 0.0011 * hairs[i * 2 + 1]) / 255; if (out) for (let c = 0; c < 3; c++) at[i * 3 + c] += (a.N[i * 3 + c] / 127) * out; }
  const g = shape(a); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('hairs', new THREE.BufferAttribute(hairs, 2, true)); const e = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = (a.E[i * 2] * 3) / 127; const y = (a.E[i * 2 + 1] * 3) / 127; e[i * 4] = x; e[i * 4 + 1] = y; e[i * 4 + 2] = Math.hypot(x, y) < 1.95 ? 1 : 0; e[i * 4 + 3] = (a.L[i] * 9) / 127; } g.setAttribute('marks', new THREE.BufferAttribute(e, 4));
  const { MI } = a; g.morphTargetsRelative = true; g.morphAttributes.position = FACES.map((s) => { const m = new Float32Array(n * 3); const u = body.big[s] / 127 / 2; const v = a[`M_${s}`]; for (let i = 0; i < MI.length; i++) for (let c = 0; c < 3; c++) m[MI[i] * 3 + c] = v[i * 3 + c] * u; return new THREE.BufferAttribute(m, 3); }); turns(g, a.N); return g;
}

/** light must know that a cheek has come forward and a jaw has dropped: how much every shape turns the skin. Points on each other (seams of the picture) turn together */
function turns(g) {
  const P = g.attributes.position.array; const I = g.index.array; const n = P.length / 3; const key = new Map(); const one = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 32767)},${Math.round(P[i * 3 + 1] * 32767)},${Math.round(P[i * 3 + 2] * 32767)}`; const h = key.get(k); if (h === undefined) key.set(k, i); one[i] = h ?? i; }
  const calc = (d) => { const N = new Float32Array(n * 3); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3; const b = I[t + 1] * 3; const c = I[t + 2] * 3; const x = (i, q) => P[i + q] + (d ? d[i + q] : 0); const ux = x(b, 0) - x(a, 0); const uy = x(b, 1) - x(a, 1); const uz = x(b, 2) - x(a, 2); const vx = x(c, 0) - x(a, 0); const vy = x(c, 1) - x(a, 1); const vz = x(c, 2) - x(a, 2); const nx = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz = ux * vy - uy * vx; for (const i of [a, b, c]) { const o = one[i / 3] * 3; N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; } } for (let i = 0; i < n; i++) if (one[i] === i) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; } return N; };
  const flat = calc(null); g.morphAttributes.normal = g.morphAttributes.position.map((m) => { const T = calc(m.array); const A = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) A[i * 3 + q] = T[one[i] * 3 + q] - flat[one[i] * 3 + q]; return new THREE.BufferAttribute(A, 3); });
}

/** things of the head as they are in the file: colours of points, team colours for a cap */
function accOf(a, grid) { const g = shape(a); if (grid) bend(g, grid); const n = a.P.length / 3; const color = new Float32Array(n * 4); const team = new Float32Array(n * 4); const c = new THREE.Color(); for (let i = 0; i < n; i++) { c.setRGB(a.C[i * 4] / 255, a.C[i * 4 + 1] / 255, a.C[i * 4 + 2] / 255, THREE.SRGBColorSpace); color.set([c.r, c.g, c.b, a.R ? a.R[i * 2] / 255 : 0.8], i * 4); if (a.T) team.set([a.T[i * 3] / 255, a.T[i * 3 + 1] / 255, a.T[i * 3 + 2] / 255, 0], i * 4); } if (a.EARS === undefined && !a.T) for (let i = 0; i < n; i++) if (color[i * 4] > 0.2 && color[i * 4 + 2] < 0.2) color.set([0.42, 0.43, 0.46], i * 4); g.setAttribute('color', new THREE.BufferAttribute(color, 4)); g.setAttribute('team', new THREE.BufferAttribute(team, 4)); g.deleteAttribute('uv'); return g; }

/** the skin right above and below the eyes, for the lids: from the picture of this skin, once */
function lidsOf(tone, a) {
  if (tone.file.out.lids) return tone.file.out.lids.v; const usual = [tone.skin, tone.skin]; let v = usual; try {
    const im = tone.tex.map.image; const S = 256; const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S }); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, S, S); const d = x.getImageData(0, 0, S, S).data; const lin = (q) => (q / 255 <= 0.04045 ? q / 255 / 12.92 : ((q / 255 + 0.055) / 1.055) ** 2.4);
    const mean = (lo, hi) => { const L = []; for (let i = 0; i < a.E.length / 2; i++) { const p = (a.E[i * 2] * 3) / 127; const b = (a.E[i * 2 + 1] * 3) / 127; if (Math.abs(p) > 0.75 || b < lo || b > hi) continue; const k = (Math.min(S - 1, Math.floor((a.U[i * 2 + 1] / 65535) * S)) * S + Math.min(S - 1, Math.floor((a.U[i * 2] / 65535) * S))) * 4; L.push([d[k], d[k + 1], d[k + 2]]); } if (L.length < 3) return null; L.sort((p, q) => q[0] + q[1] + q[2] - p[0] - p[1] - p[2]); const half = L.slice(0, Math.max(2, Math.ceil(L.length * 0.55))); return [0, 1, 2].map((q) => lin(half.reduce((m, w) => m + w[q], 0) / half.length)); }; v = [mean(1.35, 2.2) || tone.skin, mean(-1.75, -1.15) || tone.skin];
  } catch { /* the usual colour */ } tone.file.out.lids = { v }; return v;
}
