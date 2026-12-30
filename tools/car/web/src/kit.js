// Sahne alti araclar: tam ekran gecis, temas golgesi, yansima, golge, kadraj, yumusatma.
// Hicbiri kare basina bellek ayirmaz; hepsi yalniz gerektiginde cizilir.
import * as THREE from 'three';
import { XS } from './dims.js';

export const ease = { out: (t) => 1 - Math.pow(1 - t, 3), inOut: (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: (t) => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, in: (t) => t * t * t };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const NOCAM = new THREE.Camera(), clear = new THREE.Color();
class Quad { // tam ekran shader gecisi
  constructor(uniforms, frag) { this.u = uniforms; this.s = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: frag })); q.frustumCulled = false; this.s.add(q); }
  draw(r, rt) { r.setRenderTarget(rt); r.render(this.s, NOCAM); }
}
// Hedefe cizmeden once durum sakla, sonra geri ver
function into(r, fn) { const rt = r.getRenderTarget(), a = r.getClearAlpha(), tm = r.toneMapping; r.getClearColor(clear); r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 0); fn(); r.setRenderTarget(rt); r.setClearColor(clear, a); r.toneMapping = tm; }

// --- alttan bakan dik kamerayla yumusak temas golgesi. Kendi sahnesi vardir; icine yalniz golge birakanlar girer.
export class Contact {
  constructor(renderer, w = 6.4, d = 3.4, res = 384, cx = 0, cz = 0) {
    this.r = renderer; this.size = new THREE.Vector4(1 / w, 1 / d, cx, cz); const o = { depthBuffer: false }, H = Math.round(res * d / w); this.a = new THREE.WebGLRenderTarget(res, H, o); this.b = new THREE.WebGLRenderTarget(res, H, o); this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, -.05, .8); this.cam.rotation.x = Math.PI / 2; this.cam.position.set(cx, 0, cz); this.cam.updateMatrixWorld(); this.step = new THREE.Vector2(1 / res, 1 / H);
    this.blur = new Quad({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec4 s = texture2D(t, u) * .1964; s += (texture2D(t, u + d * 1.41) + texture2D(t, u - d * 1.41)) * .2969; s += (texture2D(t, u + d * 3.29) + texture2D(t, u - d * 3.29)) * .0945; s += (texture2D(t, u + d * 5.18) + texture2D(t, u - d * 5.18)) * .0104; gl_FragColor = s; }');
  }
  get tex() { return this.a.texture; }
  update(k = 1) {
    const r = this.r, q = this.blur, pass = (s, t, x, y) => { q.u.t.value = s.texture; q.u.d.value.set(x, y); q.draw(r, t); };
    into(r, () => { r.setRenderTarget(this.a); r.clear(); r.render(this.scene, this.cam); for (const m of [1.2, 2.2, 3.4]) { pass(this.a, this.b, this.step.x * m * k, 0); pass(this.b, this.a, 0, this.step.y * m * k); } });
  }
}
// zemin shader'inda: temas haritasindan oku. s = (1/en, 1/boy, merkez x, merkez z)
export const CONTACT_GLSL = 'vec2 touch(sampler2D t, vec4 s, vec2 p){ vec2 u = (p - s.zw) * s.xy + .5; vec2 k = step(vec2(0.), u) * step(u, vec2(1.)); return texture2D(t, u).rg * k.x * k.y; }';

// --- duzlem yansimasi: sade modeller kucuk hedefe, sonra tek bulanik gecis. Zemin tek doku okur.
export class Mirror {
  constructor(renderer, max = 512) {
    this.r = renderer; this.max = max; this.a = new THREE.WebGLRenderTarget(8, 8, {}); this.b = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false }); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this.m = new THREE.Matrix4(); this.flip = new THREE.Matrix4().makeScale(1, -1, 1); this.x = new THREE.Matrix4().makeScale(-1, 1, 1);
    this.soft = new Quad({ t: { value: this.a.texture }, d: { value: new THREE.Vector2() } }, `varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec4 s = vec4(0.); float W = 0.; for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 12.); vec4 c = texture2D(t, u + vec2(cos(a), sin(a)) * r * d); float w = 1. - r * .55; s += vec4(c.rgb * c.rgb * c.a, c.a) * w; W += w; } s /= W; gl_FragColor = vec4(sqrt(s.rgb), s.a); }`);
  }
  get tex() { return this.b.texture; }
  setSize(w, h) { const k = Math.min(1, this.max / Math.max(w, h)), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)); if (this.a.width === W && this.a.height === H) return; this.a.setSize(W, H); this.b.setSize(Math.max(8, W >> 1), Math.max(8, H >> 1)); this.soft.u.d.value.set(.012, .012 * W / H * (this.tall || 1.5)); }
  // sahnenin kamerasini zemine gore cevirir; x'i ters cevirmek yuz yonunu korur
  update(cam) {
    const v = this.cam, r = this.r; v.matrixWorld.multiplyMatrices(this.flip, cam.matrixWorld).multiply(this.x); v.matrixWorldInverse.copy(v.matrixWorld).invert(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrix.elements[8] *= -1; v.projectionMatrixInverse.copy(v.projectionMatrix).invert(); v.matrixWorldAutoUpdate = false;
    this.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    into(r, () => { r.setRenderTarget(this.a); r.clear(); r.render(this.scene, v); this.soft.draw(r, this.b); });
  }
}
export const MIRROR_GLSL = 'vec4 mirrored(sampler2D t, vec4 pc){ vec2 u = pc.xy / pc.w, k = 1.6 / vec2(textureSize(t, 0)); vec4 m = (texture2D(t, u + k) + texture2D(t, u - k) + texture2D(t, u + vec2(k.x, -k.y)) + texture2D(t, u + vec2(-k.x, k.y))) * .25; return vec4(m.rgb * m.rgb, m.a); }';   // renk on carpilmis

