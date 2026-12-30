// The two presenters at the desk: what each of them does in each mood. Defne (p1) stands on the left of the picture, Kerem (p2) on the right. Places are metres in the room (pozlar.mjs `room`): the desk top lies at TOP.
import { pose, room } from './pozlar.mjs';
export const TOP = { erkek: 0.905, kiz: 0.845 }; // she stands on a step behind the desk
const K = 'kiz'; const E = 'erkek'; const flat = { palm: [0, -1, 0], el: [0, 0, -0.2] }; const SOFT = [0.12, 0.18, 0.22, 0.26, 0.30, 4];
const rest = (b, k, x, z, dy = 0, tip = [-k * 0.55, 0.0, 0.85]) => ({ t: 0, at: 'room', o: room(b, k * x, TOP[b] + 0.021 + dy, z), tip, ...flat, palm: [k * 0.05, -1, -0.05], el: [k * 0.35, 0, -0.35] });
const folded = (b) => ({ right: [rest(b, -1, 0.030, 0.285, 0.021, [0.93, 0.02, 0.35])], left: [rest(b, 1, 0.045, 0.275, 0, [-0.93, 0.0, 0.35])] });
const body = (x) => ({ 'hips.x': 0, 'hips.roll': 0, 'hips.y': -0.006, bend: 4, twist: 0, side: 0, knees: -0.02, ...x });
const P = (tracks, hands, fingers) => ({ tracks: body(tracks), hands, fingers }); const both = { right: [[0, SOFT]], left: [[0, SOFT]] };
export const DESK = {
  neutral: {
    p1: { move: pose(P({ 'hips.yaw': -6, twist: -4, bend: 3 }, { left: [rest(K, 1, 0.115, 0.260)], right: [{ t: 0, at: 'chest', o: [-0.150, -0.055, 0.215], tip: [-0.15, 0.42, 0.88], palm: [0.55, 0.78, 0.15], el: [-0.25, -0.1, 0] }] }, { left: [[0, SOFT]], right: [[0, [0.05, 0.12, 0.18, 0.26, 0.34, 4]]] }), { yaw: 8, pitch: 1, roll: -4, look: [-0.03, 0], face: { smile: 0.070, brow: 0.020, mouthw: 0.08 } }) },
    p2: { move: pose(P({ 'hips.yaw': -8, twist: -4, bend: 4 }, folded(E), both), { yaw: -22, pitch: 2, roll: 3, look: [-0.05, 0], face: { smile: 0.055, brow: 0.012 } }) } },
  excited: {
    p1: { move: pose(P({ 'hips.yaw': -8, twist: -6, bend: -3, shrug: 0.014 }, { right: [{ t: 0, at: 'shoulderR', o: [-0.150, 0.120, 0.150], tip: [-0.05, 1, 0.10], palm: [0.60, 0.05, 0.80], el: [-0.4, 0, 0] }], left: [{ t: 0, at: 'shoulderL', o: [0.120, 0.040, 0.200], tip: [0.05, 1, 0.10], palm: [-0.60, 0.05, 0.80], el: [0.4, 0, 0] }] }, { right: [[0, 'fist']], left: [[0, 'fist']] }), { yaw: -4, pitch: -5, roll: -6, look: [0, 0.03], lid: 0.10, face: { smile: 0.100, brow: 0.050, mouthw: 0.20 } }) },
    p2: { move: pose(P({ 'hips.yaw': -6, twist: -6, bend: 6, shrug: 0.006 }, { right: [rest(E, -1, 0.150, 0.265)], left: [{ t: 0, at: 'shoulderL', o: [0.080, -0.030, 0.290], tip: [-0.10, 0.55, 0.84], palm: [-0.70, 0.55, 0.35], el: [0.3, -0.1, 0] }] }, { right: [[0, SOFT]], left: [[0, 'open']] }), { yaw: -16, pitch: -2, roll: 5, look: [0.03, 0.02], face: { smile: 0.095, brow: 0.055, mouthw: 0.16 } }) } },
  serious: {
    p1: { move: pose(P({ 'hips.yaw': 4, twist: 2, bend: 6 }, folded(K), both), { yaw: 0, pitch: 5, roll: -2, look: [0, 0.03], face: { smile: -0.030, brow: 0.004, browtilt: -9, mouthw: -0.06 } }) },
    p2: { move: pose(P({ 'hips.yaw': -8, twist: -4, bend: 7 }, { right: [rest(E, -1, 0.110, 0.275, 0, [0.35, 0, 0.93])], left: [{ t: 0, at: 'chin', o: [0.026, -0.036, 0.030], tip: [-0.40, 0.90, -0.05], palm: [-0.45, 0.10, -0.88], el: [0.2, -0.35, 0.1] }] }, { right: [[0, SOFT]], left: [[0, [0.10, 0.22, 0.62, 0.72, 0.80, 0]]] }), { yaw: -20, pitch: 6, roll: -5, look: [-0.06, 0], face: { smile: -0.025, brow: 0.010, browtilt: -4, mouthw: -0.05 } }) } },
};
