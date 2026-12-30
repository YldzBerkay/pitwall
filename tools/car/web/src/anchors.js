// Parcalarin gorunen yuzeyindeki noktalar (uygulama etiketten parcaya beyaz cizgi ceker) ve ekrana izdusum.
import * as THREE from 'three';
const ray = new THREE.Raycaster(), v = new THREE.Vector3(), m4 = new THREE.Matrix4();
// [aday nokta (x, y, |z|), bakis yonu (disaridan)] -- arac ekseninde; z isareti kameranin tarafina gore
const P = {
  frontWing: { p: [2.16, .22, .52], d: [.35, 1, .25], r: 'frontWing' }, floor: { p: [.10, .07, .70], d: [0, .55, 1], r: 'floor' }, sidepod: { p: [.05, .52, .66], d: [0, .35, 1], r: 'sidepod' },
  rearWing: { p: [-1.95, .84, .56], d: [0, 0, 1], r: 'rearWing', back: { p: [-1.98, .93, .20], d: [-.55, .8, 0] } }, suspension: { p: [1.55, .50, .44], d: [.2, 1, .1], r: 'suspension', side: [1.575, .385, .945] }, powerUnit: { p: [-.62, .86, .13], d: [0, .45, 1], r: 'powerUnit' },
};
export function partPoints(car, cam) {
  const root = car.root; root.updateWorldMatrix(true, true); m4.copy(root.matrixWorld).invert(); const c = v.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(m4).clone(), s = c.z >= 0 ? 1 : -1, az = Math.atan2(Math.abs(c.z), c.x) * 57.3, out = {}; car._pc ||= new Map();
  for (const k in P) {
    const q = P[k], n = car.state.parts[k]; let w;
    if (k === 'suspension' && az > 34 && az < 150) w = new THREE.Vector3(q.side[0], q.side[1], q.side[2] * s);
    else { const u = k === 'rearWing' && (az > 128 || az < 18) ? q.back : q, key = `${k}${n}${s}${u === q ? 0 : 1}`; w = car._pc.get(key); if (!w) { const d = new THREE.Vector3(u.d[0], u.d[1], u.d[2] * s).normalize(), p = new THREE.Vector3(u.p[0], u.p[1], u.p[2] * s); ray.set(p.clone().addScaledVector(d, .5).applyMatrix4(root.matrixWorld), d.clone().negate().transformDirection(root.matrixWorld)); ray.far = 1.1; const L = []; for (const o of car.part(k, n)) o.traverse((x) => { if (x.isMesh && !x.material.transparent) L.push(x); }); const h = ray.intersectObjects(L, false)[0]; w = h ? h.point.clone().applyMatrix4(m4) : p; car._pc.set(key, w); } }
    v.copy(w).applyMatrix4(root.matrixWorld).project(cam); out[k] = { x: +(v.x * .5 + .5).toFixed(4), y: +(.5 - v.y * .5).toFixed(4) };
  } return out;
}
