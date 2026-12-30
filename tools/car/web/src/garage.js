// Garaj: takim renginde boyali duvar, koyu zemin, net ufuk cizgisi, duvarda dev sira numarasi,
// arabanin altinda beyaz izgara cebi. Esyalar seviyeyle iki yanda cogalir; ortasi hep acik kalir.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { studioEnv } from './env.js';
import { Contact, Mirror, FLOOR_GLSL, fitDistance, lensShift, CAR_PTS, clamp } from './kit.js';
import { drawScreens } from './screens.js';
import { shades, WallNumber, fonts } from './paint.js';
import { partPoints } from './anchors.js';
import GLB from 'pitwall:garage';

const BACK = 4.6, YAW = -50 * Math.PI / 180, HORIZON = .664, UP = new THREE.Vector3(0, 1, 0);
const PTS = CAR_PTS.map((p) => p.clone().applyAxisAngle(UP, YAW));
const AA = 'float aas(float d){ float k = fwidth(d) * .75 + 1e-5; return smoothstep(-k, k, d); } float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }';
const VERT = 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w,1.); }';

const picture = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
// katmanlari ust uste koyar (tint: maske o renkle dolar), saydam kenarlari kirpar, ayaklarin yerini bulur
async function figure(layers, flip) {
  const im = await Promise.all(layers.map((l) => picture(l.src))), base = im.find((i) => i); if (!base) return null; const k = Math.min(1, 1200 / base.naturalHeight), W = Math.max(1, Math.round(base.naturalWidth * k)), H = Math.max(1, Math.round(base.naturalHeight * k));
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, cv = mk(W, H), g = cv.getContext('2d', { willReadFrequently: true }), tmp = mk(W, H), q = tmp.getContext('2d');
  im.forEach((i, n) => { if (!i) return; const t = layers[n].tint; if (!t) { g.drawImage(i, 0, 0, W, H); return; } q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H); q.drawImage(i, 0, 0, W, H); q.globalCompositeOperation = 'source-in'; q.fillStyle = t; q.fillRect(0, 0, W, H); g.drawImage(tmp, 0, 0); });
  const D = g.getImageData(0, 0, W, H).data; let x0 = W, x1 = -1, y0 = H, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (D[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = mk(w, h), o = out.getContext('2d'); if (flip) { o.translate(w, 0); o.scale(-1, 1); } o.drawImage(cv, x0, y0, w, h, 0, 0, w, h);
  let a = W, b = -1; for (let y = Math.max(y0, y1 - Math.round(h * .05)); y <= y1; y++) for (let x = x0; x <= x1; x++) if (D[(y * W + x) * 4 + 3] > 90) { if (x < a) a = x; if (x > b) b = x; } if (b < 0) { a = x0; b = x1; } let c = ((a + b) / 2 - x0) / w - .5; if (flip) c = -c; return { cv: out, feet: [c, (b - a) / w / 2] };
}

export class Garage {
  constructor(st) {
    this.st = st; const s = this.scene = new THREE.Scene(), r = st.renderer; this.level = 1; this.inset = { top: 0, bottom: 0 }; this.wallText = ''; this.num = new WallNumber();
    this.cam = new THREE.PerspectiveCamera(30, 1, .1, 90); this.contact = new Contact(r, 11, 9, 640); this.mirror = new Mirror(r, 512); this.pivot = new THREE.Group(); this.pivot.rotation.y = YAW; s.add(this.pivot);
    this.key = new THREE.DirectionalLight('#fffaf2', 2.4); this.key.position.set(-2.6, 6.4, 4.6); const l = this.key; l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 16 }); l.shadow.bias = -.0004; l.shadow.normalBias = .012; l.shadow.radius = 5; l.shadow.intensity = .72; s.add(l, l.target);
    const rim = new THREE.DirectionalLight('#dfe8ff', 1.3); rim.position.set(6, 3.4, -3); s.add(rim);
    this.U = { cW: { value: new THREE.Color() }, cF: { value: new THREE.Color() }, cL: { value: new THREE.Color() }, cN: { value: new THREE.Color() }, tN: { value: this.num.tex }, uN: { value: new THREE.Vector4(0, 0, 1, 1) }, uOn: { value: 0 }, tC: { value: this.contact.tex }, uSz: { value: new THREE.Vector2(11, 9) }, tM: { value: this.mirror.rt.texture }, mM: { value: this.mirror.m }, uYaw: { value: new THREE.Vector2(Math.cos(YAW), -Math.sin(YAW)) }, uSp: { value: new THREE.Vector4() }, uPpl: { value: new THREE.Vector2() }, uFt: { value: new THREE.Vector4(0, .2, 0, .2) } };
    const wall = new THREE.PlaneGeometry(60, 30).translate(0, 15, -BACK);
    this.wall = new THREE.Mesh(wall, new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VERT, fragmentShader: `varying vec3 w; uniform vec3 cW, cL, cN; uniform sampler2D tN; uniform vec4 uN; uniform float uOn; ${AA}
      void main(){ vec2 p = w.xy; float roll = (ns(p * vec2(2.2, .7)) - .5) * .018 + (ns(p * vec2(38., 9.)) - .5) * .014; vec3 c = cW; vec2 u = (p - uN.xy) / uN.zw; if (uOn > .5 && u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) c = mix(c, cN, texture2D(tN, u).r); c *= 1. + roll; c *= 1. - .10 * exp(-p.y * 5.); c = mix(c, cL, aas(.050 - p.y)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }` })); this.wall.renderOrder = -4; s.add(this.wall);
    const fl = new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2).translate(0, 0, 20 - BACK);
    this.floor = new THREE.Mesh(fl, new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VERT, fragmentShader: `varying vec3 w; uniform vec3 cF; uniform sampler2D tC, tM; uniform mat4 mM; uniform vec2 uSz, uYaw, uPpl; uniform vec4 uSp, uFt; ${FLOOR_GLSL} ${AA}
      float box(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return aas(-max(d.x, d.y)); }
      void main(){ vec2 p = w.xz, q = vec2(p.x * uYaw.x + p.y * uYaw.y, -p.x * uYaw.y + p.y * uYaw.x); vec3 c = cF * (1. + (ns(p * vec2(1.3, 3.)) - .5) * .05 + (ns(p * 26.) - .5) * .03);
        // izgara cebi: onde tam cizgi, iki yanda geriye donen kol; arkasi acik
        float bw = .058, fx = 2.98, hy = 1.20; float o = box(q, vec2(fx - bw, 0.), vec2(bw, hy)) + box(q, vec2(fx - 1.05, hy - bw), vec2(1.05, bw)) + box(q, vec2(fx - 1.05, -hy + bw), vec2(1.05, bw)); c = mix(c, vec3(.93), min(o, 1.) * (.94 + .06 * ns(p * 9.)));
        vec2 cu = vec2(p.x / uSz.x + .5, p.y / uSz.y + .5); vec4 k = texture2D(tC, cu) * step(0., cu.x) * step(cu.x, 1.) * step(0., cu.y) * step(cu.y, 1.); float sh = clamp(k.r * 1.15 + k.g * .35, 0., .90);
        for (int i = 0; i < 2; i++) { vec2 d = p - (i == 0 ? uSp.xy : uSp.zw), f = i == 0 ? uFt.xy : uFt.zw; d.x = max(abs(d.x - f.x) - f.y, 0.); d.y += .05; float r = length(d * vec2(1., .85)); sh = max(sh, (.62 * exp(-r * r * 46.) + .26 * exp(-r * r * 7.)) * (i == 0 ? uPpl.x : uPpl.y)); }   // ayaklarin altinda esyalarinki gibi temas golgesi
        vec3 V = normalize(cameraPosition - w); float fr = .07 + .26 * pow(1. - max(V.y, 0.), 4.); vec4 m = mirrorBlur(tM, mM * vec4(w, 1.), .014); c *= 1. - sh * .92; c = mix(c, m.rgb / max(m.a, .001), clamp(m.a, 0., 1.) * fr * (1. - sh * .4)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }` })); this.floor.renderOrder = -3; s.add(this.floor);
    this.ppl = {}; fonts().then(() => { this.num.text = null; this.num.set(this.wallText); this.st.car && this.st.requestDecals(); this._place(); this.st.wake(3); });
  }
  async load() {
    const b = atob(GLB), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder); const g = (await ld.parseAsync(a.buffer, '')).scene;
    const ALB = { White: ['#efece6', .5, 0], Grey: ['#8d9096', .5, .1], DarkM: ['#23252a', .45, .1], Steel: ['#c3c6cb', .32, .7], Rubber2: ['#17181b', .8, 0], BlanketR: ['#dd3a30', .75, 0], BlanketY: ['#f4bb27', .75, 0], BlanketW: ['#efede7', .75, 0], BlanketG: ['#2ea354', .75, 0], BlanketB: ['#2f6fd0', .75, 0], Gold: ['#f2ba44', .26, .8], Wood: ['#a8713f', .6, 0], Red: ['#d8322a', .4, 0], Leaf: ['#4b9a48', .6, 0], Glass: ['#335', .1, 0] };
    this.mats = {}; const mat = (n) => { if (this.mats[n]) return this.mats[n]; let m; if (n === 'Screen') { this.scr = drawScreens(); m = new THREE.MeshBasicMaterial({ map: this.scr.tex, toneMapped: false }); } else if (/^Glow/.test(n)) m = new THREE.MeshBasicMaterial({ color: '#fff6e6' });
      else { const q = ALB[n] || ['#888', .5, .1]; m = new THREE.MeshStandardMaterial({ color: q[0], roughness: q[1], metalness: q[2] }); m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aL; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = aL * aL * 4.;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <aomap_fragment>', 'vec3 Lx = vL * 1.12 + .10; reflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular = vec3(0.); reflectedLight.indirectDiffuse = diffuseColor.rgb * (1. - metalnessFactor * .6) * Lx; reflectedLight.indirectSpecular *= clamp(dot(vL, vec3(.33)), .1, 1.) * .8;'); }; m.customProgramCacheKey = () => 'gar'; } m.name = n; return (this.mats[n] = m); };
    this.props = []; g.traverse((o) => { if (!o.isMesh) return; const ud = o.userData.lo ? o.userData : o.parent.userData; o.material = mat(o.material.name); if (o.geometry.attributes.color) { o.geometry.setAttribute('aL', o.geometry.attributes.color); o.geometry.deleteAttribute('color'); } o.frustumCulled = false; o.userData.lo = ud.lo; o.userData.hi = ud.hi; o.renderOrder = -2; this.props.push(o); });
    this.set = g; this.scene.add(g); this.recolor(); this._level(); this.st.wake(3);
  }
  config(m) {
    if (m.garageLevel) this.level = clamp(m.garageLevel | 0, 1, 5); if (m.wall !== undefined) { this.wallText = m.wall == null ? '' : String(m.wall).replace(/[^0-9]/g, ''); this.num.set(this.wallText); } if (m.insets) this.inset = { top: m.insets.top || 0, bottom: m.insets.bottom || 0 };
    if (this.set) this._level(); this.recolor(); if (this.w) this.resize(this.w, this.h);
  }
  // {type:'people', left:{src|layers:[{src,tint?}], h?, flip?}|null, right:{...}}: duvarla araba arasina cizilir, arabanin arkasinda kalir
  people(m) {
    this.tok ||= {}; for (const k of ['left', 'right']) {
      if (m[k] === undefined) continue; const q = m[k], L = q && (q.layers?.length ? q.layers : q.src ? [{ src: q.src }] : null), t = (this.tok[k] = (this.tok[k] || 0) + 1); if (!L) { this._drop(k); continue; }
      figure(L, !!q.flip).then((f) => { if (this.tok[k] !== t) return; this._drop(k); if (!f) return; const tx = new THREE.CanvasTexture(f.cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.premultiplyAlpha = true;
        const mt = new THREE.MeshBasicMaterial({ map: tx, toneMapped: false, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), me = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), mt); me.renderOrder = -1; me.frustumCulled = false; this.scene.add(me); this.ppl[k] = { mesh: me, h: q.h || .54, a: f.cv.width / f.cv.height, feet: f.feet }; this._place(); this.st.wake(3); });
    }
    this._place(); this.st.wake(3);
  }
  _drop(k) { const o = this.ppl[k]; if (!o) return; this.scene.remove(o.mesh); o.mesh.material.map?.dispose(); o.mesh.material.dispose(); o.mesh.geometry.dispose(); delete this.ppl[k]; }
  _level() { for (const o of this.props || []) o.visible = o.userData.lo <= this.level && this.level <= o.userData.hi; this.dirtyShadow = true; this.st.wake(3); }
  enter() { this.pivot.add(this.st.car.root); this.st.car.root.position.set(0, 0, 0); this.st.car.root.rotation.set(0, 0, 0); this.sway = 0; this.recolor(); this.dirtyShadow = true; if (!this.set && !this.loading) { this.loading = this.load(); } else if (this.set) this._level(); }
  recolor() {
    const c = this.st.car.state.colors, h = shades(c.primary), u = this.U; u.cW.value.copy(h.wall); u.cF.value.copy(h.floor); u.cL.value.copy(h.line); u.cN.value.copy(h.number); this.sh = h;
    if (this.mats) { const M = (n, col, k = 1) => { if (this.mats[n]) this.mats[n].color.copy(col).multiplyScalar(k); }; M('Team', h.floor, .8); M('Team2', new THREE.Color(c.secondary), .94); M('TeamA', new THREE.Color(c.accent), .94); this.scr?.paint(c, this.st.car.state); }
    if (this._ec !== c.primary) { this._ec = c.primary; this.scene.environment?.dispose?.(); const e = h.wall.clone().lerp(new THREE.Color(.5, .5, .5), .45); this.scene.environment = studioEnv(this.st.renderer, { top: '#' + e.clone().multiplyScalar(.42).getHexString(), bot: '#' + h.floor.clone().lerp(new THREE.Color(.2, .2, .2), .4).multiplyScalar(.6).getHexString(), k: 1.05 }); } this.dirtyShadow = true;
  }
  resize(w, h) { this.w = w; this.h = h; this.cam.aspect = w / h; this.cam.fov = clamp(30 * Math.max(1, .86 * h / w) ** .8, 24, 44); this.cam.updateProjectionMatrix(); this.mirror.setSize(w, h); this.key_ = null; this._place(); }
  // kadraj: araba eni doldurur, ufuk sahnenin %66'sinda, on kanat altta kalir. Yukselis acisi buna gore cozulur.
  _solve() {
    const T = this.inset.top, B = this.inset.bottom, F = 1 - T - B, wide = this.w / this.h > 1.15, yn = (s) => 1 - 2 * (T + s * F); const x0 = wide ? -.72 : -.955, x1 = wide ? .72 : .965, yB = yn(.925), yH = yn(HORIZON), v = new THREE.Vector3(), tg = this.tg = new THREE.Vector3(0, .42, 0); let lo = 5 * Math.PI / 180, hi = 24 * Math.PI / 180, r;
    for (let i = 0; i < 18; i++) {
      const el = (lo + hi) / 2, dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el)); const half = (x1 - x0) / 2; const c = this.cam; c.updateProjectionMatrix(); let D = fitDistance(c, tg, dir, PTS, [-half, half, -9, 9]); c.position.copy(tg).addScaledVector(dir, D); c.lookAt(tg); c.updateMatrixWorld(); lensShift(c, 0);
      const ext = () => { let a = 9, b = -9, m = 9; for (const p of PTS) { v.copy(p).project(c); a = Math.min(a, v.x); b = Math.max(b, v.x); m = Math.min(m, v.y); } return [a, b, m]; }; let e = ext(); for (let k = 0; k < 3; k++) { D *= (e[1] - e[0]) / (x1 - x0); c.position.copy(tg).addScaledVector(dir, D); c.updateMatrixWorld(); e = ext(); }
      const sx = (x0 + x1) / 2 - (e[0] + e[1]) / 2, sy = yB - e[2]; v.set(0, 0, -BACK).project(c); r = { el, D, sx, sy, hz: v.y + sy }; if (r.hz > yH) hi = el; else lo = el;
    }
    if (Math.abs(r.hz - yH) > .02) r.sy += (yH - r.hz) * .75; return r;
  }
  _place() {
    if (!this.w) return; const k = [this.w, this.h, this.inset.top, this.inset.bottom].join(); if (this.key_ !== k) { this.sol = this._solve(); this.key_ = k; } const { el, D, sx, sy } = this.sol, a = (this.sway || 0) * Math.PI / 180, c = this.cam;
    c.position.copy(this.tg).addScaledVector(new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)), D); c.lookAt(this.tg); c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -sx; c.projectionMatrix.elements[9] = -sy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
    // numara ve insanlar: ekrandaki yerinden duvara / zemine geri izdusum (sallanma sirasinda sabit kalsin diye yalniz duz bakista)
    if (!a || !this.spots) {
      const T = this.inset.top, F = 1 - T - this.inset.bottom, Y = (s) => 1 - 2 * (T + s * F), hit = (x, y, plane) => { const p = new THREE.Vector3(x, y, .5).unproject(c).sub(c.position).normalize(), t = plane === 'wall' ? (-BACK - c.position.z) / p.z : -c.position.y / p.y; return c.position.clone().addScaledVector(p, t); };
      const top = hit(.02, Y(.255), 'wall'), bot = hit(.02, Y(.650), 'wall'); let H = top.y - Math.max(.07, bot.y), W = H * this.num.aspect; const Wm = (hit(1, 0, 'wall').x - hit(-1, 0, 'wall').x) * (this.w / this.h > 1.15 ? .5 : .74); if (W > Wm) { H *= Wm / W; W = Wm; } this.U.uN.value.set(top.x - W / 2, Math.max(.07, bot.y), W, H); this.U.uOn.value = this.num.text ? 1 : 0;
      let X0 = 1, X1 = -1; for (const p of PTS) { const q = p.clone().project(c); X0 = Math.min(X0, q.x); X1 = Math.max(X1, q.x); } const wd = X1 - X0; this.spots = [hit(X0 + wd * .125, Y(.788), 'floor'), hit(X0 + wd * .835, Y(.770), 'floor')]; this.U.uSp.value.set(this.spots[0].x, this.spots[0].z, this.spots[1].x, this.spots[1].z);
      ['left', 'right'].forEach((n, i) => { const q = this.ppl[n]; this.U.uPpl.value.setComponent(i, q ? 1 : 0); if (!q) return; const s = this.spots[i], a0 = s.clone().project(c), a1 = s.clone().add(UP).project(c), H = q.h * F * 2 / (a1.y - a0.y); q.mesh.position.copy(s); q.mesh.scale.set(H * q.a, H, 1); const w = H * q.a, F2 = this.U.uFt.value; F2.setComponent(i * 2, q.feet[0] * w); F2.setComponent(i * 2 + 1, q.feet[1] * w * .92); });
    }
  }
  drag(dx) { this.held = true; this.sway = clamp((this.sway || 0) - dx * .05, -7, 7); this.st.wake(); }
  release() { this.held = false; this.st.wake(); }
  anchors() {
    this._place(); this.scene.updateMatrixWorld(); const v = new THREE.Vector3(), P = (x, y, z) => { v.set(x, y, z).project(this.cam); return [v.x * .5 + .5, .5 - v.y * .5]; }, r4 = (n) => +n.toFixed(4); const one = (s) => { const f = P(s.x, 0, s.z), t = P(s.x, 1.75, s.z); return { x: r4(f[0]), y: r4(f[1]), h: r4(f[1] - t[1]) }; };
    let a = 1, b = 0, c = 1, d = 0; for (const q of PTS) { const p = P(q.x, q.y, q.z); a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return { left: one(this.spots[0]), right: one(this.spots[1]), car: { x: r4(a), y: r4(c), w: r4(b - a), h: r4(d - c) }, horizon: r4(P(0, 0, -BACK)[1]), parts: partPoints(this.st.car, this.cam) };
  }
  update(dt) { let live = false; if (!this.held && this.sway) { this.sway *= Math.exp(-dt * 4); if (Math.abs(this.sway) < .02) this.sway = 0; live = true; } this._place(); return live; }
  render() {
    const r = this.st.renderer; if (this.dirtyShadow) { const hid = [this.wall, this.floor, ...Object.values(this.ppl).map((q) => q.mesh)]; this.contact.updateMany(this.scene, hid); this.dirtyShadow = false; r.shadowMap.needsUpdate = true; }
    this.mirror.update(this.scene, this.cam, [this.floor, this.wall, ...Object.values(this.ppl).map((q) => q.mesh)], this.st.car); r.render(this.scene, this.cam);
  }
}
