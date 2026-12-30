// Acting: a move is a short story written as key poses, and this turns it into bone turns for one body in one outfit.
// What makes it look alive is done here for every move: the weight goes from foot to foot, the back, the head and the hands follow one after the other,
// hands go to places on the body (mouth, heart, ...) and not to angles, so a move fits every body and every garment.
//
// A move: { name, seconds, tracks: {'hips.x': [[time, value, ease], ...]}, hands: {right: [{t, at, o, tip, palm, el, e, arc}]}, fingers, face, blink, gaze, props }
//   ease (how a key is reached): '' soft, 'o' fast then slow, 'i' slow then fast, 'b' a little too far and back, 'e' springs in, 'l' even, 's' passes through without a stop
//   bounce / shake: a light spring in the knees (metres, `beats` per loop) and a tremble of hands and head
//   hands: at = anchor, o = metres from it (x to the character's left, y up, z to the front), tip = where the fingers point, palm = where the palm looks, el = pull on the elbow
import { Matrix4, Quaternion, Vector3 } from './node_modules/three/build/three.module.js'; // by path: a worker knows no import map
import { Thick, keepOut } from './motion.js';

const D = Math.PI / 180; const X = new Vector3(1, 0, 0); const Y = new Vector3(0, 1, 0); const Z = new Vector3(0, 0, 1);
const SIDES = ['left', 'right']; const FPS = 24;
export const ease = (u, k) => {
  if (k === 'l') return u; if (k === 'o') return 1 - (1 - u) ** 3; if (k === 'i') return u ** 2.6;
  if (k === 'b') { const s = 1.9; const x = u - 1; return 1 + (s + 1) * x ** 3 + s * x * x; }
  if (k === 'e') return 1 - Math.exp(-5.5 * u) * Math.cos(10 * u) * (1 - u ** 4);
  return u * u * u * (u * (6 * u - 15) + 10);
};

/** the two keys around a time of the loop, and how far between them */
export function span(keys, t, S, at = (k) => k[0]) {
  const n = keys.length; t = ((t % S) + S) % S; let i = n - 1; for (let j = 0; j < n; j++) if (at(keys[j]) <= t + 1e-9) i = j; if (at(keys[0]) > t) i = n - 1; const j = (i + 1) % n; let a = at(keys[i]); let b = at(keys[j]); if (a > t + 1e-9) a -= S; if (b <= a) b += S; return { i, j, u: Math.min(1, Math.max(0, (t - a) / Math.max(1e-6, b - a))) };
}

/** a number that runs through its keys */
export function value(keys, t, S) {
  if (keys === undefined) return 0; if (typeof keys === 'number') return keys; const n = keys.length; if (n === 1) return keys[0][1]; const { i, j, u } = span(keys, t, S); const a = keys[i][1]; const b = keys[j][1]; const e = keys[j][2] || ''; if (e !== 's') return a + (b - a) * ease(u, e);
  const p = keys[(i + n - 1) % n][1]; const q = keys[(j + 1) % n][1]; return 0.5 * (2 * a + (b - p) * u + (2 * p - 5 * a + 4 * b - q) * u * u + (3 * a - p - 3 * b + q) * u ** 3);
}

// how far each finger is closed: thumb, index, middle, ring, little; last: how far they are spread (degrees)
export const HANDS = {
  relax: [0.12, 0.2, 0.27, 0.33, 0.4, 2], flat: [0, 0.03, 0.04, 0.06, 0.1, 2], open: [0, 0, 0.02, 0.05, 0.08, 9], fist: [1, 1, 1, 1, 1, 0], stick: [0.8, 0.74, 0.76, 0.79, 0.83, 0], cup: [0.22, 0.38, 0.42, 0.46, 0.5, 4], pinch: [0.42, 0.56, 0.42, 0.34, 0.3, 4], card: [0.3, 0.46, 0.5, 0.52, 0.52, 2], point: [0.8, 0.02, 0.9, 0.95, 1, 0], soft: [0.08, 0.12, 0.17, 0.22, 0.27, 3],
};
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];

export class Stage {
  constructor(rig, parts) {
    this.rig = rig; this.parts = parts; const T = new Thick(parts); this.thick = T; const J = rig.json; const y0 = rig.y0; const B = (b) => rig.at[b]; const M = J.mid; this.s = (J.arm.elbow + J.arm.wrist) / 0.678; const p = new Vector3();
    const front = (x, y) => { for (let z = 0.36; z > 0; z -= 0.002) if (T.body(p.set(x, y, z - y0), y0) > 0) return z - y0; return 0.1 - y0; };
    const face = (x, y) => { for (let z = 0.36; z > 0; z -= 0.002) if (T.head(p.set(x, y, z - y0)) > 0) return z - y0; return 0.1 - y0; };
    const c = J.chin; const sh = M.shoulder; const A = (b, x, y, z) => ({ b: B(b), p: new Vector3(x, y, z) });
    // anchors: places on the clothed body; the front of a thick jacket lies further out than that of a shirt
    this.anchors = { chest: A('upperChest', 0, sh - 0.12, front(0, sh - 0.12)), heart: A('upperChest', 0.05, sh - 0.12, front(0.05, sh - 0.12)), belly: A('chest', 0, M.chest - 0.03, front(0, M.chest - 0.03)), mouth: A('head', 0, c + 0.05, face(0, c + 0.05)), chin: A('head', 0, c + 0.005, face(0, c + 0.03)), eyes: A('head', 0, c + 0.13, face(0, c + 0.12)), cheekR: A('head', -0.085, c + 0.06, face(-0.085, c + 0.06)), cheekL: A('head', 0.085, c + 0.06, face(0.085, c + 0.06)), shoulderR: A('upperChest', -J.arm.x, J.arm.z, -J.arm.y), shoulderL: A('upperChest', J.arm.x, J.arm.z, -J.arm.y), hipR: A('hips', -0.15, M.hips + 0.02, -y0), hipL: A('hips', 0.15, M.hips + 0.02, -y0), room: A('root', 0, sh - 0.12, -y0) };
    // the resting hand: where the fingers point and where the palm looks
    this.hand = {}; for (const s of SIDES) { const k = s === 'left' ? 1 : -1; const h = rig.head[B(`${s}Hand`)]; const d = rig.head[B(`${s}MiddleProximal`)].clone().sub(h).normalize(); const across = rig.head[B(`${s}LittleProximal`)].clone().sub(rig.head[B(`${s}IndexProximal`)]).normalize(); const n = across.clone().cross(d).normalize(); if (n.x * k > 0) n.negate(); this.hand[s] = { q: basis(d, n), palm: rig.head[B(`${s}MiddleProximal`)].clone().sub(h).multiplyScalar(0.72), k }; }
  }

  world(name, W, out) { const a = this.anchors[name]; return out.copy(a.p).sub(this.rig.head[a.b]).applyMatrix4(W[a.b]); }
}

function basis(tip, palm) { const x = tip.clone().normalize(); const z = palm.clone().addScaledVector(x, -palm.dot(x)); if (z.lengthSq() < 1e-6) z.set(x.y, -x.x, 0); z.normalize(); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z)); }
const turn = (pitch, yaw, roll) => new Quaternion().setFromAxisAngle(Y, yaw * D).multiply(new Quaternion().setFromAxisAngle(X, pitch * D)).multiply(new Quaternion().setFromAxisAngle(Z, -roll * D));

