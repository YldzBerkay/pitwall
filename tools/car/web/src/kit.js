// Sahne alti araclar: temas golgesi, yansimali zemin, kamera yerlesimi, yumusatma.
import * as THREE from 'three';

export const ease = { out: (t) => 1 - Math.pow(1 - t, 3), inOut: (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: (t) => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, in: (t) => t * t * t };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;

// --- alttan bakan dik kamerayla yumusak temas golgesi
export class Contact {
  constructor(renderer, w = 6.4, d = 3.4, res = 384) {
    this.r = renderer; this.w = w; this.d = d; const o = { type: THREE.HalfFloatType };
    this.a = new THREE.WebGLRenderTarget(res, Math.round(res * d / w), o); this.b = this.a.clone();
    this.cam = new THREE.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, 0, .75); this.cam.rotation.x = Math.PI / 2; this.cam.position.y = -.002; this.cam.updateMatrixWorld();
    this.mat = new THREE.MeshDepthMaterial(); this.mat.side = THREE.DoubleSide; this.mat.blending = THREE.CustomBlending; this.mat.blendEquation = THREE.MaxEquation; this.mat.depthTest = false; this.mat.depthWrite = false;
    this.mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace(/gl_FragColor = vec4\( vec3\( 1\.0 - fragCoordZ \), opacity \);/, 'float k = 1.0 - fragCoordZ; gl_FragColor = vec4(k * k, k > .93 ? 1. : 0., 0., 1.);'); };
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec4 s = vec4(0.); float W = 0.; for(int i=-8;i<=8;i++){ float w = exp(-float(i*i)/28.); s += texture2D(t, u + d*float(i)) * w; W += w; } gl_FragColor = s / W; }' }));
    this.q.frustumCulled = false; this.oc = new THREE.Camera(); this.qs = new THREE.Scene(); this.qs.add(this.q);
  }
  updateMany(scene, hide) { const v = hide.map((o) => o.visible); hide.forEach((o) => o.visible = false); this.update(scene, null); hide.forEach((o, i) => o.visible = v[i]); }
  update(scene, only) {
    const r = this.r, bg = scene.background, om = scene.overrideMaterial, rt = r.getRenderTarget(), ca = r.getClearAlpha(), cc = r.getClearColor(new THREE.Color()), sh = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false; const hid = []; if (only) scene.children.forEach((c) => { if (c !== only && c.visible && !c.isCamera) { c.visible = false; hid.push(c); } });
    const dec = []; (only || scene).traverse((c) => { if (c.isMesh && c.material.transparent && c.visible) { c.visible = false; dec.push(c); } });
    scene.background = null; scene.overrideMaterial = this.mat; r.setClearColor(0, 0); r.setRenderTarget(this.a); r.clear(); r.render(scene, this.cam); scene.overrideMaterial = om;
    const u = this.q.material.uniforms; const pass = (s, d, x, y) => { u.t.value = s.texture; u.d.value.set(x, y); r.setRenderTarget(d); r.render(this.qs, this.oc); };
    const k = 1 / this.a.width, h = 1 / this.a.height; pass(this.a, this.b, k * .9, 0); pass(this.b, this.a, 0, h * .9); pass(this.a, this.b, k * 1.5, 0); pass(this.b, this.a, 0, h * 1.5);
    hid.forEach((c) => c.visible = true); dec.forEach((c) => c.visible = true); scene.background = bg; r.setClearColor(cc, ca); r.setRenderTarget(rt); r.shadowMap.autoUpdate = sh;
  }
  get tex() { return this.a.texture; }
}

// --- duzlem yansimasi (yari cozunurluk, zemin shader'inda bulaniklasir)
export class Mirror {
  constructor(renderer, size = 640) { this.r = renderer; this.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: 2 }); this.cam = new THREE.PerspectiveCamera(); this.m = new THREE.Matrix4(); }
  setSize(w, h) { const k = Math.min(1, 720 / Math.max(w, h)); this.rt.setSize(Math.max(8, Math.round(w * k)), Math.max(8, Math.round(h * k))); }
  update(scene, cam, hide = [], car = null) {
    const r = this.r, v = this.cam; cam.updateMatrixWorld(); const p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), q = new THREE.Vector3(0, 0, -1).applyMatrix4(cam.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    v.position.set(p.x, -p.y, p.z); v.up.set(up.x, -up.y, up.z); v.lookAt(q.x, -q.y, q.z); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrix.elements[8] *= -1; /* aynada x ters */ v.projectionMatrixInverse.copy(v.projectionMatrix).invert(); v.updateMatrixWorld(); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    this.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const rt = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, ca = r.getClearAlpha(), cc = r.getClearColor(new THREE.Color()); r.shadowMap.autoUpdate = false; const was = hide.map((o) => o.visible); hide.forEach((o) => o.visible = false);
    const bg = scene.background, tm = r.toneMapping; scene.background = null; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(); car?.swap(true); r.render(scene, v); car?.swap(false); r.setRenderTarget(rt); r.setClearColor(cc, ca); r.toneMapping = tm; scene.background = bg; hide.forEach((o, i) => o.visible = was[i]); r.shadowMap.autoUpdate = sh;
  }
}

