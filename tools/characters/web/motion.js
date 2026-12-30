// The part of the player that needs no screen: a skeleton, a motion and the thickness of what is worn become bone turns for every key frame.
// Runs in the page, in a worker and in node (tests). The acting itself is in act.js. Frame: metres, y up, the character looks to +z, +x is its left.
import { Matrix4, Quaternion, Vector3 } from './node_modules/three/build/three.module.js';

const SIDES = ['left', 'right'];
const FINGERS = ['Index', 'Middle', 'Ring', 'Little'];
const GAP = 0.006; // a hand keeps this distance from everything worn
const I = new Quaternion();
const up = (v) => new Vector3(v[0], v[2], -v[1]);
const sm = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * c * (c * (6 * c - 15) + 10); };

export class Rig {
  constructor(json) {
    this.json = json; this.names = json.bones.map((b) => b.name); this.at = Object.fromEntries(this.names.map((n, i) => [n, i]));
    this.head = json.bones.map((b) => up(b.head)); this.parent = json.bones.map((b) => (b.parent ? this.at[b.parent] : -1));
    this.offset = this.head.map((h, i) => (this.parent[i] < 0 ? h.clone() : h.clone().sub(this.head[this.parent[i]])));
    this.helps = json.bones.flatMap((b, i) => (b.helps ? [[i, this.at[b.helps], b.share]] : []));
    const y0 = json.mid.y; this.y0 = y0;
    this.fingers = {};
    for (const side of SIDES) {
      const k = side === 'left' ? 1 : -1; const across = up(json.across).multiply(new Vector3(k, 1, 1)).normalize(); this.fingers[side] = {};
      for (const f of [...FINGERS, 'Thumb']) {
        const j = ['Proximal', 'Intermediate', 'Distal'].map((p) => this.at[`${side}${f}${p}`]); const tip = up(json.tips[`${side}${f}`]); const pts = [...j.map((x) => this.head[x]), tip];
        // a finger closes toward the palm: around the axis across the hand
        this.fingers[side][f] = { j, axes: j.map((_, x) => { const d = pts[x + 1].clone().sub(pts[x]).normalize(); const a = across.clone().addScaledVector(d, -across.dot(d)).normalize(); return a.multiplyScalar(k); }), side: across.clone().cross(pts[1].clone().sub(pts[0]).normalize()).normalize() };
      }
      // the thumb lies across the closed fingers: where each of its bones looks then (along the arm, into the palm, toward the little finger)
      const arm = this.offset[this.at[`${side}LowerArm`]].clone().normalize(); const palm = across.clone().cross(arm).normalize(); if (palm.x * k > 0) palm.negate(); const T = this.fingers[side].Thumb; const pts = [...T.j.map((x) => this.head[x]), up(json.tips[`${side}Thumb`])]; const before = new Quaternion();
      T.fist = [[0.72, 0.62, 0.05], [0.55, 0.45, 0.70], [0.12, 0.12, 0.98]].map(([a, n, b], x) => { const to = new Vector3().addScaledVector(arm, a).addScaledVector(palm, n).addScaledVector(across, b).normalize(); const w = new Quaternion().setFromUnitVectors(pts[x + 1].clone().sub(pts[x]).normalize(), to); const q = before.clone().invert().multiply(w); before.copy(w); return q; });
    }
  }

  pose() { return { q: this.names.map(() => new Quaternion()), p: this.offset.map((o) => o.clone()) }; }

  /** the bones named in `only` (or all) in world space */
  world(pose, W = [], only = null) {
    const n = only ? only.length : this.names.length; for (let k = 0; k < n; k++) {
      const i = only ? only[k] : k; const m = (W[i] ||= new Matrix4()); m.compose(pose.p[i], pose.q[i], ONE); if (this.parent[i] >= 0) m.premultiply(W[this.parent[i]]);
    }
    return W;
  }