/** A blink, seconds from its middle: the lid falls fast and comes up slowly, slower and slower (filmed at 300 pictures a second: Trutoiu and others, "Modeling and animating eye blinks"). Some 0.3 s on people, 0.23 s looked best on a cartoon; this is between them. The same way up as down looks like a machine */
const blink = (d) => (d < -0.095 ? 0 : d < -0.02 ? ease((d + 0.095) / 0.075, 'i') : d < 0.025 ? 1 : d < 0.4 ? Math.exp(-(d - 0.025) / 0.05) : 0);

/** What a face does by itself, on top of what a move asks for. A felt smile is more than a mouth: the cheeks follow the corners a moment later and push up the lower lids; one corner is a little ahead of the other; it never stands quite still.
 *  Eyes do not glide, they jump from place to place and rest there (Lee, Badler, "Eyes alive"). Everything comes round with the loop. */
function alive(move, S, n, face, gaze) {
  const at = (k, t) => value(move.face?.[k], move.once ? Math.min(S - 1e-3, Math.max(0, t)) : t, S); const wave = (hz, p) => { const c = Math.max(1, Math.round(hz * S)); return (t) => Math.sin((2 * Math.PI * c * t) / S + p); }; const [w1, w2, w3] = [wave(0.42, 0.6), wave(0.95, 2.1), wave(0.23, 1.2)];
  const full = (s) => Math.min(1.3, (Math.max(0, s - 0.018) / 0.066) ** 1.15); const blinks = (t) => (move.blink || []).reduce((m, b) => Math.max(m, blink(((((t - b) % S) + S + S / 2) % S) - S / 2)), 0);
  for (let k = 0; k < n; k++) {
    const t = (k / n) * S; const F = face[k]; const s = at('smile', t); const shut = blinks(t); const up = Math.max(0, s);
    if (F.smile !== undefined) F.smile = s + up * (0.055 * w1(t) + 0.035 * w2(t)); const c = full(at('smile', t - 0.09)); F.cheek = (F.cheek || 0) + c * (1 + 0.05 * w1(t - 0.12)); F.low = Math.min(1, 0.74 * F.cheek + 0.20 * shut); F.skew = up * (0.05 + 0.05 * w3(t)) + 0.5 * (at('smile', t + 0.045) - at('smile', t - 0.045)); F.brow = (F.brow || 0) - 0.007 * shut + 0.0025 * w3(t + 0.7);
  }
  // the eyes: they hold a place until what they look at has gone too far, and even at rest they shift a little every now and then
  let seed = 7; for (const c of move.name || '') seed = (seed * 31 + c.charCodeAt(0)) % 9973; const dice = () => ((seed = (seed * 4096 + 150889) % 714025) / 714025); const small = []; for (let t = 0.3 + dice() * 0.5; t < S - 0.25; t += 0.45 + 1.3 * dice() ** 1.5) small.push([Math.round((t / S) * n), (dice() - 0.5) * 0.040, (dice() - 0.5) * 0.020]);
  const want = gaze.map((g) => g.slice()); let now = want[0].slice(); let since = 9; let j = 0; let off = [0, 0]; for (let k = 0; k < n; k++) { while (j < small.length && small[j][0] <= k) { off = [small[j][1], small[j][2]]; j++; } if (k > n - 5) off = [0, 0]; since++; const far = Math.hypot(want[k][0] - now[0], want[k][1] - now[1]); if ((far > 0.022 && since > 5) || far > 0.12 || k === n - 1) { now = want[Math.min(n - 1, k + 2)].slice(); since = 0; } gaze[k] = [now[0] + off[0], now[1] + off[1]]; }
}

/** One move for one body in one outfit: the turns of all bones for every key frame */
export function play(rig, move, parts, { contact = true } = {}) {
  rig.shoe = parts.find((p) => p.shoe)?.shoe || null; rig.sits = !!move.sit; rig.legs = move.sit ? PLAIN : rig.json.stance || PLAIN; /* clothes on a seat are worked out for the legs as they were: there hips and knees keep their place in every shoe and every body type */
  const st = new Stage(rig, parts); const S = move.seconds; const n = Math.round(S * FPS); const frames = []; const size = rig.json.leg.hip[2] / 0.8; const T = move.tracks || {}; const g = (k, t, lag = 0) => value(T[k], move.once ? Math.max(0, t - lag) : t - lag, S); const still = move.once ? stand(rig) : null; const at = rig.at; const lids = []; const gaze = []; const face = []; const holds = { left: [], right: [] }; const slips = [];
  const breaths = Math.max(1, Math.round(S / (move.breath || 3.4)));
  const stance = rig.json.stance || PLAIN;
  for (let k = 0; k < n; k++) {
    const t = (k / n) * S; const P = rig.pose(); const air = 0.5 - 0.5 * Math.cos((2 * Math.PI * breaths * t) / S); const deep = move.breathDepth ?? 1; const drift = Math.sin((2 * Math.PI * t) / S + 0.7);
    // hips carry the weight; the back answers so that the head stays over the feet
    P.p[at.hips].x += (g('hips.x', t) + 0.004 * drift) * size; const beat = move.beats ? 0.5 - 0.5 * Math.cos((2 * Math.PI * move.beats * t) / S) : 0; const hop = g('bounce', t) * beat; const low = (g('hips.y', t) + hop - (move.beats ? g('bounce', t) : 0) - 0.0022 * (1 - air)) * size; P.p[at.hips].z += g('hips.z', t) * size; P.p[at.root].y += g('jump', t) * size; const tilt = g('hips.roll', t); P.q[at.hips].copy(turn(g('hips.pitch', t), g('hips.yaw', t), tilt));
    [['spine', 0.30, 0.02], ['chest', 0.35, 0.055], ['upperChest', 0.35, 0.09]].forEach(([b, f, lag]) => { P.q[at[b]].copy(turn(f * (g('bend', t, lag) - 0.6 * g('hips.pitch', t, lag)) - (b === 'upperChest' ? 1.3 * air * deep : 0) - f * stance.chest, f * g('twist', t, lag), f * (g('side', t, lag) - 0.9 * g('hips.roll', t, lag)))); });
    P.p[at.ribs].z += 0.010 * air * deep; for (const [s, c] of [['left', 'L'], ['right', 'R']]) { const j = at[`${s}Shoulder`]; P.p[j].y += (g(`sh${c}.up`, t, 0.03) + g('shrug', t, 0.03) + 0.0045 * air * deep) * size; P.p[j].y -= stance.drop * size; P.p[j].z += (g(`sh${c}.fwd`, t, 0.03) - stance.back) * size; P.p[j].x += g(`sh${c}.in`, t, 0.03) * size * (s === 'left' ? -1 : 1); }
    legs(rig, P, (c, q) => g(`foot${c}.${q}`, t) + (q === 'heel' ? hop * 420 : 0), size, g('jump', t) * size, g('knees', t), stance.tall && !move.sit ? Math.min(0, low + stance.tall * size) : low);
    // the head keeps its own direction in the room and only partly rides on the body; it comes a moment after the chest
    let W = rig.world(P, (rig.w3 ||= [])); const chest = new Quaternion().setFromRotationMatrix(W[at.upperChest]); const sk = g('shake', t); const nz = (a, b) => sk * (Math.sin((2 * Math.PI * a * Math.round(S * 7.3) * t) / S / a + b) * 0.6 + Math.sin((2 * Math.PI * Math.round(S * 11.9) * t) / S + b * 2.7) * 0.4); const want = turn(g('head.pitch', t, 0.07) + nz(1, 0.4) * 90, g('head.yaw', t, 0.07) + nz(1, 2.1) * 120, g('head.roll', t, 0.10)); const ride = new Quaternion().copy(chest).slerp(new Quaternion(), 0.62); want.premultiply(ride); const local = chest.clone().invert().multiply(want); P.q[at.neck].slerp(local, 0.38); P.q[at.head].copy(P.q[at.neck]).invert().multiply(local);
    P.p[at.head].z += g('head.out', t, 0.05) * size; P.p[at.head].y += 0.0007 * Math.min(12, Math.max(0, g('head.pitch', t, 0.07) - 4)) * size; W = rig.world(P, rig.w3);
    for (const s of SIDES) { fingers(rig, P, s, move.fingers?.[s], t, S); if (move.hands?.[s]) arm(st, P, W, s, move.hands[s], t, S, sk ? [nz(1, s === 'left' ? 1 : 3), nz(1, s === 'left' ? 4 : 5.5), nz(1, 0.2)] : null); else hang(st, P, W, s, g(s === 'left' ? 'swingL' : 'swingR', t, 0.1), move); }
    if (still && t < STILL[1]) { const w = ease(Math.max(0, (t - STILL[0]) / (STILL[1] - STILL[0]))); P.q.forEach((q, i) => q.slerpQuaternions(still.q[i], q.clone(), w)); P.p.forEach((p, i) => p.lerpVectors(still.p[i], p.clone(), w)); }
    slips.push([st.slip?.left || 0, st.slip?.right || 0]); frames.push(P); let l = value(T.lid, t, S); for (const b of move.blink || []) l = Math.max(l, blink(((((t - b) % S) + S + S / 2) % S) - S / 2)); lids.push(Math.min(1, l)); gaze.push([value(T['gaze.x'], t, S), value(T['gaze.y'], t, S)]); face.push(Object.fromEntries(Object.entries(move.face || {}).map(([f, keys]) => [f, value(keys, t, S)])));
  }
  alive(move, S, n, face, gaze);
  // in the still picture a sleeve may touch the jacket; the arms leave that place together with the rest of the stand
  const soon = still ? frames.slice(0, Math.ceil(STILL[1] * FPS)).map((P) => P.q.map((q) => q.clone())) : [];
  const report = contact ? keepOut(rig, frames, parts, solid(st, move, frames.length), move.once) : null; soon.forEach((Q, k) => { const w = ease(Math.max(0, (k / FPS - STILL[0]) / (STILL[1] - STILL[0]))); frames[k].q.forEach((q, i) => q.slerpQuaternions(Q[i], q.clone(), Math.min(1, w))); }); const lift = raise(st, move, frames, slips); for (const P of frames) rig.help(P);
  const rel = (move.props || []).map((p) => (p.by ? hold(st, frames[n - 1], p, slips[n - 1]) : null));
  return { name: move.name, rel, seconds: S, keys: n, frames, lids, gaze, face, report, move, stage: st, holds, lift, slips };
}

