// Things made by rule and worn or held: the microphone of the headphones, the badge of the cap, a tablet, a wheel gun. Every one is a small geometry with colours at its points, joined to one mesh per person.
import * as THREE from 'three';

/** g in metres -> stored as half metres like every part, tied to one bone; c: colour in the light (linear), r: rough, glow */
function made(g, bone, c, r = 0.55, glow = 0, team = [0, 0, 0]) {
  const o = new THREE.BufferGeometry(); const p = g.attributes.position; const n = p.count; const at = Float32Array.from(p.array, (x) => x / 2); o.setAttribute('position', new THREE.BufferAttribute(at, 3)); o.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(g.attributes.normal.array), 3)); const fill = (k, v) => { const a = new Float32Array(n * v.length); for (let i = 0; i < n; i++) a.set(v, i * v.length); return a; }; o.setAttribute('color', new THREE.BufferAttribute(typeof c === 'function' ? Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 === 3 ? r : c(p, i >> 2)[i % 4])) : fill(n, [...c, r]), 4)); o.setAttribute('team', new THREE.BufferAttribute(fill(n, [...team, glow]), 4)); const J = new Uint16Array(n * 4); const W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { J[i * 4] = bone; W[i * 4] = 1; } o.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); o.setIndex(g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i)); return o;
}
const at = (g, x, y, z) => g.translate(x, y, z);
/** several geometries as one */
export function join(list) {
  const total = list.reduce((a, g) => a + g.attributes.position.count, 0); const o = new THREE.BufferGeometry(); const size = { position: 3, normal: 3, color: 4, team: 4, skinIndex: 4, skinWeight: 4 }; const I = []; const A = Object.fromEntries(Object.entries(size).map(([k, s]) => [k, k === 'skinIndex' ? new Uint16Array(total * s) : new Float32Array(total * s)])); let b = 0;
  for (const g of list) { const n = g.attributes.position.count; for (const [k, s] of Object.entries(size)) { const a = g.attributes[k]; const get = ['getX', 'getY', 'getZ', 'getW']; for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) A[k][(b + i) * s + c] = a[get[c]](i); } for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + b); b += n; g.dispose(); }
  for (const [k, s] of Object.entries(size)) o.setAttribute(k, new THREE.BufferAttribute(A[k], s)); o.setIndex(I); return o;
}

/** a thin stem from the left cup to the corner of the mouth */
export function micOf(a, b, bend) {
  const P = a.P; let lo = 9; let wide = 0; const cup = [0, 0]; let n = 0; const X = (i) => (P[i] / 32767) * 2; for (let i = 0; i < P.length; i += 3) if (X(i) > 0.05 && X(i + 1) < b.chin + 0.16) lo = Math.min(lo, X(i + 1)); for (let i = 0; i < P.length; i += 3) if (X(i) > 0.05 && X(i + 1) < lo + 0.07) { cup[1] += X(i + 2); n++; wide = Math.max(wide, X(i)); } const z = cup[1] / n;
  const m = b.body === 'kiz' ? [0, 1.2381, 0.1528] : [0, 1.3358, 0.1079]; const A = new THREE.Vector3(wide - 0.006, lo + 0.022, z + 0.012); const E = new THREE.Vector3(0.040, m[1] - 0.010, m[2] - 0.002); const way = new THREE.CatmullRomCurve3([new THREE.Vector3(A.x - 0.004, A.y + 0.018, A.z - 0.010), A, new THREE.Vector3(A.x * 0.96 + 0.004, A.y - 0.026, A.z + 0.034), new THREE.Vector3(E.x + 0.042, E.y - 0.010, E.z - 0.034), new THREE.Vector3(E.x + 0.012, E.y - 0.003, E.z - 0.004), E]);
  return [made(new THREE.TubeGeometry(way, 10, 0.0032, 4), b.head, [0.028, 0.028, 0.030]), made(at(new THREE.SphereGeometry(0.0100, 7, 5).scale(1.25, 1, 1), E.x, E.y, E.z), b.head, [0.014, 0.014, 0.015], 0.9)].map((g) => bend(g, b.grid));
}

