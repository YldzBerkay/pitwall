// Studyo: boyali duvar ve zemin, arada net ufuk. Araba parmakla bire bir doner; parcaya odak; parca takma gosterisi.
import * as THREE from 'three';
import { studioEnv } from './env.js';
import { Contact, Mirror, View, sun, CONTACT_GLSL, MIRROR_GLSL, CAR_PTS, boxPts, ease, clamp, mix } from './kit.js';
import { Orbit } from './orbit.js';
import { shades, fonts } from './paint.js';
import { partPoints } from './anchors.js';
import { XS } from './dims.js';

// odak: bakis acisi + ekrana sigdirilacak kutu (x0,x1, y0,y1, z0,z1)
export const FOCUS = {
  frontWing: { az: 24, el: 11, b: [1.95, 2.66, .02, .42, -.95, .95] }, floor: { az: 68, el: 8, b: [-1.10, 1.20, .02, .50, .35, .80] }, sidepod: { az: 54, el: 14, b: [-1.05, .85, .06, .80, .25, .75] },
  rearWing: { az: 142, el: 11, b: [-2.25, -1.62, .28, 1.0, -.58, .58] }, suspension: { az: 44, el: 10, b: [1.10, 2.05, .05, .80, .0, .97] }, powerUnit: { az: 112, el: 14, b: [-2.0, .05, .42, 1.12, -.25, .28] },
};
// reklam alanlari: ayni kadraj hesabi, alanin kendisine bakar ('z:' onekiyle odak)
Object.assign(FOCUS, {
  'z:sidepod': { az: 66, el: 12, b: [-1.75, 1.35, .02, .98, -.1, .80] }, 'z:nose': { az: 30, el: 40, b: [1.75, 2.66, .10, .55, -.50, .50] }, 'z:rearWing': { az: 26, el: 24, b: [-2.25, -.75, .35, 1.05, -.62, .62] }, 'z:engineCover': { az: 98, el: 11, b: [-1.95, .15, .25, 1.10, -.2, .4] },
  'z:frontWing': { az: 14, el: 30, b: [1.75, 2.66, .02, .45, -.95, .95] }, 'z:halo': { az: 74, el: 14, b: [-.55, .95, .50, 1.0, .0, .45] }, 'z:endplate': { az: 104, el: 8, b: [-2.25, -.75, .15, 1.0, .0, .70] }, 'z:mirrors': { az: 12, el: 12, b: [.30, 1.0, .55, .95, -.72, .72] },
});
const HERO = { az: 38, el: 13 }, CENTER = [0, .42, 0];
const LIFT = { frontWing: [.55, .30, 0], floor: [1.1, 0, 0], sidepod: [0, .40, 0], rearWing: [-.45, .40, 0], suspension: [0, .25, 0], powerUnit: [-.1, .62, 0] };
const APART = { frontWing: [.75, .05, 0], rearWing: [-.7, .35, 0], powerUnit: [-.15, .75, 0], sidepod: [0, .32, 0], floor: [0, 0, 0], suspension: [0, .22, 0] };
export const BACKDROP = 'varying vec2 u; uniform vec3 cW, cF, cL; uniform float uH, uPx; void main(){ float k = fwidth(u.y) * .75; vec3 c = mix(cF, cW, smoothstep(-k, k, u.y - uH)); c = mix(c, cL, smoothstep(-k, k, u.y - uH + uPx) * smoothstep(-k, k, uH - u.y)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }';