// Things that arms must go around, as balls in their own frame: x, y, z, radius
const SOLID = { heart: [[-0.088, 0.052, 0, 0.070], [0.088, 0.052, 0, 0.070], [-0.125, 0.030, 0, 0.055], [0.125, 0.030, 0, 0.055], [0, 0.010, 0, 0.072], [-0.062, -0.030, 0, 0.066], [0.062, -0.030, 0, 0.066], [0, -0.070, 0, 0.058], [0, -0.120, 0, 0.036]] };
function solid(st, move, n) {
  const P = (move.props || []).filter((p) => SOLID[p.kind] && st.anchors[p.in]); if (!P.length) return null; const M = new Matrix4(); const L = new Matrix4(); const S = move.seconds; const there = (p, k) => p.solid === undefined || (k / n) * S >= p.solid; const num = (v, q, t) => (Array.isArray(v) && Array.isArray(v[0]) ? value(v.map((k) => [k[0], k[1][q], k[2]]), t, S) : (v || [0, 0, 0])[q]); const z0 = 0.5 + 0.5 * st.s;
  return (k, W) => P.filter((p) => there(p, k)).flatMap((p) => { const z = z0 * (p.size || 1); const t = (k / n) * S; M.copy(W[st.anchors[p.in].b]).setPosition(st.world(p.in, W, new Vector3())); const e = [0, 1, 2].map((q) => num(p.r, q, t) * D); const q = new Quaternion().setFromAxisAngle(X, e[0]).multiply(new Quaternion().setFromAxisAngle(Y, e[1])).multiply(new Quaternion().setFromAxisAngle(Z, e[2])); L.compose(new Vector3(num(p.o, 0, t), num(p.o, 1, t), num(p.o, 2, t)).multiplyScalar(st.s), q, new Vector3(z, z, z)); M.multiply(L); const c = 0.80 - 0.16 * value(p.k, t, S); return SOLID[p.kind].map(([x, y, w, r]) => ({ p: new Vector3(x, y, w).applyMatrix4(M), r: r * z * c, soft: true })); });
}

/** how a thing that ends in front of the chest (a photograph) lies in the hand that brings it there: it keeps to that hand all the way */
function hold(st, P, p, slip) {
  const W = []; st.rig.help(P); st.rig.world(P, W); const k = p.keys ? p.keys[0] : p; const M = new Matrix4(); const to = k.in || 'room'; if (SIDES.includes(to)) grip(st, W, to, M, slip[to === 'left' ? 0 : 1]); else M.copy(W[st.anchors[to].b]).setPosition(st.world(to, W, new Vector3()));
  const at = V(k.o || [0, 0, 0]).multiplyScalar(st.s); if (k.over) at.set(0, 0, 0).applyMatrix4(M).add(V(k.over).multiplyScalar(st.s)); else at.applyMatrix4(M); const e = (k.r || [0, 0, 0]).map((x) => x * D); const q = new Quaternion().setFromRotationMatrix(M).multiply(new Quaternion().setFromAxisAngle(X, e[0])).multiply(new Quaternion().setFromAxisAngle(Y, e[1])).multiply(new Quaternion().setFromAxisAngle(Z, e[2]));
  return grip(st, W, p.by, new Matrix4(), slip[p.by === 'left' ? 0 : 1]).invert().multiply(new Matrix4().compose(at, q, new Vector3(1, 1, 1))).toArray();
}

