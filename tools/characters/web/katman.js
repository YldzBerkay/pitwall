// A picture that plain React Native can colour: the character is drawn once in every team's colours and taken apart into four layers (see README.md):
//   a: where the first colour is, b: where the second one is, s: light and shade on both (grey with alpha), base: everything else.
// For every dot the straight line is found that turns the flat colour into what the 3D picture shows, over all teams at once: seen = flat * (1 - alpha) + grey * alpha.
import * as THREE from 'three';

const FACE = { front: THREE.FrontSide, back: THREE.BackSide, both: THREE.DoubleSide };
const plain = (side) => new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 1), side, toneMapped: false });
function masked(map, side) { const m = new THREE.MeshBasicMaterial({ map, side, toneMapped: false }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec3 m_=texture2D(map,vMapUv).rgb; diffuseColor=vec4(m_.r,m_.g,clamp(1.-m_.r-m_.g,0.,1.),1.);'); }; m.customProgramCacheKey = () => 'maske'; return m; }

/** draws `scene` as it is seen by `camera`, but every place in red (first colour), green (second colour) or blue (anything else) -> bytes, row 0 at the bottom */
export function maskOf(renderer, scene, camera, w, h, hide = () => false) {
  const was = []; const byName = new Map(); scene.traverse((o) => { if (o.isMesh && o.material.mask) byName.set(o.name, o.material.mask); });
  scene.traverse((o) => { if (!o.isMesh && !o.isSprite) return; was.push([o, o.material, o.visible]); if (o.isSprite || o.name === 'cam' || o.name === 'lids' || o.material.transparent || hide(o)) { o.visible = false; return; } const map = o.material.mask || (o.name.endsWith('_ic') && byName.get(o.name.slice(0, -3))); const side = o.material.side; o.material = map ? masked(map, side) : plain(side); });
  const t = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace }); const shadow = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; const lights = []; scene.traverse((o) => { if (o.isLight && o.visible) { lights.push(o); o.visible = false; } }); renderer.setRenderTarget(t); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera); const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(t, 0, 0, w, h, px); renderer.setRenderTarget(null); t.dispose(); lights.forEach((l) => { l.visible = true; }); renderer.shadowMap.enabled = shadow;
  for (const [o, m, v] of was) { if (o.material !== m) o.material.dispose(); o.material = m; o.visible = v; } return px;
}