export const FLOOR_GLSL = /* glsl */`
vec4 mirrorBlur(sampler2D t, vec4 pc, float rad){ vec2 u = pc.xy / pc.w; vec4 s = min(texture2D(t, u), vec4(1.6)) * .10; float W = .10; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832;
  for (int i = 0; i < 18; i++) { float a = float(i) * 2.39996 + j, r = sqrt((float(i) + .5) / 18.); vec2 o = vec2(cos(a), sin(a) * 1.7) * r * rad; float w = 1. - r * .6; s += min(texture2D(t, u + o), vec4(1.6)) * w * .09; W += w * .09; } return s / W; }
`;

// --- nesneyi ekrana sigdir: verilen noktalarin ekranda istenen kutuyu doldurdugu uzaklik
// goruntuyu perspektifi bozmadan dikeyde kaydirir (cy: -1..1, + yukari)
export function lensShift(cam, cy) { cam.projectionMatrix.elements[9] = -cy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
export function fitDistance(cam, target, dir, pts, box) {
  const tmp = cam.clone(); lensShift(tmp, 0); const v = new THREE.Vector3(); let lo = 1, hi = 60;
  for (let i = 0; i < 26; i++) {
    const d = (lo + hi) / 2; tmp.position.copy(target).addScaledVector(dir, d); tmp.lookAt(target); tmp.updateMatrixWorld(); let ok = true;
    for (const p of pts) { v.copy(p).project(tmp); if (v.x < box[0] || v.x > box[1] || v.y < box[2] || v.y > box[3] || v.z > 1) { ok = false; break; } }
    if (ok) hi = d; else lo = d;
  }
  return hi;
}
// nokta kumesini bolgeye (x0,x1,y0,y1 NDC) ortala ve doldur. see: gorunen kismi dikeyde tasmamasi gereken noktalar (tum araba)
export function frame(cam, target, dir, pts, box, see) {
  const c = cam.clone(), v = new THREE.Vector3(); lensShift(c, 0); const put = (D) => { c.position.copy(target).addScaledVector(dir, D); c.lookAt(target); c.updateMatrixWorld(); };
  const ext = (P, clip, sx = 0) => { let a = 9, b = -9, e = 9, f = -9; for (const p of P) { v.copy(p).project(c); if (v.z > 1 || (clip && Math.abs(v.x + sx) > 1.04)) continue; a = Math.min(a, v.x); b = Math.max(b, v.x); e = Math.min(e, v.y); f = Math.max(f, v.y); } return [a, b, e, f]; };
  const W = box[1] - box[0], H = box[3] - box[2], cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2; let D = 8, e; put(D); for (let k = 0; k < 12; k++) { e = ext(pts); const q = Math.max((e[1] - e[0]) / W, (e[3] - e[2]) / H); D *= Math.min(1.6, Math.max(.6, q)); put(D); }
  e = ext(pts); let sx = cx - (e[0] + e[1]) / 2, sy = cy - (e[2] + e[3]) / 2; if (see) { for (let k = 0; k < 60; k++) { const g = ext(see, true, sx); sy = cy - (g[2] + g[3]) / 2; if (g[3] - g[2] <= H * 1.10) break; D *= 1.02; put(D); e = ext(pts); sx = cx - (e[0] + e[1]) / 2; }
    // bir yani kesilip oteki yani bos kaliyorsa bosluga dogru kaydir
    const g = ext(see, false); if (g[0] + sx > box[0] && g[1] + sx > 1) sx -= g[0] + sx - box[0]; else if (g[1] + sx < box[1] && g[0] + sx < -1) sx += box[1] - g[1] - sx; } return { D, sx, sy };
}
export function shift2(cam, sx, sy) { const m = cam.projectionMatrix.elements; m[8] = -sx; m[9] = -sy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
export const CAR_PTS = (() => { const P = []; for (const s of [-1, 1]) for (const [x, y, z] of [[2.62, .1, .2], [2.45, .1, .93], [1.96, .38, .95], [1.57, .77, .95], [1.57, 0, .95], [-1.57, 0, .95], [-1.57, .77, .95], [-1.96, .38, .95], [-2.24, .98, .56], [-2.24, .3, .5], [-.15, 1.1, .1], [.5, .98, .22], [.59, .86, .73], [1.96, .02, .95], [-1.57, .02, .95]]) P.push(new THREE.Vector3(x, y, z * s)); return P; })();
