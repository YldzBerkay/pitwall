// Body types. A type is a rule, not a file: every bone gets a small change of the resting body (narrower, fuller, closer to the middle) that is put into its bind matrix. The graphics chip then does it for everything the bone holds: skin,
// any garment, shoes, hair. A new type is one entry in FIGURES and goes with everything there is and everything to come.
import * as THREE from 'three';

/** widths against the body as it is: [across, deep] for the trunk at hips, waist, chest and shoulders; arm, forearm, hand, thigh, shin, neck: thickness. stance: how the type stands: arms (share of the way the hands hang away from the body), front (metres the hands hang further in front), elbow (share of its turn to the outside), near (metres each foot is closer to the middle), turn (share of the turn of the feet),
 * back and drop (metres the shoulders are drawn back and down), chest (degrees the chest is lifted), tall (metres of the usual sinking in the knees that this type does not do).
 * Measured on a photo of a woman who stands at ease (fig. 3a of PMC11492508): the shoulder a little behind the ear, the upper arm upright, the forearm some 20 degrees forward, hip and knee over each other. */
export const FIGURES = {
  // `head`: how large the head is. The bodies were made with the heads of children; at nine tenths they read as grown-up
  atletik: { hips: [1.0, 1.0], waist: [1.0, 1.0], chest: [1.03, 1.01], shoulders: [1.07, 1.02], arm: 1.05, forearm: 1.05, hand: 1, thigh: 1.02, shin: 1.0, neck: 1.12, head: 0.895 },
  zayif: { hips: [0.95, 0.96], waist: [0.93, 0.94], chest: [0.96, 0.96], shoulders: [1.0, 0.98], arm: 0.93, forearm: 0.95, hand: 0.98, thigh: 0.95, shin: 0.95, neck: 1.02, head: 0.885 },
  iri: { hips: [1.09, 1.10], waist: [1.16, 1.20], chest: [1.12, 1.12], shoulders: [1.13, 1.09], arm: 1.17, forearm: 1.13, hand: 1.03, thigh: 1.12, shin: 1.08, neck: 1.24, head: 0.915 },
  ince: { hips: [0.95, 0.96], waist: [0.92, 0.93], chest: [0.89, 0.92], shoulders: [0.91, 0.93], arm: 0.85, forearm: 0.86, hand: 0.90, thigh: 0.955, shin: 0.93, neck: 0.97, head: 0.845, stance: { arms: 0.70, front: -0.022, elbow: 0, near: 0.022, turn: 0.5, back: 0.027, drop: 0.007, chest: 6, tall: 0.0075 } },
  dolgun: { hips: [1.17, 1.20], waist: [1.27, 1.32], chest: [1.10, 1.18], shoulders: [0.97, 1.06], arm: 1.14, forearm: 1.06, hand: 0.96, thigh: 1.22, shin: 1.12, neck: 1.08, head: 0.88, stance: { arms: 0.90, front: -0.005, elbow: 0.3, near: 0.012, turn: 0.6, back: 0.025, drop: 0.006, chest: 5, tall: 0.0075 } },
};

/** the same types for the living people beside a car in real metres: longer legs and a head that is a little smaller still. `uzun_atletik` and so on */
for (const [k, F] of Object.entries({ ...FIGURES })) FIGURES[`uzun_${k}`] = { ...F, head: F.head * 0.955, leg: 1.06 };