/** an umbrella goes up its own stick until the hair is clear of the cloth; a bun needs more room than a short cut. One height for the whole move. */
function raise(st, move, frames, slips) {
  const i = (move.props || []).findIndex((p) => p.kind === 'umbrella'); if (i < 0) return null; const p = move.props[i]; const m = st.thick.skull; const pts = []; for (let h = 0; h < m.rows; h += 2) for (let a = 0; a < m.turns; a += 3) { const r = m.r[h * m.turns + a]; if (!(r > 0)) continue; const e = ((h + 0.5) / m.rows - 0.5) * Math.PI; const t = ((a + 0.5) / m.turns) * 2 * Math.PI; pts.push(new Vector3(m.centre[0] + r * Math.cos(e) * Math.sin(t), m.centre[1] + r * Math.sin(e), m.centre[2] + r * Math.cos(e) * Math.cos(t)).sub(st.rig.head[st.rig.at.head])); }
  const z = 0.5 + 0.5 * st.s; const o = Array.isArray(p.o?.[0]) ? p.o[0][1] : p.o || [0, 0, 0]; const G = new Matrix4(); const v = new Vector3(); let up = 0; const W = []; for (let k = 0; k < frames.length; k += 4) { if (p.fold && value(p.fold, (k / frames.length) * move.seconds, move.seconds) < 0.5) continue; st.rig.world(frames[k], W); grip(st, W, p.in, G, slips[k][p.in === 'left' ? 0 : 1]); G.invert(); for (const q of pts) { v.copy(q).applyMatrix4(W[st.rig.at.head]).applyMatrix4(G); const x = v.x / z; const y = v.y / z - o[1]; const w = v.z / z; const u = Math.hypot(x, w) / 0.43; if (u > 0.97) continue; const cloth = 0.60 - 0.318 * (1 - Math.sqrt(1 - 0.86 * u * u)) - 0.03; if (y > cloth) up = Math.max(up, y - cloth); } }
  return { [i]: Math.min(0.24, up) };
}

/** how a foot stands in its shoe (scripts/ayakkabi.py): turned up behind the toes by `pitch` degrees, the sole `lift` thick, both feet `near` closer to the middle */
const FLAT = { pitch: 0, lift: 0, near: 0 };
/** how a body type stands (beden.js) */
const PLAIN = { arms: 1, front: 0, elbow: 1, near: 0, turn: 1, back: 0, drop: 0, chest: 0, tall: 0 };