  /** the bones an arm can touch or be moved by: trunk, head and arms; and the arms alone */
  get trunk() { return (this.trunk_ ||= this.names.flatMap((n, i) => (/Leg|Foot|Toes|skirt|hair/.test(n) ? [] : [i]))); }
  get arms() { return (this.arms_ ||= this.names.flatMap((n, i) => (/^(left|right)(Shoulder|UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/.test(n) ? [i] : []))); }

  /** helper bones make a third and two thirds of the turn of the joint they help */
  help(pose) { for (const [i, j, f] of this.helps) { pose.q[i].copy(I).slerp(pose.q[j], f); pose.p[i].copy(pose.p[j]); } }
}
const ONE = new Vector3(1, 1, 1);

/** thickness around the body and around the head: of several parts worn together the thickest counts */
export class Thick {
  constructor(parts) { this.around = merge(parts.map((p) => p.around)); this.skull = merge(parts.map((p) => p.skull)); }

  /** the largest distance of anything worn from the axis of the trunk */
  wide() { return (this.wide_ ??= this.around ? this.around.r.reduce((a, b) => Math.max(a, b), 0) : 0); }

  /** how deep a point (frame of the resting body) is inside; and the way out */
  body(p, y0, out) {
    const m = this.around; if (!m) return -1; const x = p.x; const z = p.z + y0; const d = Math.hypot(x, z); const h = (p.y - m.z0) / m.step - 0.5; if (h < 0 || h > m.rows - 1) return -1;
    const a = ((Math.atan2(x, z) / (2 * Math.PI) + 1) % 1) * m.turns - 0.5; const R = grid(m, h, a); if (out) out.set(x / (d || 1), 0, z / (d || 1)); return R > 0 ? R - d : -1;
  }