export class Studio {
  constructor(st) {
    this.st = st; const s = this.scene = new THREE.Scene(), r = st.renderer; s.environment = studioEnv(r);
    this.key = sun('#fffcf7', 2.3, [3.2, 6.2, 3.6]); s.add(this.key, this.key.target); const rim = new THREE.DirectionalLight('#bcd4ff', 1.1); rim.position.set(-5, 3.2, -4); s.add(rim);
    this.cam = new THREE.PerspectiveCamera(26, 1, .1, 80); this.contact = new Contact(r); this.mirror = new Mirror(r); this.view = new View(); this.view.t.set(...CENTER);
    this.fu = { tM: { value: this.mirror.tex }, mM: { value: this.mirror.m }, tC: { value: this.contact.tex }, uC: { value: this.contact.size }, uRef: { value: 1 } };
    // fon ekran uzayinda: ustte duvar, altta zemin; araba donerken ufuk yukselisle birlikte kayar
    this.bu = { cW: { value: new THREE.Color() }, cF: { value: new THREE.Color() }, cL: { value: new THREE.Color() }, uH: { value: .366 }, uPx: { value: .006 } };
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.bu, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: BACKDROP })); this.back.frustumCulled = false; this.back.renderOrder = -10; s.add(this.back);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(9, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.fu,
      vertexShader: 'uniform mat4 mM; varying vec4 pc; varying vec3 w; void main(){ w = position; pc = mM * vec4(position,1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec4 pc; varying vec3 w; uniform sampler2D tM, tC; uniform vec4 uC; uniform float uRef; ${CONTACT_GLSL}${MIRROR_GLSL}
      void main(){ vec2 k = touch(tC, uC, w.xz); float sh = clamp(k.r * 1.12 + k.g * .35, 0., .90) * .92; vec3 r = vec3(0.); float a = 0.;
        if (uRef > .5) { float fr = (.035 + .13 * pow(1. - clamp(normalize(cameraPosition - w).y, 0., 1.), 4.)) * (1. - sh * .4); vec4 m = mirrored(tM, pc); a = clamp(m.a, 0., 1.) * fr; r = m.rgb * fr; }
        gl_FragColor = vec4(r, 1. - (1. - sh) * (1. - a));\n#include <colorspace_fragment>\n }` })); this.floor.renderOrder = -5; this.floor.matrixAutoUpdate = false; s.add(this.floor);
    this.focus = null; this.anim = null; this.explode = 0; this.er = HERO.el; this.tab = null; this.cf = [8, 0, 0]; this.want = [8, 0, 0]; this.from = null;
    this.orbit = new Orbit(this.view, (az) => this._frame(az), { el: [3, 56] }); this.orbit.az = HERO.az; this.orbit.el = HERO.el; fonts().then(() => { if (st.car) { st.car._dk = null; st.car.paintDecals(); st.wake(3); } });
  }
  enter(focus) {
    const c = this.st.car; this.scene.add(c.root); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); this.contact.scene.add(c.blob); this.mirror.scene.add(c.ghost); this.focus = focus && FOCUS[focus] ? focus : null; const f = FOCUS[this.focus] || HERO, o = this.orbit; o.az = f.az; o.el = f.el; o.zoom = 1; o.px = o.py = o.vaz = o.vel = 0; o.goal = null; o.held = 0; this.from = null; this.er = f.el; this.recolor(); this.dirtyShadow = true;
  }
  leave() { // yarim kalan gosteri bitirilir, parcalar yerine doner
    const c = this.st.car; if (this.anim) { const a = this.anim; c.setPart(a.part, a.phase); this.anim = null; this.st.post({ type: 'fitted', part: a.part, phase: a.phase }); } this.ex = null; this.explode = 0; for (const p in LIFT) c.offset(p, 0, 0, 0); c.R.uSweepI.value = 0; c.R.uSweepX.value = 99; this.key.intensity = 2.3; this.orbit.held = 0;
  }
  recolor() { const h = shades(this.st.car.state.colors.primary), tr = this.st.transparent; this.bu.cW.value.copy(h.wall); this.bu.cF.value.copy(h.floor); this.bu.cL.value.copy(h.line); this.back.visible = !tr; this.fu.uRef.value = tr ? 0 : 1; }
  config(m) { if (m.insets) { this.inset = m.insets; if (this.w) this._fit(); } }
  resize(w, h) { if (this.w === w && this.h === h) return; this.w = w; this.h = h; const a = w / h; this.cam.aspect = a; this.cam.fov = clamp(24 * Math.max(1, .9 / a), 24, 34); this.cam.updateProjectionMatrix(); this.view.lens(this.cam.fov, a); this.mirror.setSize(w, h); this._fit(); }
  // uygulamanin kapladigi paylar; verilmezse ustte 130, altta 74 pt
  _in() { const h = this.h || 372, i = this.inset; return i ? { top: i.top || 0, bottom: i.bottom || 0, left: i.left || 0, right: i.right || 0 } : h > 300 ? { top: Math.min(.36, 130 / h), bottom: Math.min(.22, 74 / h), left: 0, right: 0 } : { top: 0, bottom: 0, left: 0, right: 0 }; }
  _box(k, ky) { const i = this._in(), y0 = 1 - 2 * i.top, y1 = -1 + 2 * i.bottom, x0 = -1 + 2 * i.left, x1 = 1 - 2 * i.right, a = this.w * (x1 - x0) / (this.h * (y0 - y1)), kx = a < 1.9 ? k : clamp(k - (a - 1.9) * .10, .80, k), m = (y0 - y1) * (1 - ky) / 2, n = (x1 - x0) * (1 - kx) / 2; return [x0 + n, x1 - n, y1 + m, y0 - m]; }
  _fit() { // aci basina kadraj: araba her acidan alani doldurur
    const box = this._box(.96, .97), v = this.view, t = v.t.toArray(), T = []; v.t.set(...CENTER); for (let a = 0; a < 360; a += 15) T.push(v.frame(CAR_PTS, box, a, HERO.el));
    this.tab = T.map((q, n) => { const p = T[(n + 23) % 24], w = T[(n + 1) % 24]; return [Math.max(q[0] * .99, (p[0] + 2 * q[0] + w[0]) / 4), (p[1] + 2 * q[1] + w[1]) / 4, (p[2] + 2 * q[2] + w[2]) / 4]; });
    v.t.fromArray(t); this.fw = {}; for (const k in FOCUS) this.fw[k] = null; this._target();
  }
  _target() { const f = FOCUS[this.focus]; if (!f) return; if (!this.fw[this.focus]) { const v = this.view, t = v.t.toArray(), b = f.b; v.t.set((b[0] + b[1]) / 2 * XS, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2); this.fw[this.focus] = { t: v.t.toArray(), f: v.frame(boxPts(b), this._box(.95, 1), f.az, f.el, CAR_PTS) }; v.t.fromArray(t); } }
  _free(az, out) { const u = (((az % 360) + 360) % 360) / 15, n = Math.floor(u) % 24, f = u - Math.floor(u), a = this.tab[n], b = this.tab[(n + 1) % 24]; out[0] = mix(a[0], b[0], f) * (1 + .16 * this.explode); out[1] = mix(a[1], b[1], f); out[2] = mix(a[2], b[2], f); return out; }
  // o anki kadraj: serbest tablo ya da odak; gecis sirasinda ikisinin arasi
  _frame(az) {
    const w = this.focus && this.fw[this.focus], c = this.cf, t = this.view.t; if (w) { c[0] = w.f[0]; c[1] = w.f[1]; c[2] = w.f[2]; t.set(w.t[0], w.t[1], w.t[2]); } else { this._free(az, c); t.set(CENTER[0], CENTER[1], CENTER[2]); }
    const g = this.orbit.goal, F = this.from; if (F && g) { const e = ease.inOut(g.t); for (let i = 0; i < 3; i++) c[i] = mix(F[i], c[i], e); t.set(mix(F[3], t.x, e), mix(F[4], t.y, e), mix(F[5], t.z, e)); } return c;
  }
  setFocus(part) {
    const n = part && FOCUS[part] ? part : null; if (n === this.focus && !this.moved) return; this.moved = false; const v = this.view, o = this.orbit; this.from = [v.D * o.zoom, v.sx - o.px, v.sy - o.py, v.t.x, v.t.y, v.t.z]; this.focus = n; this._target(); const f = FOCUS[n] || HERO; this.e0 = this.er; o.to(f.az, f.el, .8); this.st.wake();
  }
  // --- girdi
  grab(x, y, t) { this.from = null; this.orbit.grab(x, y, t); this.moved = true; this.st.wake(); }
  move(x, y, t) { this.orbit.move(x, y, t); this.st.wake(); }
  release(t) { this.orbit.release(t); this.st.wake(); }
  pinchStart(x, y, d) { this.from = null; this.orbit.pinchStart(x, y, d); this.moved = true; }
  pinch(x, y, d) { this.orbit.pinch(x, y, d); this.st.wake(); }
  pinchEnd() { this.orbit.pinchEnd(); this.st.wake(); }
  wheel(x, y, k) { this.from = null; this.orbit.wheel(x, y, k); this.moved = true; this.st.wake(); }
  home() { this.from = null; const f = FOCUS[this.focus] || HERO; this.e0 = this.er; this.orbit.to(f.az, f.el, .65); this.moved = false; this.st.wake(); }

  fit(part, phase) { if (this.anim) { this.st.car.setPart(this.anim.part, this.anim.phase); this.st.car.offset(this.anim.part, 0, 0, 0); } this.anim = { part, phase, t: 0, swapped: false }; this.st.wake(); }
  explodeTo(k) { this.ex = { from: this.explode, to: k, t: 0 }; this.st.wake(); }
  update(dt) {
    let live = false; const car = this.st.car, R = car.R, o = this.orbit;
    if (this.anim) { // eski parca kalkar, yenisi oturur, isik gecer
      const a = this.anim, L = LIFT[a.part], T1 = .42, T2 = .62, T3 = .75; a.t += dt;
      if (a.t < T1) { const e = ease.in(a.t / T1); car.offset(a.part, L[0] * e, L[1] * e, 0); }
      else {
        if (!a.swapped) { a.swapped = true; car.setPart(a.part, a.phase); } const u = Math.min(1, (a.t - T1) / T2), k = 1 - ease.back(u); car.offset(a.part, L[0] * k, L[1] * k, 0);
        const w = clamp((a.t - T1 - .30) / T3, 0, 1); R.uSweepX.value = mix(3.1, -2.7, ease.inOut(w)); R.uSweepI.value = Math.sin(Math.PI * w); this.key.intensity = 2.3 + .9 * Math.sin(Math.PI * clamp(u * 1.4 - .4, 0, 1));
        if (w >= 1) { car.offset(a.part, 0, 0, 0); R.uSweepI.value = 0; R.uSweepX.value = 99; this.key.intensity = 2.3; this.anim = null; this.st.post({ type: 'fitted', part: a.part, phase: a.phase }); }
      }
      live = true;
    }
    if (this.ex) { const x = this.ex; x.t = Math.min(1, x.t + dt / .8); this.explode = mix(x.from, x.to, ease.inOut(x.t)); for (const p in APART) { const q = APART[p], e = this.explode; car.offset(p, q[0] * e, q[1] * e, q[2] * e); } if (x.t >= 1) this.ex = null; live = true; }
    if (o.update(dt)) live = true; if (!o.goal) this.from = null;
    const ref = (FOCUS[this.focus] || HERO).el; this.er = o.goal && this.e0 !== undefined ? mix(this.e0, ref, ease.inOut(o.goal.t)) : ref; let hz = .634, v = this.view;
    if (this.h > this.w * 1.2) { const a = v.az * Math.PI / 180, q = v.at(v.t.x - Math.cos(a) * 1.6, 0, v.t.z - Math.sin(a) * 1.6); hz = clamp(.5 - q[1] * .5, .2, .9) + (v.el - this.er) * .004; } else hz += v.sy < 5 ? (o.py) * -.5 : 0;
    this.bu.uH.value = clamp(1 - hz + (v.el - this.er) * .011, .03, .98); this.bu.uPx.value = 3 / this.h; v.apply(this.cam); return live;
  }
  render() { const r = this.st.renderer; if (this.dirtyShadow) { this.st.car.follow(); this.contact.update(); r.shadowMap.needsUpdate = true; this.dirtyShadow = false; } if (!this.st.transparent) this.mirror.update(this.cam); r.render(this.scene, this.cam); r.shadowMap.needsUpdate = false; }
  anchors() { return { parts: partPoints(this.st.car, this.view), horizon: +(1 - this.bu.uH.value).toFixed(4) }; }
}