/** two-bone legs from the hips to the feet; a foot may turn, lift its heel, or leave the ground */
function legs(rig, P, g, size, jump, knees, low) {
  let W = rig.world(P, (rig.w1 ||= [])); const hipsQ = new Quaternion().setFromRotationMatrix(W[rig.at.hips]); const worn = rig.sits ? FLAT : rig.shoe || FLAT; const foot = (s, c, k, shoe = worn) => { const [f, toe] = [rig.at[`${s}Foot`], rig.at[`${s}Toes`]]; const stance = rig.legs || PLAIN; const heel = (g(c, 'heel') + shoe.pitch) * D; const tip = g(c, 'tip') * D; const yaw = g(c, 'turn') * stance.turn * k * D; const q = new Quaternion().setFromAxisAngle(Y, yaw).multiply(new Quaternion().setFromAxisAngle(X, heel + tip)); const goal = rig.head[f].clone().sub(rig.head[toe]).applyQuaternion(q).add(rig.head[toe]).add(new Vector3(g(c, 'x') * k, g(c, 'y'), g(c, 'z')).multiplyScalar(size)); goal.y += jump + shoe.lift; goal.x -= k * (shoe.near + stance.near); return { q, goal, heel, yaw }; };
  // the hips stand as high as the leg that carries allows; what a move asks for is counted from there
  let rise = 9; for (const [s, c, k] of [['left', 'L', 1], ['right', 'R', -1]]) { const { goal } = foot(s, c, k); const H = new Vector3().setFromMatrixPosition(W[rig.at[`${s}UpperLeg`]]); const l = (rig.offset[rig.at[`${s}LowerLeg`]].length() + rig.offset[rig.at[`${s}Foot`]].length()) * 0.9985; rise = Math.min(rise, goal.y + Math.sqrt(Math.max(0.01, l * l - (goal.x - H.x) ** 2 - (goal.z - H.z) ** 2)) - H.y); } P.p[rig.at.hips].y += rise + low; W = rig.world(P, rig.w1);
  for (const [s, c, k] of [['left', 'L', 1], ['right', 'R', -1]]) {
    const [u, l, f, toe] = ['UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map((b) => rig.at[s + b]); let { q: foot1, goal, heel, yaw } = foot(s, c, k); const out = worn.near || (rig.legs || PLAIN) !== PLAIN ? -0.03 : 0.12; /* in fine shoes the knees point forward, not outward */
    const H = new Vector3().setFromMatrixPosition(W[u]); const a = rig.offset[l].length(); const b = rig.offset[f].length(); const to = goal.clone().sub(H); const d = Math.min(to.length(), (a + b) * 0.9992); const dir = to.normalize(); const pole = new Vector3(k * (out + knees), 0, 1).applyAxisAngle(Y, yaw * 0.6); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const x = (a * a + d * d - b * b) / (2 * a * d); const K = H.clone().addScaledVector(dir, a * x).addScaledVector(pole, a * Math.sqrt(Math.max(0, 1 - x * x))); const G = H.clone().addScaledVector(dir, d);
    if (rig.sits && rig.shoe) { /* the knee stays, the ankle goes as high as the shoe wants it: the shin swings forward or back for it */ const w = foot(s, c, k, rig.shoe); foot1 = w.q; heel = w.heel; const side = G.clone().sub(K).setY(0).add(new Vector3(0, 0, 0.02)).normalize(); const down = Math.min(b, Math.max(b * 0.6, K.y - w.goal.y)); G.copy(K).addScaledVector(side, Math.sqrt(b * b - down * down)); G.y = K.y - down; }
    const q1 = new Quaternion().setFromUnitVectors(rig.offset[l].clone().normalize(), K.clone().sub(H).normalize()); const q2 = new Quaternion().setFromUnitVectors(rig.offset[f].clone().normalize(), G.clone().sub(K).normalize()); P.q[u].copy(hipsQ).invert().multiply(q1); P.q[l].copy(q1).invert().multiply(q2); P.q[f].copy(q2).invert().multiply(foot1); P.q[toe].setFromAxisAngle(X, -Math.max(0, heel));
  }
}

function fingers(rig, P, side, keys, t, S) {
  let v; if (!keys) v = HANDS.relax; else { const { i, j, u } = span(keys, t, S); const a = HANDS[keys[i][1]] || keys[i][1]; const b = HANDS[keys[j][1]] || keys[j][1]; const e = ease(u, keys[j][2] || ''); v = a.map((x, q) => x + (b[q] - x) * e); }
  const curl = [62, 88, 52]; FINGERS.forEach((name, i) => { const F = rig.fingers[side][name]; if (name === 'Thumb') { F.j.forEach((j, x) => P.q[j].identity().slerp(F.fist[x], v[0])); return; } F.j.forEach((j, x) => P.q[j].setFromAxisAngle(F.axes[x], curl[x] * v[i] * D)); P.q[F.j[0]].premultiply(new Quaternion().setFromAxisAngle(F.side, [0, 1, 0.1, -0.7, -1.6][i] * v[5] * D)); });
}

const V = (a) => new Vector3(...a);
/** the place and direction of a hand at a key, with the body as it stands now; `up`: where a stick in the fist points */
function spot(st, W, side, key) {
  const a = st.anchors[key.at || 'room']; const p = st.world(key.at || 'room', W, new Vector3()); const q = new Quaternion().setFromRotationMatrix(W[a.b]); const o = V(key.o || [0, 0, 0]).multiplyScalar(st.s); if (key.free && o.y < -0.38 * st.s) { const h = st.rig.json.stance || PLAIN; o.x *= h.arms; o.z += h.front * st.s; } /* an arm that hangs */ if (key.free) q.slerp(new Quaternion(), key.free); p.add(o.applyQuaternion(q));
  const k = st.hand[side].k; const palm = V(key.palm || [-k, 0, 0]).normalize(); const h = basis(key.up ? V(key.up).normalize().cross(palm).multiplyScalar(k) : V(key.tip || [0, -1, 0.1]), palm).premultiply(q); return { p, q: h };
}

function arm(st, P, W, side, keys, t, S, tremble) {
  const n = keys.length; const { i, j, u } = n > 1 ? span(keys, t, S, (k) => k.t) : { i: 0, j: 0, u: 0 }; const A = spot(st, W, side, keys[i]); const B = spot(st, W, side, keys[j]); const e = keys[j].e || ''; const goal = new Vector3(); let w = u;
  if (e === 's') { const p = spot(st, W, side, keys[(i + n - 1) % n]).p; const q = spot(st, W, side, keys[(j + 1) % n]).p; for (const c of ['x', 'y', 'z']) goal[c] = 0.5 * (2 * A.p[c] + (B.p[c] - p[c]) * u + (2 * p[c] - 5 * A.p[c] + 4 * B.p[c] - q[c]) * u * u + (3 * A.p[c] - p[c] - 3 * B.p[c] + q[c]) * u ** 3); } else { w = ease(u, e); goal.lerpVectors(A.p, B.p, w); if (keys[j].arc) goal.addScaledVector(V(keys[j].arc), Math.sin(Math.PI * Math.min(1, Math.max(0, w))) * st.s); }
  if (tremble) goal.add(V(tremble));
  const late = Math.min(1, Math.max(0, w * 1.12 - 0.12 * (1 - w))); const hand = A.q.clone().slerp(B.q, late); const a = keys[i].el || [0, 0, 0]; const b = keys[j].el || [0, 0, 0]; const pull = new Vector3(...a.map((x, c) => x + (b[c] - x) * w));
  put(st, P, W, side, goal, hand, pull, (keys[i].straight || 0) + ((keys[j].straight || 0) - (keys[i].straight || 0)) * w, (keys[i].up ? 1 : 0) + ((keys[j].up ? 1 : 0) - (keys[i].up ? 1 : 0)) * w);
}

/** an arm that has nothing to do hangs down and swings a little after the body */
function hang(st, P, W, side, swing, move) { const k = st.hand[side].k; arm(st, P, W, side, [{ t: 0, at: side === 'left' ? 'shoulderL' : 'shoulderR', o: [k * (0.085 + (move.hang || 0)), -0.445, 0.045 + swing], tip: [k * 0.04, -1, 0.16], palm: [-k, 0, -0.12], el: [k * 0.2, 0, -0.5], free: 0.55 }], 0, 1); }

/** elbow and wrist for a hand at `goal` */
function bent(st, W, side, goal, hand, pull) {
  const { rig } = st; const H = st.hand[side]; const [sh, u, l, h] = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'].map((b) => rig.at[side + b]); const qh = hand.clone().multiply(H.q.clone().invert()); const wrist = goal.clone().sub(H.palm.clone().applyQuaternion(qh)); const S = rig.offset[u].clone().applyMatrix4(W[sh]); const a = rig.offset[l].length(); const b = rig.offset[h].length(); const to = wrist.sub(S); const d = Math.min(Math.max(to.length(), Math.abs(a - b) + 0.03), (a + b) * 0.992); const dir = to.normalize(); const pole = new Vector3(H.k * 0.62 * (rig.json.stance || PLAIN).elbow, -1, -0.38).add(pull).applyQuaternion(new Quaternion().setFromRotationMatrix(W[rig.at.upperChest])); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const x = (a * a + d * d - b * b) / (2 * a * d); return [S.clone().addScaledVector(dir, a * x).addScaledVector(pole, a * Math.sqrt(Math.max(0, 1 - x * x))), S.clone().addScaledVector(dir, d)];
}

/** the shoulder goes along with the arm: forward when it reaches forward, more when it crosses the chest, up when it goes above the head. Without it the root of a sleeve is pulled through the chest. */
function girdle(st, P, W, side, goal) {
  const { rig } = st; const k = st.hand[side].k; const c = rig.at.upperChest; const j = rig.at[`${side}Shoulder`]; const u = rig.at[`${side}UpperArm`]; const S = rig.offset[u].clone().applyMatrix4(W[j]); const d = goal.clone().sub(S); const far = Math.min(1, d.length() / (0.30 * st.s)); d.normalize().applyQuaternion(new Quaternion().setFromRotationMatrix(W[c]).invert()); const pos = (x) => { const v = Math.max(0, x); return (v * v * 1.6) / (0.6 + v); };
  const ahead = pos(d.z); const over = pos(-k * d.x) * pos(d.z + 0.25); const high = pos(d.y); P.p[j].z += (0.026 * ahead + 0.044 * over) * far * st.s; P.p[j].y += (0.024 * high + 0.010 * over) * far * st.s; P.p[j].x += k * 0.006 * over * far * st.s; W[j].compose(P.p[j], P.q[j], ONE).premultiply(W[rig.parent[j]]);
}
const ONE = new Vector3(1, 1, 1);

/** the palm goes to `goal`, the hand gets its direction, the elbow finds its place */
/** `stick`: the fist holds a stick (0..1) */
export function put(st, P, W, side, goal, hand, pull, straight = 0, stick = 0) {
  girdle(st, P, W, side, goal);
  if (straight > 0.01) for (let i = 0; i < 2; i++) { const [E, G] = bent(st, W, side, goal, hand, pull); const f = basis(G.sub(E), Z.clone().applyQuaternion(hand)); hand = hand.clone().slerp(f, straight); } // the hand in line with the forearm, as in a punch
  const { rig } = st; const H = st.hand[side]; const [sh, u, l, h] = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'].map((b) => rig.at[side + b]); const qs = new Quaternion().setFromRotationMatrix(W[sh]); const chest = new Quaternion().setFromRotationMatrix(W[rig.at.upperChest]); const Sp = rig.offset[u].clone().applyMatrix4(W[sh]); const n = natural(st, Sp, chest, side, goal, hand, pull, straight, stick); const { E, G } = n; (st.slip ||= {})[side] = stick > 0 ? slip(H.k, hand, n.hand) * stick : 0; const qh = n.hand.clone().multiply(H.q.clone().invert());
  const n1 = bone(rig.offset[l], E.clone().sub(Sp), rig, H, chest); const n2 = new Quaternion().setFromUnitVectors(rig.offset[h].clone().applyQuaternion(n1).normalize(), G.clone().sub(E).normalize()).multiply(n1);
  // half of the turn of the hand around the forearm is made by the forearm, as in a real arm
  const ax = G.clone().sub(E).normalize(); const r = qh.clone().multiply(n2.clone().invert()); const tw = 2 * Math.atan2(r.x * ax.x + r.y * ax.y + r.z * ax.z, r.w); const half = ((tw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; n2.premultiply(new Quaternion().setFromAxisAngle(ax, Math.max(-1.3, Math.min(1.3, half)) * 0.55)); P.q[u].copy(qs).invert().multiply(n1); P.q[l].copy(n1).invert().multiply(n2); P.q[h].copy(n2).invert().multiply(qh);
}

// What a human arm can do, in degrees: the wrist toward the palm, toward the back of the hand and sideways; the forearm turned from "thumb up"
const JOINT = { palm: 48, back: 45, side: 20, turn: 80 };
const SLANT = 38; // a stick does not stand square to the forearm: it lies across the palm at a slant, up to this much
const over = (x, most) => (x > most ? (x - most) / 18 : 0);
/** what the wrist could not do, a stick makes up for by lying at a slant in the fist: the angle around the palm between where it should point and where the hand points it */
function slip(k, want, got) { const n = Z.clone().applyQuaternion(got); const y = (q) => Z.clone().applyQuaternion(q).cross(X.clone().applyQuaternion(q)).multiplyScalar(k); const a = y(got); const b = y(want); b.addScaledVector(n, -b.dot(n)); if (b.lengthSq() < 0.05) return 0; b.normalize(); const t = Math.atan2(a.clone().cross(b).dot(n), a.dot(b)) / D; return SLANT * Math.tanh(t / SLANT * 1.15); }
/** how a hand lies on a forearm: bend (+ toward the palm), side, turn */
function joint(fore, up, hand, k) {
  const tip = X.clone().applyQuaternion(hand); const palm = Z.clone().applyQuaternion(hand); const across = palm.clone().cross(tip); const c = (x) => Math.max(-1, Math.min(1, x)); const bend = Math.asin(c(-fore.dot(palm))) / D; const side = Math.asin(c(fore.dot(across))) / D; const hinge = up.clone().cross(fore); let turn = 0; if (hinge.length() > 0.25) { hinge.normalize().multiplyScalar(k); const n = palm.addScaledVector(fore, -palm.dot(fore)); if (n.lengthSq() > 0.02) turn = Math.atan2(n.normalize().clone().cross(hinge).dot(fore) * k, n.dot(hinge)) / D; } return { bend, side, turn };
}
/** Where the elbow goes: of all places it can be with the hand where it is, the one in which the wrist is at ease, near the place the move asks for (`pull`), low and beside the body.
 *  What is still too much for the wrist after that, the hand gives up. Weighted over all places, so that it glides and never jumps. */
function natural(st, S, chest, side, goal, hand, pull, straight, stick) {
  const { rig } = st; const H = st.hand[side]; const k = H.k; const a = rig.offset[rig.at[`${side}LowerArm`]].length(); const b = rig.offset[rig.at[`${side}Hand`]].length(); let E; let G; hand = hand.clone(); const back = chest.clone().invert(); const soft = (x, most) => { const v = Math.abs(x); return v <= most * 0.8 ? x : Math.sign(x) * (most * 0.8 + most * 0.25 * (1 - Math.exp(-(v - most * 0.8) / (most * 0.25)))); };
  for (let pass = 0; pass < 3; pass++) {
    const wrist = goal.clone().sub(H.palm.clone().applyQuaternion(hand.clone().multiply(H.q.clone().invert()))); const to = wrist.sub(S); const d = Math.min(Math.max(to.length(), Math.abs(a - b) + 0.03), (a + b) * 0.992); const dir = to.normalize(); const pole = new Vector3(k * 0.62 * (rig.json.stance || PLAIN).elbow, -1, -0.38).add(pull).applyQuaternion(chest); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-5) pole.set(k, 0, 0); pole.normalize(); const wide = dir.clone().cross(pole); const x = (a * a + d * d - b * b) / (2 * a * d); const r = a * Math.sqrt(Math.max(0, 1 - x * x)); const mid = S.clone().addScaledVector(dir, a * x); G = S.clone().addScaledVector(dir, d);
    let sum = 0; const best = new Vector3(); if (straight < 0.5) for (let t = -110; t <= 110; t += 11) {
      const e = pole.clone().multiplyScalar(Math.cos(t * D)).addScaledVector(wide, Math.sin(t * D)); const p = mid.clone().addScaledVector(e, r); const up = p.clone().sub(S).normalize(); const f = G.clone().sub(p).normalize(); const j = joint(f, up, hand, k); const q = p.clone().sub(S).applyQuaternion(back); const lift = (q.y + 0.07 * st.s) / (0.06 * st.s); const inward = (-k * q.x + 0.01) / (0.05 * st.s);
      const cost = over(j.bend, JOINT.palm) ** 2 + over(-j.bend, JOINT.back) ** 2 + 1.3 * over(Math.abs(j.side), JOINT.side + SLANT * stick) ** 2 + 0.7 * over(Math.abs(j.turn), JOINT.turn) ** 2 + 0.55 * (t / 55) ** 2 + 0.7 * Math.max(0, lift) ** 2 + 1.2 * Math.max(0, inward) ** 2; const w = Math.exp(-cost / 0.22) + 1e-9; sum += w; best.addScaledVector(e, w);
    } else best.copy(pole); best.addScaledVector(dir, -best.dot(dir)); if (best.lengthSq() < 1e-6) best.copy(pole); E = mid.addScaledVector(best.normalize(), r);
    if (straight >= 0.5) break; const f = G.clone().sub(E).normalize(); const j = joint(f, E.clone().sub(S).normalize(), hand, k); const bend = soft(j.bend, j.bend > 0 ? JOINT.palm : JOINT.back) * D; const lean = soft(j.side, JOINT.side) * D; const v = new Vector3(0, Math.sin(lean), -Math.sin(bend)); v.x = Math.sqrt(Math.max(0.02, 1 - v.y * v.y - v.z * v.z)); hand.premultiply(new Quaternion().setFromUnitVectors(v.normalize().applyQuaternion(hand), f)); const turn = j.turn - soft(j.turn, JOINT.turn + 8); if (Math.abs(turn) > 0.1) hand.premultiply(new Quaternion().setFromAxisAngle(f, turn * D * k));
  }
  const wrist = goal.clone().sub(H.palm.clone().applyQuaternion(hand.clone().multiply(H.q.clone().invert()))); if (wrist.distanceTo(G) > 1e-4 && straight < 0.5) { const f = wrist.clone().sub(E); if (Math.abs(f.length() - b) < 0.02) G = E.clone().addScaledVector(f.normalize(), b); } return { E, G, hand };
}
/** the upper arm: the short way from the chest, so that the sleeve does not wring */
function bone(rest, to, rig, H, chest) { const r = rest.clone().normalize(); return new Quaternion().setFromUnitVectors(r.clone().applyQuaternion(chest), to.clone().normalize()).multiply(chest); }

/** the frame of something held: at the palm, y along the fist toward the thumb, z out of the palm, x along the fingers */
export function grip(st, W, side, out, slant = 0) {
  const H = st.hand[side]; const h = st.rig.at[`${side}Hand`]; const q = new Quaternion().setFromRotationMatrix(W[h]).multiply(H.q); const p = H.palm.clone().applyMatrix4(W[h]); const n = Z.clone().applyQuaternion(q); const x = X.clone().applyQuaternion(q); const y = new Vector3().crossVectors(n, x).multiplyScalar(H.k); if (slant) { x.applyAxisAngle(n, slant * D); y.applyAxisAngle(n, slant * D); } return out.makeBasis(x.multiplyScalar(H.k), y, n).setPosition(p.addScaledVector(n, 0.024 * st.s));
}

// ---------------------------------------------------------------- waiting
/** One small thing to do while waiting, as a move of its own. It starts and ends in the first pose of `move`, so any of them can follow any other.
 *  small: {seconds, tracks: {name: [[t, difference]]}, hands: {right: [{t, d: [difference in metres], tip, palm, ...}]}, fingers, face, gaze, blink, things: {0: {k: ...}}} */
export function rest(move, small) {
  const S = small.seconds || 5; const amp = small.own ? 1 : (move.mood?.amp ?? 1); const T = {}; const base = (k) => value(move.tracks?.[k], 0, move.seconds);
  for (const k of new Set([...Object.keys(move.tracks || {}), ...Object.keys(small.tracks || {})])) { const b = base(k); const d = small.tracks?.[k]; T[k] = d ? d.map(([t, v, ...e]) => [t, b + v * (k === 'lid' || k.startsWith('gaze') ? 1 : amp), ...e]) : b; }
  for (const [k, d] of Object.entries(small.to || {})) T[k] = d.map(([t, v, ...e]) => [t, v === '=' ? base(k) : v, ...e]);
  if (small.flip) { const F = (k, v) => { T[k] = small.flip.map(([t, w]) => [t, v(w)]); }; const x = base('hips.x') || 0.022; const r = base('hips.roll') || 3.5; const [L, R] = [base('footL.heel'), base('footR.heel')]; F('hips.x', (w) => (w ? x * (1 - 2 * w) : base('hips.x'))); F('hips.roll', (w) => (w ? r * (1 - 2 * w) : base('hips.roll'))); F('footL.heel', (w) => L + (Math.max(R, 9) - L) * w); F('footR.heel', (w) => R + (Math.min(L, 2) - R) * w); }          // the weight goes to the other foot
  if (move.waitBounce !== undefined) T.bounce = move.waitBounce; const hands = {}; for (const s of SIDES) { const b = move.hands?.[s]?.[0]; if (!b) continue; const d = small.hands?.[s]; hands[s] = d ? d.map((k) => { const { d: o, ...r } = k; return { ...b, ...(r.up ? { tip: undefined } : r.tip ? { up: undefined } : {}), ...r, o: r.o || b.o.map((x, i) => x + (o?.[i] || 0)), arc: r.arc, e: r.e }; }) : [{ ...b, t: 0 }]; }
  const fingers = {}; for (const s of SIDES) { const b = move.fingers?.[s]?.[0]; if (b) fingers[s] = small.fingers?.[s] ? small.fingers[s].map(([t, v, ...e]) => [t, v === '=' ? b[1] : v, ...e]) : [[0, b[1]]]; }
  const face = {}; const smiles = move.mood?.smile ?? 1; for (const k of new Set([...Object.keys(move.face || {}), ...Object.keys(small.face || {})])) { const b = value(move.face?.[k], 0, move.seconds); face[k] = small.face?.[k] ? small.face[k].map(([t, v, ...e]) => [t, b + v * (k === 'smile' || k === 'mouthw' ? smiles : 1), ...e]) : b; }
  const props = (move.props || []).map((p, i) => { const own = small.things?.[i]; const flat = (v) => (Array.isArray(v) && Array.isArray(v[0]) ? v[0][1] : v); return { ...p, ...(p.keys ? { keys: [p.keys[0]] } : {}), ...(p.o ? { o: flat(p.o) } : {}), ...(p.r ? { r: flat(p.r) } : {}), ...(p.k !== undefined ? { k: flat(p.k) } : {}), ...(p.kind === 'confetti' ? { off: true } : {}), ...own }; });
  return { name: `${move.name}:${small.name}`, seconds: S, breath: move.breath, breathDepth: move.breathDepth, hang: move.hang, beats: move.beats ? Math.round((move.waitBeats || 8) * (S / 5)) : 0, tracks: T, hands: Object.keys(hands).length ? hands : undefined, fingers, face, props, blink: small.blink || [1.1, 3.7] };
}

// ---------------------------------------------------------------- the beginning
const STILL = [0.05, 0.50]; // seconds: how long the stand of the still picture is left behind
/** exactly the stand of the still pictures (RENDER/scripts/arm_pose.py), so that nobody sees the picture change into the living character */
export function stand(rig) {
  const P = rig.pose(); const a = 29 * D; for (const [s, k, down, fwd, bend] of [['left', 1, 13, 3, 17], ['right', -1, 11, -1.5, 11]]) { P.q[rig.at[`${s}UpperArm`]].setFromAxisAngle(Z, -down * k * D).multiply(new Quaternion().setFromAxisAngle(X, -fwd * D)); P.q[rig.at[`${s}LowerArm`]].setFromAxisAngle(new Vector3(Math.cos(a), k * Math.sin(a), 0), -bend * D); }
  const h = rig.json.stance; if (!h && !rig.shoe) return P;
  // a body type stands as it does in its moves, and shoes lift the heel: otherwise the feet would slide to their places when it comes alive
  const size = rig.json.leg.hip[2] / 0.8; rig.legs = h || PLAIN; if (h) { [['spine', 0.30], ['chest', 0.35], ['upperChest', 0.35]].forEach(([b, f]) => P.q[rig.at[b]].copy(turn(-f * h.chest, 0, 0))); P.q[rig.at.neck].copy(turn(h.chest * 0.38, 0, 0)); P.q[rig.at.head].copy(turn(h.chest * 0.62, 0, 0)); for (const s of SIDES) { const j = P.p[rig.at[`${s}Shoulder`]]; j.y -= h.drop * size; j.z -= h.back * size; } }
  legs(rig, P, () => 0, size, 0, 0, 0); return P;
}

/** the still picture as a clip: nothing has to be worked out for it, so a character can be shown at once and wait in it for its beginning */
export function standing(rig, opening) {
  const P = stand(rig); rig.help(P); return { name: 'stand', once: true, seconds: 60, keys: 1, q: Float32Array.from(P.q.flatMap((q) => q.toArray())), p: Float32Array.from(P.p.flatMap((p) => p.toArray())), lids: [0], gaze: [0, 0], face: {}, move: { ...opening, props: opening.props.map((p) => ({ ...p, z: 0 })) } };
}

/** How a character comes to hold what its move needs: from the stand of the still picture to the first pose of `move`, played once. Without it a thing is suddenly in the hands.
 *  how: {seconds, tracks: {name: [[t, value]]}, hands: {right: [key, ...]}, fingers, face, gaze, blink, things: {0: {z: size over time, ...}}}; '=' is the first pose of the move. What `how` leaves out:
 *  a hand that holds something goes behind the back and comes out with it, the feet step to their places one after the other, everything else glides over. */
export function enter(move, how = {}) {
  const S = how.seconds || ((move.props || []).length ? 2.6 : 1.6); const end = S - 0.2; const base = (k) => value(move.tracks?.[k], 0, move.seconds); const T = {}; const last = (b) => [[end, b], [S, b]]; const put1 = (keys, b, from) => [...(keys[0][0] > 0 ? [[0, from]] : []), ...keys.map(([t, v, ...e]) => [t, v === '=' ? b : v, ...e]), ...(keys[keys.length - 1][0] < end - 0.05 ? [[end, b]] : []), [S, b]];
  for (const k of new Set([...Object.keys(move.tracks || {}), ...Object.keys(how.tracks || {})])) { const b = base(k); T[k] = how.tracks?.[k] ? put1(how.tracks[k], b, 0) : /^foot|^knees/.test(k) ? [[0, 0], ...last(b)] : [[0, 0], [end * 0.45, b * 0.2], ...last(b)]; }
  // steps: a foot that has to go somewhere else is lifted; the other one carries meanwhile
  const steps = how.steps || [['L', 0.30], ['R', 0.75]]; for (const [c, t0] of steps) { const far = Math.hypot(base(`foot${c}.x`), base(`foot${c}.z`)) + Math.abs(base(`foot${c}.turn`)) * 0.0022; if (far < 0.006) continue; const t1 = t0 + 0.26 + Math.min(0.2, far); for (const q of ['x', 'z', 'turn', 'heel']) { const b = base(`foot${c}.${q}`); if (b || q === 'heel') T[`foot${c}.${q}`] = q === 'heel' ? [[0, 0], [t0, 0], [t0 + 0.1, 9 + 60 * far, 'o'], [t1, 0], ...last(b)] : [[0, 0], [t0 + 0.04, 0], [t1, b], [S, b]]; } T[`foot${c}.y`] = [[0, 0], [t0 + 0.02, 0], [(t0 + t1) / 2, 0.010 + 0.16 * far, 'o'], [t1, 0, 'i'], [S, 0]]; if (!how.tracks?.['hips.x']) { const x = base('hips.x'); const w = Math.min(0.020, far * 0.35) * (c === 'L' ? -1 : 1); (T['hips.x'] ||= [[0, 0], ...last(x)]).push([(t0 + t1) / 2, w]); T['hips.x'].sort((p, q) => p[0] - q[0]); } }
  const by = (p, i) => (p.kind === 'confetti' || SIDES.includes(p.in) || how.things?.[i]?.o || how.things?.[i]?.keys ? undefined : 'right'); const brings = (s) => (move.props || []).some((p, i) => p.in === s || by(p, i) === s);
  const hands = {}; for (const s of SIDES) { const k = s === 'left' ? 1 : -1; const free = hanging(s, 0, move.hang || 0); const b = move.hands?.[s]?.[0]; const own = how.hands?.[s]; const holds = brings(s); if (!b && !own) continue; const to = { ...(b || free), arc: undefined, e: undefined }; const mid = own || (holds ? behind(k, to) : []); hands[s] = [{ ...free, t: 0 }, ...(mid.length ? mid : [{ ...free, t: 0.7 }]), { ...to, t: end, ...(how.last?.[s] || {}) }, { ...to, t: S }].filter((x, i, a) => !i || x.t > a[i - 1].t); }
  const fingers = {}; for (const s of SIDES) { const b = move.fingers?.[s]?.[0]?.[1] || 'relax'; const own = how.fingers?.[s]; const holds = brings(s); fingers[s] = [[0, 'relax'], ...(own ? own.map(([t, v, ...e]) => [t, v === '=' ? b : v, ...e]) : holds ? [[0.55, 'relax'], [0.80, 'soft'], [1.0, b]] : []), [end, b], [S, b]]; }
  const face = {}; for (const k of new Set([...Object.keys(move.face || {}), ...Object.keys(how.face || {})])) { const b = value(move.face?.[k], 0, move.seconds); face[k] = how.face?.[k] ? put1(how.face[k], b, 0) : [[0, 0], [end * 0.4, 0], ...last(b)]; }
  const flat = (v) => (Array.isArray(v) && Array.isArray(v[0]) ? v[0][1] : v); const props = (move.props || []).map((p, i) => ({ ...p, ...(p.keys ? { keys: [p.keys[0]] } : {}), ...(p.o ? { o: flat(p.o) } : {}), ...(p.r ? { r: flat(p.r) } : {}), ...(p.k !== undefined ? { k: flat(p.k) } : {}), ...(p.kind === 'confetti' ? { off: true } : { z: [[0, 0], [0.82, 0], [1.05, 0.5], [1.28, 1], [S, 1]], by: by(p, i) }), ...how.things?.[i] }));
  return { name: `${move.name}:enter`, once: true, seconds: S, breath: move.breath, breathDepth: move.breathDepth, hang: move.hang, beats: move.beats ? Math.max(1, Math.round((move.beats * S) / move.seconds)) : 0, tracks: T, hands: Object.keys(hands).length ? hands : undefined, fingers, face, props, blink: how.blink || [0.55] };
}
/** behind the back, as people hold a present there: at the height of the belt, the forearm across, the elbow beside the body, the palm away from it; then around the hip to the front */
function behind(k, to) { const at = k > 0 ? 'hipL' : 'hipR'; const dir = to.up ? { up: [0, 1, 0.1] } : { tip: [-k, 0.05, -0.15] }; const back = { at, o: [-k * 0.100, 0.115, -0.205], ...dir, palm: [0, 0.15, -1], el: [k * 0.4, 0, -0.5] }; return [{ ...back, t: 0.85, arc: [k * 0.10, 0, -0.03] }, { ...back, t: 1.05 }, { at, o: [k * 0.155, 0.090, 0.050], ...(to.up ? { up: [k * 0.15, 1, 0.25] } : { tip: [k * 0.1, -0.5, 0.85] }), palm: [-k * 0.8, 0, -0.35], el: [k * 0.3, 0, -0.5], t: 1.45, e: 's' }]; }
const hanging = (side, swing = 0, more = 0) => { const k = side === 'left' ? 1 : -1; return { t: 0, at: side === 'left' ? 'shoulderL' : 'shoulderR', o: [k * (0.085 + more), -0.445, 0.045 + swing], tip: [k * 0.04, -1, 0.16], palm: [-k, 0, -0.12], el: [k * 0.2, 0, -0.5], free: 0.55 }; };

/** a clip as plain numbers: small, quick to read, and can be handed over by a worker */
export function pack(clip) {
  const n = clip.keys; const B = clip.frames[0].q.length; const q = new Float32Array(n * B * 4); const p = new Float32Array(n * B * 3); clip.frames.forEach((F, k) => { for (let i = 0; i < B; i++) { F.q[i].toArray(q, (k * B + i) * 4); F.p[i].toArray(p, (k * B + i) * 3); } });
  return { name: clip.name, once: !!clip.move.once, seconds: clip.seconds, keys: n, q, p, lids: Float32Array.from(clip.lids), gaze: Float32Array.from(clip.gaze.flat()), face: Object.fromEntries(Object.keys(clip.face[0] || {}).map((f) => [f, Float32Array.from(clip.face.map((x) => x[f]))])), report: clip.report, lift: clip.lift, rel: clip.rel, slips: Float32Array.from(clip.slips.flat()) };
}
