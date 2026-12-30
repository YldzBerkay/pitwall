// Parcalarin gorunen yuzeyindeki noktalar: uygulama etiketten parcaya beyaz cizgi ceker.
// Yuzey noktalari pakette hazirdir (pack.mjs); burada yalniz dogru yan secilir ve ekrana izdusurulur.
const PARTS = ['frontWing', 'floor', 'sidepod', 'rearWing', 'suspension', 'powerUnit'], HUB = [1.68, .3625, .945], r4 = (n) => +n.toFixed(4);
export function partPoints(car, view, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), a = view.az * Math.PI / 180, x = Math.cos(a), z = Math.sin(a), cx = x * c - z * s, cz = x * s + z * c, side = cz >= 0 ? 1 : -1, az = Math.atan2(Math.abs(cz), cx) * 57.3, out = {};
  for (const k of PARTS) { const p = k === 'suspension' && az > 34 && az < 150 ? HUB : car.anchor(k, az > 128 || az < 18), X = p[0], Z = p[2] * side, q = view.at(X * c + Z * s, p[1], -X * s + Z * c); out[k] = { x: r4(q[0] * .5 + .5), y: r4(.5 - q[1] * .5) }; }
  return out;
}
