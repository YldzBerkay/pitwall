// Cevre kurucusu: kutu, silindir, top... hepsi tek geometride toplanir ve tek cizimle basilir.
// tur (kind): 0 duz renk, 1 birincil, 2 ikincil, 3 vurgu, 4 isik kaynagi
import * as THREE from 'three';
const UP = new THREE.Vector3(0, 1, 0);
export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.col = new THREE.Color(); this.cache = {}; }
  get verts() { return this.p.length / 3; }
  add(geo, m, color, kind = 0, shade = null) {
    const P = geo.attributes.position, N = geo.attributes.normal, base = this.verts, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), c = this.col.set(color); for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(m); const s = shade ? shade(v) : 1; this.p.push(v.x, v.y, v.z); this.c.push(c.r * s, c.g * s, c.b * s, kind); v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); }
    const I = geo.index; if (I) for (let k = 0; k < I.count; k++) this.i.push(base + I.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(base + k); return this;
  }
  _g(k, f) { return (this.cache[k] ||= f()); }
  _m(x, y, z, sx, sy, sz, ry = 0) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(sx, sy, sz)); }
  box(x, y, z, sx, sy, sz, color, o = {}) { return this.add(this._g('b', () => new THREE.BoxGeometry(1, 1, 1)), this._m(x, y, z, sx, sy, sz, o.r), color, o.kind, o.shade); }
  ball(x, y, z, sx, sy, sz, color, o = {}) { return this.add(this._g('s', () => { const g = new THREE.IcosahedronGeometry(1, 1); g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) N.setXYZ(i, P.getX(i), P.getY(i), P.getZ(i)); return g; }), this._m(x, y, z, sx, sy, sz), color, o.kind, o.shade); }
  cyl(x, y, z, r, h, color, o = {}) { return this.add(this._g('c' + (o.n || 8), () => new THREE.CylinderGeometry(1, 1, 1, o.n || 8)), this._m(x, y, z, r, h, r), color, o.kind, o.shade); }
  // cevreyi x boyunca yineler (akan pist icin)
  repeat(dx) { const n = this.verts, m = this.i.length; for (let k = 0; k < n; k++) { this.p.push(this.p[k * 3] + dx, this.p[k * 3 + 1], this.p[k * 3 + 2]); this.n.push(this.n[k * 3], this.n[k * 3 + 1], this.n[k * 3 + 2]); this.c.push(this.c[k * 4], this.c[k * 4 + 1], this.c[k * 4 + 2], this.c[k * 4 + 3]); } for (let k = 0; k < m; k++) this.i.push(this.i[k] + n); return this; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n, (x) => Math.round(x * 127)), 3, true)); g.setAttribute('tint', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); return g; }
}
// dikdortgenler (doku dilimi verilebilir): [merkez, sag, yukari, u0, u1, v0, v1]
export function quads(list) { const P = [], T = [], I = []; list.forEach(([c, r, u, u0, u1, v0, v1], k) => { for (const [a, b, s, t] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { P.push(c[0] + r[0] * a + u[0] * b, c[1] + r[1] * a + u[1] * b, c[2] + r[2] * a + u[2] * b); T.push(s, t); } I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g; }

// Tek gunes + gok/yer dolgusu + sis. U: {sunD, sunC, sky, gnd, fog, far, cP, cS, cA, glow}
export const worldUniforms = () => ({ sunD: { value: new THREE.Vector3(.45, .7, .5).normalize() }, sunC: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, uFar: { value: 150 }, cP: { value: new THREE.Color() }, cS: { value: new THREE.Color() }, cA: { value: new THREE.Color() }, glow: { value: 1 } });
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const FOG = 'float D = length(cameraPosition - w); c = mix(c, fog, smoothstep(uFar * .28, uFar, D));';
export function worldMaterial(U, mirror = false) {
  return new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'attribute vec4 tint; varying vec4 c0; varying vec3 n, w; void main(){ c0 = tint; n = mat3(modelMatrix) * normal; w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `varying vec4 c0; varying vec3 n, w; uniform vec3 sunD, sunC, sky, gnd, fog, cP, cS, cA; uniform float uFar, glow; void main(){ float k = c0.a; vec3 a = k < .5 ? c0.rgb : k < 1.5 ? cP * c0.rgb : k < 2.5 ? cS * c0.rgb : k < 3.5 ? cA * c0.rgb : c0.rgb; vec3 N = normalize(n); vec3 c = k > 3.5 ? a * glow : a * (sunC * max(dot(N, sunD), 0.) + mix(gnd, sky, N.y * .5 + .5)); ${FOG} ${mirror ? 'gl_FragColor = vec4(sqrt(clamp(c, 0., 1.)), 1.);' : `gl_FragColor = vec4(c, 1.);${END}`} }` });
}
export function pictureMaterial(U, map, { cut = false, light = true, mirror = false } = {}) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, map: { value: map } }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `varying vec2 u; varying vec3 w; uniform sampler2D map; uniform vec3 sunC, sky, gnd, fog; uniform float uFar; void main(){ vec4 t = texture2D(map, u); ${cut ? 'if (t.a < .5) discard;' : ''} vec3 c = t.rgb * ${light ? '(sunC * .5 + mix(gnd, sky, .6))' : '1.'}; ${FOG} ${mirror ? 'gl_FragColor = vec4(sqrt(clamp(c, 0., 1.)), 1.);' : `gl_FragColor = vec4(c, 1.);${END}`} }` });
}
export function canvasTexture(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; paint(g, w, h); t.redraw = () => { paint(g, w, h); t.needsUpdate = true; }; return t; }
export const rand = (seed) => { let x = seed; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
// tribun seyircisi: yan yana omuz ve bas (saydam zemin), 4 sira
export function crowdTexture() {
  return canvasTexture(1024, 256, (g, W, H) => { const R = rand(41), shirt = ['#F2B22E', '#f3f1ea', '#0B5FD9', '#E4431B', '#22252a', '#0E6B45', '#e9e3d8', '#3b4a63', '#c7443a', '#8C2F7B'], skin = ['#f0c9a4', '#d9a273', '#a86e45', '#6f4529'], hair = ['#2a1d16', '#5b3a22', '#c79a5a', '#1b1b1f', '#7d4a2a'], h = H / 4; g.clearRect(0, 0, W, H);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 40; k++) { if (R() < .12) continue; const x = (k + .5) * W / 40 + (R() - .5) * 5, y = (r + 1) * h - 1, s = .84 + R() * .18; g.fillStyle = shirt[Math.floor(R() * 10)]; g.beginPath(); g.roundRect ? g.roundRect(x - 10 * s, y - 34 * s, 20 * s, 40, 8) : g.rect(x - 10, y - 34, 20, 40); g.fill(); g.fillStyle = hair[Math.floor(R() * 5)]; g.beginPath(); g.arc(x, y - 43 * s, 8.4 * s, 0, 7); g.fill(); g.fillStyle = skin[Math.floor(R() * 4)]; g.beginPath(); g.arc(x, y - 40.5 * s, 7 * s, 0, 7); g.fill(); } });
}