// --- golge veren gunes. Harita yalniz araba degisince yenilenir (renderer.shadowMap.needsUpdate).
export function sun(color, power, pos, half = 3.2, res = 1024) {
  const l = new THREE.DirectionalLight(color, power); l.position.set(...pos); l.castShadow = true; l.shadow.mapSize.set(res, res); Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 18 }); l.shadow.bias = -.0006; l.shadow.normalBias = .016; l.shadow.radius = 3; return l;
}

// --- kadraj. Kameranin yalniz sayilari: hedef, uzaklik, kaydirma. Matris kurmadan izdusum hesaplar.
export class View {
  constructor() { this.t = new THREE.Vector3(); this.az = 0; this.el = 0; this.D = 8; this.sx = 0; this.sy = 0; this.fx = 1; this.fy = 1; this.out = [0, 0, 0]; }
  lens(fov, aspect) { this.fy = 1 / Math.tan(fov * Math.PI / 360); this.fx = this.fy / aspect; }
  // dunya noktasi -> NDC (acilar derece)
  at(x, y, z, az = this.az, el = this.el, D = this.D, sx = this.sx, sy = this.sy) {
    const a = az * Math.PI / 180, e = el * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e), vx = x - this.t.x, vy = y - this.t.y, vz = z - this.t.z, o = this.out, h = vx * ca + vz * sa, w = D - (h * ce + vy * se);
    o[2] = w; const k = 1 / Math.max(.05, w); o[0] = (vx * sa - vz * ca) * this.fx * k + sx; o[1] = (vy * ce - h * se) * this.fy * k + sy; return o;
  }
  // NDC noktasindan gecen isin: baslangic ve yon (hepsi dizi)
  ray(nx, ny, O, d) {
    const a = this.az * Math.PI / 180, e = this.el * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e), X = (nx - this.sx) / this.fx, Y = (ny - this.sy) / this.fy;
    O[0] = this.t.x + ca * ce * this.D; O[1] = this.t.y + se * this.D; O[2] = this.t.z + sa * ce * this.D; d[0] = -ca * ce + sa * X - ca * se * Y; d[1] = -se + ce * Y; d[2] = -sa * ce - ca * X - sa * se * Y; const l = Math.hypot(d[0], d[1], d[2]); d[0] /= l; d[1] /= l; d[2] /= l;
  }
  apply(cam) {
    const a = this.az * Math.PI / 180, e = this.el * Math.PI / 180; cam.position.set(this.t.x + Math.cos(a) * Math.cos(e) * this.D, this.t.y + Math.sin(e) * this.D, this.t.z + Math.sin(a) * Math.cos(e) * this.D); cam.lookAt(this.t);
    const m = cam.projectionMatrix.elements; m[8] = -this.sx; m[9] = -this.sy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
  }
  // noktalari kutuya (x0,x1,y0,y1) ortalayip doldurur. see: gorunen kismi dikeyde tasmamasi gerekenler. -> [D, sx, sy]
  frame(pts, box, az, el, see) {
    const W = box[1] - box[0], H = box[3] - box[2], cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2; let D = 8, a, b, c, d;
    const ext = (P, clip, sx) => { a = c = 9; b = d = -9; for (const p of P) { const o = this.at(p[0], p[1], p[2], az, el, D, 0, 0); if (o[2] < .1 || (clip && Math.abs(o[0] + sx) > 1.04)) continue; if (o[0] < a) a = o[0]; if (o[0] > b) b = o[0]; if (o[1] < c) c = o[1]; if (o[1] > d) d = o[1]; } };
    for (let k = 0; k < 14; k++) { ext(pts); const q = Math.max((b - a) / W, (d - c) / H); D *= clamp(q, .6, 1.6); if (Math.abs(q - 1) < .001) break; }
    ext(pts); let sx = cx - (a + b) / 2, sy = cy - (c + d) / 2;
    if (see) {
      for (let k = 0; k < 60; k++) { ext(see, true, sx); sy = cy - (c + d) / 2; if (d - c <= H * 1.10) break; D *= 1.02; ext(pts); sx = cx - (a + b) / 2; }
      ext(see); if (a + sx > box[0] && b + sx > 1) sx -= a + sx - box[0]; else if (b + sx < box[1] && a + sx < -1) sx += box[1] - b - sx;      // bir yan kesilip oteki bos kalmasin
    }
    return [D, sx, sy];
  }
}
export const CAR_PTS = (() => { const P = []; for (const s of [-1, 1]) for (const [x, y, z] of [[2.62, .1, .2], [2.45, .1, .93], [1.93, .36, .95], [1.57, .72, .95], [1.57, 0, .95], [-1.57, 0, .95], [-1.57, .72, .95], [-1.93, .36, .95], [-2.24, .98, .56], [-2.24, .3, .5], [-.15, 1.06, .1], [.5, .95, .22], [.59, .86, .73], [1.96, .02, .95], [-1.57, .02, .95]]) P.push([x * XS, y, z * s]); return P; })();
export const boxPts = (b) => { const o = []; for (const x of [b[0] * XS, b[1] * XS]) for (const y of [b[2], b[3]]) for (const z of [b[4], b[5]]) o.push([x, y, z]); return o; };
export const turnY = (pts, a) => { const c = Math.cos(a), s = Math.sin(a); return pts.map((p) => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]); };