/** mean of squares of k by k dots, turned the right way up */
function shrink(px, W, H, k) { const w = W / k; const h = H / k; const o = new Float32Array(w * h * 4); for (let y = 0; y < H; y++) { const r = h - 1 - Math.floor(y / k); for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const j = (r * w + Math.floor(x / k)) * 4; o[j] += px[i]; o[j + 1] += px[i + 1]; o[j + 2] += px[i + 2]; o[j + 3] += px[i + 3]; } } const f = 1 / (255 * k * k); for (let i = 0; i < o.length; i++) o[i] *= f; return o; }

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** draw(): draws the picture at k times its size and leaves it in the canvas; dress(team): changes the colours. teams: [{primary, secondary}] -> {w, h, a, b, s, base}: canvases */
export function layers({ renderer, scene, camera, draw, dress, teams, w, h, k = 3, hide }) {
  const gl = renderer.getContext(); const W = w * k; const H = h * k; const n = w * h; const read = () => { const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return shrink(px, W, H, k); };
  const M = shrink(maskOf(renderer, scene, camera, W, H, hide), W, H, k); const seen = teams.map((t) => { dress(t); draw(); return read(); }); const flat = teams.map((t) => [rgb(t.primary), rgb(t.secondary)]);
  const make = () => new ImageData(w, h); const out = { a: make(), b: make(), s: make(), base: make() }; const slope = new Float32Array(n); const grey = new Float32Array(n); const on = new Float32Array(n); const other = new Float32Array(n);
  // what is not cloth of the team is the same in every team: the mean
  for (let i = 0; i < n; i++) {
    const p = i * 4; const all = Math.min(1, seen[0][p + 3]); let [r, g, b] = [M[p], M[p + 1], M[p + 2]]; const sum = r + g + b; const f = sum > 0.002 ? all / sum : 0; r *= f; g *= f; b = sum > 0.002 ? b * f : all; const co = Math.min(1, b); const cloth = r + g; other[i] = co; on[i] = cloth; if (co > 0.996 || cloth < 0.004) continue;
    const free = Math.max(1e-4, 1 - co); out.a.data[p + 3] = Math.round(255 * Math.min(1, r / Math.max(1e-4, 1 - co - g))); out.b.data[p + 3] = Math.round(255 * Math.min(1, g / free));
  }
  // the colour of the other part of a dot on the edge: taken from the nearest dots that have nothing else, so that no team bleeds into it
  const pure = new Float32Array(n * 3); const has = new Uint8Array(n); for (let i = 0; i < n; i++) if (other[i] > 0.985 * Math.max(0.02, seen[0][i * 4 + 3]) && other[i] > 0.02) { for (let c = 0; c < 3; c++) { let v = 0; for (const s of seen) v += s[i * 4 + c]; pure[i * 3 + c] = v / seen.length / other[i]; } has[i] = 1; }
  for (let round = 0; round < 4; round++) { const add = []; for (let i = 0; i < n; i++) { if (has[i]) continue; const x = i % w; const y = (i / w) | 0; let v = [0, 0, 0]; let q = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!has[j]) continue; const wt = dx && dy ? 0.7 : 1; for (let c = 0; c < 3; c++) v[c] += pure[j * 3 + c] * wt; q += wt; } if (q) add.push([i, v[0] / q, v[1] / q, v[2] / q]); } for (const [i, ...v] of add) { pure.set(v, i * 3); has[i] = 1; } }
  // how the light falls on the cloth: read where a dot is all cloth, carried on to the dots of the edges
  const flatAt = (i) => { const p = i * 4; const wa = M[p] / (M[p] + M[p + 1] + 1e-6); return (t, c) => flat[t][0][c] * wa + flat[t][1][c] * (1 - wa); };
  const fit = (i, minus) => { const p = i * 4; const X = flatAt(i); const cloth = on[i]; let sx = 0; let sy = 0; let xx = 0; let xy = 0; let q = 0; for (let t = 0; t < seen.length; t++) for (let c = 0; c < 3; c++) { const x = X(t, c); const y = Math.min(1, Math.max(0, (seen[t][p + c] - minus(c)) / cloth)); sx += x; sy += y; xx += x * x; xy += x * y; q++; } const mx = sx / q; const my = sy / q; const vx = xx / q - mx * mx; let m = vx > 1e-4 ? (xy / q - mx * my) / vx : 1; m = Math.min(1, Math.max(0.05, m)); let c0 = my - m * mx; if (c0 < 0) { m = Math.min(1, Math.max(0.05, xy / xx)); c0 = 0; } if (c0 > 1 - m) c0 = 1 - m; slope[i] = m; grey[i] = c0; };
  const known = new Uint8Array(n); for (let i = 0; i < n; i++) if (on[i] > 0.05 && other[i] < 0.015) { fit(i, () => 0); known[i] = 1; }
  for (let round = 0; round < 6; round++) { const add = []; for (let i = 0; i < n; i++) { if (known[i] || on[i] < 0.004) continue; const x = i % w; const y = (i / w) | 0; let m = 0; let c = 0; let q = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!known[j]) continue; m += slope[j]; c += grey[j]; q++; } if (q) add.push([i, m / q, c / q]); } for (const [i, m, c] of add) { slope[i] = m; grey[i] = c; known[i] = 1; } }
  for (let i = 0; i < n; i++) {
    const p = i * 4; const co = other[i]; const cloth = on[i]; if (cloth >= 0.004 && !known[i]) fit(i, (c) => (has[i] ? pure[i * 3 + c] * co : 0));
    if (co > 0.003) { const X = flatAt(i); for (let c = 0; c < 3; c++) { let v = has[i] ? pure[i * 3 + c] : 0; if (!has[i]) { for (let t = 0; t < seen.length; t++) v += (seen[t][p + c] - (cloth > 0.004 ? cloth * (slope[i] * X(t, c) + grey[i]) : 0)) / seen.length; v /= Math.max(co, 0.06); } out.base.data[p + c] = Math.round(255 * Math.min(0.96, Math.max(0, v))); } out.base.data[p + 3] = Math.round(255 * Math.min(1, co)); }
  }
  // light and shade: smooth where the cloth is smooth, sharp at seams; steps of 1/85 are not seen and pack much better
  for (let i = 0; i < n; i++) { if (on[i] < 0.004) continue; const p = i * 4; const cover = Math.min(1, on[i] / Math.max(0.02, 1 - other[i])); const A = 1 - slope[i]; const g = A > 0.004 ? grey[i] / A : 0; const v = Math.round(255 * Math.min(1, g)); out.s.data[p] = out.s.data[p + 1] = out.s.data[p + 2] = v; out.s.data[p + 3] = Math.min(255, Math.round((A * 255) / 3) * 3) * (cover > 0.98 ? 1 : cover); }
  for (const x of [out.a, out.b]) for (let i = 0; i < n; i++) { x.data[i * 4] = x.data[i * 4 + 1] = x.data[i * 4 + 2] = 255; }
  const canvas = (d) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(d, 0, 0); return c; }; return { w, h, ...Object.fromEntries(Object.entries(out).map(([q, d]) => [q, canvas(d)])) };
}

/** the four layers put together again as the app does it */
export function compose({ w, h, a, b, s, base }, team, back) {
  const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); if (back) { x.fillStyle = back; x.fillRect(0, 0, w, h); } const tint = (c, colour) => { const t = document.createElement('canvas'); t.width = w; t.height = h; const y = t.getContext('2d'); y.drawImage(c, 0, 0, w, h); y.globalCompositeOperation = 'source-in'; y.fillStyle = colour; y.fillRect(0, 0, w, h); return t; }; x.drawImage(tint(a, team.primary), 0, 0); x.drawImage(tint(b, team.secondary), 0, 0); x.drawImage(s, 0, 0); x.drawImage(base, 0, 0); return o;
}