  head(p, out) {
    const m = this.skull; if (!m) return -1; const x = p.x - m.centre[0]; const y = p.y - m.centre[1]; const z = p.z - m.centre[2]; const d = Math.hypot(x, y, z); if (d > 0.4) return -1;
    const h = (Math.asin(Math.min(1, Math.max(-1, y / (d || 1)))) / Math.PI + 0.5) * m.rows - 0.5; const a = ((Math.atan2(x, z) / (2 * Math.PI) + 1) % 1) * m.turns - 0.5; const R = grid(m, Math.min(m.rows - 1, Math.max(0, h)), a); if (out) out.set(x / (d || 1), y / (d || 1), z / (d || 1)); return R > 0 ? R - d : -1;
  }
}

function grid(m, h, a) {
  const h0 = Math.floor(h); const h1 = Math.min(m.rows - 1, h0 + 1); const fh = h - h0; const T = m.turns; const a0 = ((Math.floor(a) % T) + T) % T; const a1 = (a0 + 1) % T; const fa = a - Math.floor(a); const g = (i, j) => m.r[i * T + j];
  return (g(h0, a0) * (1 - fa) + g(h0, a1) * fa) * (1 - fh) + (g(h1, a0) * (1 - fa) + g(h1, a1) * fa) * fh;
}

function merge(maps) {
  const M = maps.filter(Boolean); if (!M.length) return null; const out = { ...M[0], r: Float32Array.from(M[0].r) };
  for (const m of M.slice(1)) for (let i = 0; i < out.r.length; i++) out.r[i] = Math.max(out.r[i], m.r[i] || 0);
  const r = out.r; const T = out.turns; out.r = r.map((v, i) => Math.max(v, r[i - T] || 0, r[i + T] || 0)); // between two rows the thicker one counts: a step (a hem, headphones) is not averaged away
  return out;
}

// ---------------------------------------------------------------- hands stay outside
/** Points of the sleeves and hands against the thickness of everything worn. A hand that is inside moves out by the way it needs, the arm follows (two-bone arm). */
/** `solids(k, W)`: balls of things held in front of the body, which sleeves and hands go around */
export function keepOut(rig, frames, parts, solids, once = false) { // once: the clip is no loop, its ends know nothing of each other
  const thick = new Thick(parts); const probes = {}; const n = frames.length; const deepest = { before: 0, after: 0 };
  for (const s of SIDES) probes[s] = flat(rig, parts.flatMap((p) => (p.probes && p.probes[s] ? [p.probes[s]] : [])));
  const bones = ['spine', 'chest', 'upperChest'].map((b) => rig.at[b]); const zs = bones.map((b) => rig.head[b].y);
  let spare = 0; /* how much of the gap may be used up */
  const base = frames.map((P) => ({ l: SIDES.map((s) => ['UpperArm', 'LowerArm', 'Hand'].map((b) => P.q[rig.at[s + b]].clone())) }));
  // what lies further from the middle of the trunk or of the head than anything worn there cannot be inside: most points are done after one comparison
  const far2 = (thick.wide(rig.y0) + GAP + 0.02) ** 2; const hips = rig.at.hips; const head = rig.at.head; const around = [hips, ...bones]; const inv = (rig.inv ||= []);
  const inverses = (W) => { for (const b of [...around, head]) (inv[b] ||= new Matrix4()).copy(W[b]).multiply(REST(rig, b)).invert(); };
  const trunkOf = (x, y, z, twice) => { let b = hips; let py = y; for (let i = 0; i < twice; i++) { b = hips; for (let j = 0; j < 3; j++) if (py > zs[j]) b = bones[j]; if (i + 1 < twice) { const e = inv[b].elements; py = e[1] * x + e[5] * y + e[9] * z + e[13]; } } return b; };
  const measure = (W, s, other) => { // deepest point of an arm: how deep, which way out, where on the arm
    const F = probes[s]; const X = F.x; let best = -1; let kind = 0; let at = -1; let bone = 0; let nx = 0; let ny = 0; let nz = 0; let soft = false; const H = inv[head].elements;
    for (let i = 0; i < F.n; i++) {
      const x = X[i * 3]; const y = X[i * 3 + 1]; const z = X[i * 3 + 2]; const b = trunkOf(x, y, z, 2); const e = inv[b].elements; const rx = e[0] * x + e[4] * y + e[8] * z + e[12]; const rz = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (rx * rx + (rz + rig.y0) * (rz + rig.y0) < far2) { R1.set(rx, e[1] * x + e[5] * y + e[9] * z + e[13], rz); const d = thick.body(R1, rig.y0, N1) + GAP; if (d > best) { best = d; kind = 1; at = i; nx = N1.x; ny = N1.y; nz = N1.z; let c = hips; for (let j = 0; j < 3; j++) if (R1.y > zs[j]) c = bones[j]; bone = c; } }
      const hx = H[0] * x + H[4] * y + H[8] * z + H[12]; const hy = H[1] * x + H[5] * y + H[9] * z + H[13]; const hz = H[2] * x + H[6] * y + H[10] * z + H[14]; const m = thick.skull; if (m) { const ax = hx - m.centre[0]; const ay = hy - m.centre[1]; const az = hz - m.centre[2]; if (ax * ax + ay * ay + az * az < 0.16) { R1.set(hx, hy, hz); const d = thick.head(R1, N1) + GAP; if (d > best) { best = d; kind = 2; at = i; bone = head; nx = N1.x; ny = N1.y; nz = N1.z; } } }
      for (let q = 0; q < other.length; q++) { const c = other[q]; const cx = x - c.p.x; const cy = y - c.p.y; const cz = z - c.p.z; const l2 = cx * cx + cy * cy + cz * cz; const reach = c.r + GAP * 0.5 - best; if (reach <= 0 || l2 >= reach * reach) continue; const l = Math.sqrt(l2) || 1; best = (c.r - l + GAP * 0.5) * (c.soft ? 1 : 0.55); kind = 3; at = i; soft = !!c.soft; nx = cx / l; ny = cy / l; nz = cz / l; }
    }
    if (at < 0) return { d: -1 }; const n = new Vector3(nx, ny, nz); if (kind < 3) { n.transformDirection(W[bone]); soft = false; } else if (soft) n.setZ(Math.max(0.45, nz)).normalize(); return { d: best, n, a: F.a[at], soft };
  };
  const elbows = {}; for (const s of SIDES) elbows[s] = flat(rig, parts.flatMap((p) => (p.upper && p.upper[s] ? [p.upper[s]] : []))); const swing = Array.from({ length: n }, () => SIDES.map(() => new Vector3()));
  const side = (W, s) => { const F = elbows[s]; F.skin(W); const X = F.x; let d = -1; let bone = -1; const N = new Vector3(); for (let i = 0; i < F.n; i++) { const x = X[i * 3]; const y = X[i * 3 + 1]; const z = X[i * 3 + 2]; const b = trunkOf(x, y, z, 1); const e = inv[b].elements; const rx = e[0] * x + e[4] * y + e[8] * z + e[12]; const rz = e[2] * x + e[6] * y + e[10] * z + e[14]; if (rx * rx + (rz + rig.y0) * (rz + rig.y0) >= far2) continue; R1.set(rx, e[1] * x + e[5] * y + e[9] * z + e[13], rz); const v = thick.body(R1, rig.y0, N1); if (v > d) { d = v; N.copy(N1); bone = b; } } if (bone >= 0) N.transformDirection(W[bone]); return { d, n: N }; };
  const near = (k) => (once ? Math.min(n - 1, Math.max(0, k)) : (k + n) % n); const move = new Array(n); for (let k = 0; k < n; k++) move[k] = SIDES.map(() => new Vector3());
  const solve = (k, hard = false) => {
    const P = frames[k]; let W; last[k] = 1;
    for (let turn = 0; turn < 9; turn++) {
      let still = true; rig.help(P); W = rig.world(P, (rig.w2 ||= []), turn ? rig.arms : rig.trunk); if (!turn) inverses(W); for (const s of SIDES) probes[s].skin(W); const balls = SIDES.map((s) => probes[s].balls()); const held = solids && !hard ? solids(k, W) : [];
      SIDES.forEach((s, i) => {
        const m = measure(W, s, held.length ? [...balls[1 - i], ...held] : balls[1 - i]); const u = side(W, s); if (u.d > 0.004 && swing[k][i].length() < 0.16) { swing[k][i].addScaledVector(u.n, u.d * 1.5); still = false; reach(rig, P, W, s, i, base[k], move[k][i], swing[k][i]); if (m.d <= 0.0003 + spare) return; } if (turn === 0) { deepest.before = Math.max(deepest.before, m.d - GAP); if (rig.trace) rig.trace(k / n, s, m.d - GAP, m.a); } if (m.d <= 0.0003 + spare || (m.soft && move[k][i].length() > 0.075)) return; still = false;
        move[k][i].addScaledVector(m.n, Math.min(0.05, m.d * (m.a < rig.json.arm.wrist ? 1.45 : 1.08))); reach(rig, P, W, s, i, base[k], move[k][i], swing[k][i]);
      });
      if (still) { last[k] = 0; break; }
    }
  };
  const last = new Float32Array(n).fill(-1); for (let k = 0; k < n; k++) solve(k);
  // The way out changes smoothly from frame to frame. What one frame needs, its neighbours get too: in full for a moment, then less and less. The average over that same moment is smooth and no frame falls short of its own need
  // (an average alone leaves a step beside every frame that needs more than those around it).
  // Where that way leads into something else, the frame needs more, and it is spread anew.
  const full = 3; const fade = Math.max(6, Math.round(n / 24)); const span = full + fade; const share = (d) => (d <= full ? 1 : d >= span + 1 ? 0 : Math.cos(((d - full) / (fade + 1)) * (Math.PI / 2)) ** 2); const mild = (d) => (d >= full + 1 ? 0 : Math.cos((d / (full + 1)) * (Math.PI / 2)) ** 2);
  const calm = (A) => A.map((_, k) => SIDES.map((_, i) => { const v = new Vector3(); let sum = 0; for (let d = -full; d <= full; d++) { const w = mild(Math.abs(d)); v.addScaledVector(A[near(k + d)][i], w); sum += w; } return v.divideScalar(sum); }));
  const spread = (need) => {
    const wide = need.map((_, k) => SIDES.map((_, i) => { const v = new Vector3(); for (let d = -span; d <= span; d++) { const j = near(k + d); const m = need[j][i]; const l = m.length(); if (l < 1e-5) continue; const lack = share(Math.abs(d)) * l - v.dot(m) / l; if (lack > 0) v.addScaledVector(m, lack / l); } return v; }));
    return calm(wide);
  };
  const copy = (A) => A.map((m) => m.map((v) => v.clone())); const need1 = copy(move); const need2 = copy(swing);
  for (let round = 0; round < 6; round++) {
    const a = spread(need1); const b = spread(need2); let more = false; spare = round > 0 ? GAP * 0.5 : 0;
    for (let k = 0; k < n; k++) {
      if (SIDES.every((_, i) => a[k][i].distanceToSquared(move[k][i]) < 1e-9 && b[k][i].distanceToSquared(swing[k][i]) < 1e-9)) continue; // nothing has changed since this frame was looked at
      SIDES.forEach((_, i) => { move[k][i].copy(a[k][i]); swing[k][i].copy(b[k][i]); }); const W = rig.world(frames[k], (rig.w2 ||= []), rig.trunk); SIDES.forEach((s, i) => reach(rig, frames[k], W, s, i, base[k], move[k][i], swing[k][i])); solve(k);
      SIDES.forEach((_, i) => { if (move[k][i].distanceToSquared(a[k][i]) > 1e-10) { need1[k][i].copy(move[k][i]); more = true; } if (swing[k][i].distanceToSquared(b[k][i]) > 1e-10) { need2[k][i].copy(swing[k][i]); more = true; } });
    }
    if (!more) break;
  }
  // what the last round added is averaged as well; it uses up a part of the gap, nothing gets inside
  { spare = GAP * 0.9; const a = calm(move); const b = calm(swing); for (let k = 0; k < n; k++) { if (SIDES.every((_, i) => a[k][i].distanceToSquared(move[k][i]) < 1e-9 && b[k][i].distanceToSquared(swing[k][i]) < 1e-9)) continue; SIDES.forEach((_, i) => { move[k][i].copy(a[k][i]); swing[k][i].copy(b[k][i]); }); const W = rig.world(frames[k], (rig.w2 ||= []), rig.trunk); SIDES.forEach((s, i) => reach(rig, frames[k], W, s, i, base[k], move[k][i], swing[k][i])); solve(k); } spare = 0; }
  // a hand on something soft, and a beginning that is seen once, must glide: the way out is averaged over a longer time, and only what is then in the body or in the other arm is moved once more. The soft thing gives way instead
  if (solids || once) for (let round = 0; round < 4; round++) {
    const r = [6, 5, 4, 3][round]; const w = Array.from({ length: 2 * r + 1 }, (_, j) => Math.cos(((j - r) / (r + 1)) * (Math.PI / 2)) ** 2); const sum = w.reduce((a, b) => a + b); const mean = (A) => A.map((_, k) => SIDES.map((_, i) => { const v = new Vector3(); for (let j = -r; j <= r; j++) v.addScaledVector(A[near(k + j)][i], w[j + r] / sum); return v; })); const a = mean(move); const b = mean(swing);
    for (let k = 0; k < n; k++) { SIDES.forEach((s, i) => { move[k][i].copy(a[k][i]); swing[k][i].copy(b[k][i]); }); const W = rig.world(frames[k], (rig.w2 ||= []), rig.trunk); SIDES.forEach((s, i) => reach(rig, frames[k], W, s, i, base[k], move[k][i], swing[k][i])); solve(k, true); }
  }
  let far = 0; for (let k = 0; k < n; k++) { if (last[k] >= 0 && last[k] <= 0.0003) { SIDES.forEach((_, i) => { far = Math.max(far, move[k][i].length()); }); continue; } const P = frames[k]; rig.help(P); const W = rig.world(P, rig.w2, rig.trunk); inverses(W); for (const s of SIDES) probes[s].skin(W); const balls = SIDES.map((s) => probes[s].balls()); SIDES.forEach((s, i) => { deepest.after = Math.max(deepest.after, measure(W, s, balls[1 - i]).d - GAP); far = Math.max(far, move[k][i].length()); }); }
  return { before: +(deepest.before * 1000).toFixed(1), after: +(deepest.after * 1000).toFixed(1), moved: +(far * 1000).toFixed(0) };
}
const V = new Vector3(); const R1 = new Vector3(); const N1 = new Vector3(); const T1 = new Vector3();
const REST = (rig, b) => ((rig.rest ||= [])[b] ||= new Matrix4().makeTranslation(-rig.head[b].x, -rig.head[b].y, -rig.head[b].z));

export function split(q) { return q.a.map((a, i) => ({ a, p: new Vector3().fromArray(q.p, i * 3), j: q.j.slice(i * 4, i * 4 + 4), w: q.w.slice(i * 4, i * 4 + 4) })); }

/** points of several parts in one row of numbers: where they are is worked out once for all who ask */
export function flat(rig, sets) {
  const P = []; const J = []; const w = []; const a = []; for (const q of sets) for (let i = 0; i < q.a.length; i++) { a.push(q.a[i]); let sum = 0; for (let c = 0; c < 4; c++) sum += q.w[i * 4 + c]; for (let c = 0; c < 4; c++) { const j = q.j[i * 4 + c]; const h = rig.head[j]; J.push(j); w.push(q.w[i * 4 + c] / (sum || 1)); P.push(q.p[i * 3] - h.x, q.p[i * 3 + 1] - h.y, q.p[i * 3 + 2] - h.z); } }
  const n = a.length; const x = new Float64Array(n * 3); const p = Float64Array.from(P); const rows = new Map(); a.forEach((v, i) => { const k = Math.round(v / 0.028); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(i); }); const R = [...rows.values()].filter((r) => r.length > 2);
  return { n, a, x, skin(W) { for (let i = 0; i < n; i++) { let X = 0; let Y = 0; let Z = 0; for (let c = i * 4; c < i * 4 + 4; c++) { const f = w[c]; if (!f) continue; const e = W[J[c]].elements; const px = p[c * 3]; const py = p[c * 3 + 1]; const pz = p[c * 3 + 2]; X += f * (e[0] * px + e[4] * py + e[8] * pz + e[12]); Y += f * (e[1] * px + e[5] * py + e[9] * pz + e[13]); Z += f * (e[2] * px + e[6] * py + e[10] * pz + e[14]); } x[i * 3] = X; x[i * 3 + 1] = Y; x[i * 3 + 2] = Z; } },
    /** an arm as a row of balls, for the other arm to stay out of */
    balls() { return R.map((r) => { let X = 0; let Y = 0; let Z = 0; for (const i of r) { X += x[i * 3]; Y += x[i * 3 + 1]; Z += x[i * 3 + 2]; } X /= r.length; Y /= r.length; Z /= r.length; let sum = 0; let most = 0; for (const i of r) { const d = Math.hypot(x[i * 3] - X, x[i * 3 + 1] - Y, x[i * 3 + 2] - Z); sum += d; if (d > most) most = d; } return { p: new Vector3(X, Y, Z), r: (sum / r.length + most) / 2 }; }); } };
}

/** where a point of the skin or cloth is now. Helper bones are read from the joint they help. */
function skin(q, W, rig, out) {
  out.set(0, 0, 0); let sum = 0;
  for (let i = 0; i < 4; i++) { const w = q.w[i]; if (!w) continue; T1.copy(q.p).sub(rig.head[q.j[i]]).applyMatrix4(W[q.j[i]]); out.addScaledVector(T1, w); sum += w; }
  return out.divideScalar(sum || 1);
}

/** an arm as a row of balls, for the other arm to stay out of */
export function spheres(rig, W, probes) {
  const rows = new Map(); for (const q of probes) { const k = Math.round(q.a / 0.028); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(skin(q, W, rig, new Vector3())); }
  return [...rows.values()].filter((r) => r.length > 2).map((r) => { const p = r.reduce((a, b) => a.add(b), new Vector3()).divideScalar(r.length); const d = r.map((b) => b.distanceTo(p)); return { p, r: (d.reduce((a, b) => a + b, 0) / d.length + Math.max(...d)) / 2 }; });
}

/** the wrist goes to its place in the motion plus `by`; the elbow keeps its side, the hand its direction */
function reach(rig, P, W, side, i, base, by, open) {
  const [sh, u, l, h] = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'].map((b) => rig.at[side + b]); const S = new Vector3().setFromMatrixPosition(W[u]); const qs = new Quaternion().setFromRotationMatrix(W[sh]); const [q0, q1, q2] = base.l[i];
  const qa = qs.clone().multiply(q0); const qb = qa.clone().multiply(q1); const E0 = rig.offset[l].clone().applyQuaternion(qa).add(S); const H0 = rig.offset[h].clone().applyQuaternion(qb).add(E0); const hand = qb.clone().multiply(q2);
  const goal = H0.clone().add(by); const a = rig.offset[l].length(); const b = rig.offset[h].length(); const to = goal.clone().sub(S); let d = Math.max(to.length(), Math.abs(a - b) * 1.05 + 0.01); const now = Math.min(H0.distanceTo(S), (a + b) * 0.998); const room = Math.max(1e-6, (a + b) * 0.998 - now); if (d > now) d = now + room * (1 - Math.exp((now - d) / room)); /* an arm that is pushed comes softly to its full length: a hard end would show as a jolt */ const dir = to.normalize();
  const pole = E0.clone().addScaledVector(by, 0.55).sub(S); if (open) pole.add(open); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.length() < 1e-4) pole.set(0, -1, 0).addScaledVector(dir, dir.y); pole.normalize(); const c = (a * a + d * d - b * b) / (2 * a * d); const E = S.clone().addScaledVector(dir, a * c).addScaledVector(pole, a * Math.sqrt(Math.max(0, 1 - c * c))); const G = S.clone().addScaledVector(dir, d);
  const n1 = new Quaternion().setFromUnitVectors(E0.clone().sub(S).normalize(), E.clone().sub(S).normalize()).multiply(qa); const n2 = new Quaternion().setFromUnitVectors(H0.clone().sub(E0).normalize(), G.clone().sub(E).normalize()).multiply(qb);
  hand.premultiply(new Quaternion().slerp(n2.clone().multiply(qb.clone().invert()), 0.7)); P.q[u].copy(qs).invert().multiply(n1); P.q[l].copy(n1).invert().multiply(n2); P.q[h].copy(n2).invert().multiply(hand);      // the hand goes along with the forearm for the most part: the wrist stays at ease
}