/** the round badge on the front of the cap: white ring, chequered middle */
export function badgeOf(a, b, bend) {
  const P = a.P; const N = P.length / 3; let top = 0; for (let i = 1; i < P.length; i += 3) top = Math.max(top, (P[i] / 32767) * 2); const y = top - 0.060; const front = (px, py) => { let z = 0; for (let i = 0; i < N; i++) { const dx = (P[i * 3] / 32767) * 2 - px; const dy = (P[i * 3 + 1] / 32767) * 2 - py; if (dx * dx + dy * dy < 0.00012) z = Math.max(z, (P[i * 3 + 2] / 32767) * 2); } return z; }; const z0 = front(0, y) || 0.11; const z1 = front(0, y + 0.018) || z0 - 0.006; const tilt = Math.atan2(z0 - z1, 0.018);
  const g = new THREE.CircleGeometry(0.0215, 24); const ring = made(at(g.rotateX(-tilt), 0, y, z0 + 0.0022), b.head, [0.012, 0.012, 0.014], 0.6); const w = made(at(new THREE.RingGeometry(0.0165, 0.0196, 24).rotateX(-tilt), 0, y + 0.0007, z0 + 0.0030), b.head, [0.80, 0.80, 0.78], 0.6); const s = 0.0074; const q = []; for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) if ((i + j) % 2 === 0 && Math.hypot((i + 0.5) * s, (j + 0.5) * s) < 0.0150) q.push(made(at(new THREE.PlaneGeometry(s, s).translate((i + 0.5) * s, (j + 0.5) * s, 0).rotateX(-tilt).rotateZ(0.2), 0, y + 0.0007, z0 + 0.0030), b.head, [0.80, 0.80, 0.78], 0.6)); return [ring, w, ...q].map((x) => bend(x, b.grid));
}

/** lies on the open left hand: y along the thumb, x along the fingers, z out of the palm. Its screen has light of its own */
export function tabletOf(bone) {
  const o = [0, 0.032, 0.012]; const box = (w, h, d, x, y, z) => at(new THREE.BoxGeometry(w, h, d), o[0] + x, o[1] + y, o[2] + z); const out = [made(box(0.215, 0.150, 0.009, 0, 0, 0.0045), bone, [0.014, 0.015, 0.018], 0.45), made(at(new THREE.PlaneGeometry(0.200, 0.136), o[0], o[1], o[2] + 0.0096), bone, [0.010, 0.022, 0.040], 0.3, 1.2)]; const bar = (x, y, w, h, c, g) => out.push(made(at(new THREE.PlaneGeometry(w, h), o[0] + x, o[1] + y, o[2] + 0.0100), bone, c, 0.4, g)); [[-0.05, 0.040, 0.085, 0.006], [-0.05, 0.022, 0.060, 0.006], [-0.05, 0.004, 0.075, 0.006]].forEach(([x, y, w, h], i) => bar(x, y, w, h, i ? [0.05, 0.32, 0.55] : [0.75, 0.42, 0.06], 1)); for (let i = 0; i < 5; i++) bar(0.055, 0.046 - i * 0.022, 0.066 - (i % 3) * 0.012, 0.009, i === 1 ? [0.75, 0.42, 0.06] : [0.10, 0.16, 0.24], 1); bar(-0.05, -0.036, 0.09, 0.030, [0.03, 0.12, 0.20], 1); return out;
}

/** a wheel gun in the right fist: y along the fist towards the thumb, z out of the palm; it points along the knuckles (x) */
export function gunOf(bone) {
  const red = [0.42, 0.030, 0.022]; const dark = [0.020, 0.021, 0.025]; const steel = [0.42, 0.43, 0.46]; const rod = (r, l, x, y, z, seg = 8) => at(new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2), x, y, z); return [made(at(new THREE.BoxGeometry(0.032, 0.105, 0.026), 0.004, -0.010, 0), bone, dark, 0.7), made(rod(0.036, 0.120, 0.020, 0.070, 0), bone, red, 0.35), made(rod(0.030, 0.030, 0.094, 0.070, 0), bone, dark, 0.5), made(rod(0.016, 0.050, 0.130, 0.070, 0, 6), bone, steel, 0.3), made(rod(0.024, 0.040, 0.172, 0.070, 0), bone, steel, 0.28), made(rod(0.030, 0.012, -0.046, 0.070, 0), bone, dark, 0.6), made(at(new THREE.CylinderGeometry(0.010, 0.010, 0.06, 5), 0.004, -0.090, 0), bone, dark, 0.8)];
}