const made = new Map();
/** the skeleton of a type -> { bones: as in the body's file, bind: one matrix per bone (y up), fit: does the same to the measures of a garment (what the hands go around) } */
export function figureOf(bones, name) {
  const F = bones.body === 'kiz' && FIGURES[name] && FIGURES[name].head > 0.88 ? { ...FIGURES[name], head: FIGURES[name].head - 0.035 } : FIGURES[name]; /* her head was made larger than his */ if (!F) return { bones, bind: null, fit: (x) => x }; const id = `${bones.body}:${name}`; if (made.has(id)) return made.get(id);
  const V = (p) => new THREE.Vector3(p[0], p[2], -p[1]); const back = (v) => [v.x, -v.z, v.y]; const heads = Object.fromEntries(bones.bones.map((b) => [b.name, V(b.head)])); const z0 = -bones.mid.y; const armX = bones.arm.x; const legX = Math.abs(heads.leftUpperLeg.x);
  const trunk = ([x, z]) => new THREE.Matrix4().makeScale(x, 1, z).setPosition(0, 0, z0 * (1 - z)); const shift = (x) => new THREE.Matrix4().makeTranslation(x, 0, 0);
  const round = (from, to, r) => { const d = to.clone().sub(from).normalize(); const m = new THREE.Matrix4().set(r + (1 - r) * d.x * d.x, (1 - r) * d.x * d.y, (1 - r) * d.x * d.z, 0, (1 - r) * d.x * d.y, r + (1 - r) * d.y * d.y, (1 - r) * d.y * d.z, 0, (1 - r) * d.x * d.z, (1 - r) * d.y * d.z, r + (1 - r) * d.z * d.z, 0, 0, 0, 0, 1); return new THREE.Matrix4().makeTranslation(from.x, from.y, from.z).multiply(m).multiply(new THREE.Matrix4().makeTranslation(-from.x, -from.y, -from.z)); };
  const H = F.head ?? 1; const joint = heads.head; const big = new THREE.Matrix4().makeScale(H, H, H).setPosition(joint.x * (1 - H), joint.y * (1 - H), joint.z * (1 - H)); const ankle = heads.leftFoot.y; const S = F.leg ?? 1; const rise = (S - 1) * (heads.leftUpperLeg.y - ankle); const lifted = new THREE.Matrix4().makeTranslation(0, rise, 0); const longer = new THREE.Matrix4().makeScale(1, S, 1).setPosition(0, ankle * (1 - S), 0); const up = (y) => joint.y + (y - joint.y) * H + rise;
  const of = (n) => { const m = plain(n); if (S === 1 || n === 'root' || /(Foot|Toes)$/.test(n)) return m; return (/(Upper|Lower)Leg\d?$/.test(n) ? longer : lifted).clone().multiply(m); };
  const plain = (n) => {
    const s = n.startsWith('left') ? 'left' : n.startsWith('right') ? 'right' : null; const k = s === 'left' ? 1 : -1; const b = s ? n.slice(s.length) : n; const arm = shift(k * (F.shoulders[0] - 1) * armX); const leg = shift(k * (F.hips[0] - 1) * legX);
    if (b === 'root') return new THREE.Matrix4(); if (/^(head|hair)$/.test(b)) return big.clone(); if (b === 'neck') return round(heads.neck, heads.head, F.neck); if (/^(hips|skirt)$/.test(b)) return trunk(F.hips); if (b === 'spine') return trunk(F.waist); if (b === 'chest') return trunk(F.chest); if (/^(upperChest|ribs|Shoulder)/.test(b)) return trunk(F.shoulders);
    if (/^UpperArm/.test(b)) return arm.multiply(round(heads[`${s}UpperArm`], heads[`${s}LowerArm`], F.arm)); if (/^LowerArm/.test(b)) return arm.multiply(round(heads[`${s}LowerArm`], heads[`${s}Hand`], F.forearm)); if (/^UpperLeg/.test(b)) return leg.multiply(round(heads[`${s}UpperLeg`], heads[`${s}LowerLeg`], F.thigh)); if (/^LowerLeg/.test(b)) return leg.multiply(round(heads[`${s}LowerLeg`], heads[`${s}Foot`], F.shin)); if (/^(Foot|Toes)/.test(b)) return leg;
    const w = heads[`${s}Hand`]; return arm.multiply(new THREE.Matrix4().makeScale(F.hand, F.hand, F.hand).setPosition(w.x * (1 - F.hand), w.y * (1 - F.hand), w.z * (1 - F.hand)));
  };
  const bind = bones.bones.map((b) => of(b.name)); const at = Object.fromEntries(bones.bones.map((b, i) => [b.name, i])); const tips = Object.fromEntries(Object.entries(bones.tips).map(([n, p]) => [n, back(V(p).applyMatrix4(bind[at[`${n}Distal`]]))]));
  const json = { ...bones, body: id, tips, bones: bones.bones.map((b, i) => ({ ...b, head: back(V(b.head).applyMatrix4(bind[i])) })), arm: { ...bones.arm, x: armX * F.shoulders[0], z: bones.arm.z + rise }, mid: Object.fromEntries(Object.entries(bones.mid).map(([k, v]) => [k, k === 'y' ? v : v + rise])), leg: { ...bones.leg, hip: [bones.leg.hip[0], bones.leg.hip[1], bones.leg.hip[2] + rise], knee: [bones.leg.knee[0], bones.leg.knee[1], ankle + (bones.leg.knee[2] - ankle) * S] }, chin: up(bones.chin), headChin: bones.chin, ...(F.stance ? { stance: F.stance } : {}) };
  const ball = (m) => (m ? { ...m, centre: new THREE.Vector3(...m.centre).applyMatrix4(big).add(new THREE.Vector3(0, rise, 0)).toArray(), r: m.r.map((x) => x * H) } : m);
  // the measures: points with their bones, and the widths around the trunk by height
  const M = bones.mid; const wide = (h) => { const L = [[M.hips, F.hips], [M.chest - 0.02, F.waist], [M.upperChest, F.chest], [M.shoulder, F.shoulders]]; let i = 0; while (i < L.length - 2 && h > L[i + 1][0]) i++; const u = Math.min(1, Math.max(0, (h - L[i][0]) / (L[i + 1][0] - L[i][0]))); return [0, 1].map((q) => L[i][1][q] + (L[i + 1][1][q] - L[i][1][q]) * u); };
  const ring = (m) => { if (!m) return m; const r = m.r.slice(); for (let h = 0; h < m.rows; h++) { const [x, z] = wide(m.z0 + (h + 0.5) * m.step); for (let a = 0; a < m.turns; a++) { const t = ((a + 0.5) / m.turns) * 2 * Math.PI; r[h * m.turns + a] *= Math.hypot(Math.sin(t) * x, Math.cos(t) * z); } } return { ...m, r, z0: m.z0 + rise }; };
  const v = new THREE.Vector3(); const moved = (g) => { if (!g) return g; const out = {}; for (const [s, q] of Object.entries(g)) { const p = q.p.slice(); for (let i = 0; i < p.length / 3; i++) { let x = 0; let y = 0; let z = 0; for (let c = 0; c < 4; c++) { const w = q.w[i * 4 + c]; if (!w) continue; v.set(q.p[i * 3], q.p[i * 3 + 1], q.p[i * 3 + 2]).applyMatrix4(bind[q.j[i * 4 + c]]); x += w * v.x; y += w * v.y; z += w * v.z; } p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; } out[s] = { ...q, p }; } return out; };
  const known = new WeakMap(); const fit = (part) => { if (!known.has(part)) known.set(part, { ...part, info: { ...part.info, around: ring(part.info.around), bare: ring(part.info.bare), skull: ball(part.info.skull), probes: moved(part.info.probes), upper: moved(part.info.upper) } }); return known.get(part); };
  const res = { bones: json, bind, fit }; made.set(id, res); return res;
}

/** The folds of trousers on a seat lie on the leg with next to no room (worked out on the body as it was made). On another type the skin under long trousers steps back by a centimetre while it sits, from the knee cap to the hip; nobody sees that skin */
export const snug = (mat, rig, seat) => {
  const before = mat.onBeforeCompile; const key = mat.customProgramCacheKey(); const knee = rig.head[rig.at.leftLowerLeg].y; const hip = rig.head[rig.at.leftUpperLeg].y + 0.03; const f = (x) => (x / 2).toFixed(4);
  mat.onBeforeCompile = (x, r) => { before?.(x, r); x.uniforms.sits = seat; if (!x.vertexShader.includes('uniform float sits;')) x.vertexShader = `uniform float sits;\n${x.vertexShader}`; x.vertexShader = x.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n if(sits>.5 && abs(position.x)<${f(0.21)}) transformed-=normal*.005*smoothstep(${f(knee - 0.16)},${f(knee - 0.10)},position.y)*(1.-smoothstep(${f(hip)},${f(hip + 0.04)},position.y));`); };
  mat.customProgramCacheKey = () => `${key} dar ${f(knee)}`; return mat;
};