/** the pose between two key frames of a packed clip (act.js); `once`: the clip does not start over */
const qa = new Quaternion(); const qb = new Quaternion();
export function sample(rig, clip, t, P, once = false) {
  const n = clip.keys; const B = P.q.length; const u = (t / clip.seconds) * n; const x = once ? Math.min(n - 1, Math.max(0, u)) : ((u % n) + n) % n; const k = Math.floor(x) % n; const j = (k + 1) % n; const f = x - Math.floor(x); const mix = (a, b) => a + (b - a) * f;
  for (let i = 0; i < B; i++) { qa.fromArray(clip.q, (k * B + i) * 4); qb.fromArray(clip.q, (j * B + i) * 4); P.q[i].slerpQuaternions(qa, qb, f); const a = (k * B + i) * 3; const b = (j * B + i) * 3; P.p[i].set(mix(clip.p[a], clip.p[b]), mix(clip.p[a + 1], clip.p[b + 1]), mix(clip.p[a + 2], clip.p[b + 2])); }
  return { lid: mix(clip.lids[k], clip.lids[j]), face: Object.fromEntries(Object.entries(clip.face).map(([name, v]) => [name, mix(v[k], v[j])])), gaze: [mix(clip.gaze[k * 2], clip.gaze[j * 2]), mix(clip.gaze[k * 2 + 1], clip.gaze[j * 2 + 1])] };
}
export { sm };
