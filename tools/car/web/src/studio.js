// Studyo: dikissiz, takim renginde zemin; surukleyince ataletli donus; parcaya odak; parca takma animasyonu.
import * as THREE from 'three';
import { studioEnv } from './env.js';
import { Contact, Mirror, FLOOR_GLSL, frame, shift2, CAR_PTS, ease, clamp, mix } from './kit.js';
import { shades, fonts } from './paint.js';
import { partPoints } from './anchors.js';

const D = Math.PI / 180;
// odak: bakis acisi + ekrana sigdirilacak kutu (x0,x1, y0,y1, z0,z1)
export const FOCUS = {
  frontWing: { az: 24, el: 11, b: [1.95, 2.66, .02, .42, -.95, .95] }, floor: { az: 68, el: 8, b: [-1.10, 1.20, .02, .50, .35, .80] }, sidepod: { az: 54, el: 14, b: [-1.05, .85, .06, .80, .25, .75] },
  rearWing: { az: 142, el: 11, b: [-2.25, -1.62, .28, 1.0, -.58, .58] }, suspension: { az: 44, el: 10, b: [1.10, 2.05, .05, .80, .0, .97] }, powerUnit: { az: 112, el: 14, b: [-2.0, .05, .42, 1.12, -.25, .28] },
};
const PTS = (b) => { const o = []; for (const x of [b[0], b[1]]) for (const y of [b[2], b[3]]) for (const z of [b[4], b[5]]) o.push(new THREE.Vector3(x, y, z)); return o; };
const LIFT = { frontWing: [.55, .30, 0], floor: [0, -.0, 0], sidepod: [0, .40, 0], rearWing: [-.45, .40, 0], suspension: [0, .25, 0], powerUnit: [-.1, .62, 0] };

export class Studio {
  constructor(st) {
    this.st = st; const s = this.scene = new THREE.Scene(); const r = st.renderer;
    s.environment = studioEnv(r); s.environmentIntensity = 1;
    this.key = new THREE.DirectionalLight('#fffcf7', 2.3); this.key.position.set(3.2, 6.2, 3.6); this._shadow(this.key); s.add(this.key, this.key.target);
    const rim = new THREE.DirectionalLight('#bcd4ff', 1.1); rim.position.set(-5, 3.2, -4); s.add(rim);
    this.cam = new THREE.PerspectiveCamera(26, 1, .1, 80);
    this.contact = new Contact(r); this.mirror = new Mirror(r);
    this.fu = { tM: { value: this.mirror.rt.texture }, mM: { value: this.mirror.m }, tC: { value: this.contact.tex }, uSz: { value: new THREE.Vector2(this.contact.w, this.contact.d) }, uRef: { value: 1 } };
    // fon ekran uzayinda: ustte duvar, altta zemin, arada net ufuk; araba donerken ufuk yukselisle birlikte kayar
    this.bu = { cW: { value: new THREE.Color() }, cF: { value: new THREE.Color() }, cL: { value: new THREE.Color() }, uH: { value: .366 }, uPx: { value: .006 } };
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.bu, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `varying vec2 u; uniform vec3 cW, cF, cL; uniform float uH, uPx; void main(){ float k = fwidth(u.y) * .75; vec3 c = mix(cF, cW, smoothstep(-k, k, u.y - uH)); c = mix(c, cL, smoothstep(-k, k, u.y - uH + uPx) * smoothstep(-k, k, uH - u.y)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }` })); this.back.frustumCulled = false; this.back.renderOrder = -10; s.add(this.back);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.fu,
      vertexShader: 'uniform mat4 mM; varying vec4 pc; varying vec3 w; void main(){ w = position; pc = mM * vec4(position,1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec4 pc; varying vec3 w; uniform sampler2D tM, tC; uniform vec2 uSz; uniform float uRef; ${FLOOR_GLSL}
      void main(){ vec2 u = vec2(w.x / uSz.x + .5, w.z / uSz.y + .5); vec4 k = texture2D(tC, u) * step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); float sh = clamp(k.r * 1.12 + k.g * .35, 0., .90) * .92; vec3 r = vec3(0.); float a = 0.;
        if (uRef > .5) { float fr = .035 + .13 * pow(1. - clamp(normalize(cameraPosition - w).y, 0., 1.), 4.); vec4 m = mirrorBlur(tM, pc, .014); a = clamp(m.a, 0., 1.) * fr * (1. - sh * .4); r = m.rgb * fr * (1. - sh * .4); }
        gl_FragColor = vec4(r, 1. - (1. - sh) * (1. - a));\n#include <colorspace_fragment>\n }` })); this.floor.renderOrder = -5; s.add(this.floor); fonts().then(() => { this.st.car && this.st.requestDecals(); this.st.wake(3); });
    this.az = 38; this.el = 13; this.vaz = 0; this.vel = 0; this.focus = null; this.zoom = 1; this.tg = new THREE.Vector3(-.0, .42, 0); this.curT = this.tg.clone(); this.anim = null; this.explode = 0;
  }
  _shadow(l) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -3; c.right = 3; c.top = 3; c.bottom = -3; c.near = 1; c.far = 16; l.shadow.bias = -.0004; l.shadow.normalBias = .012; l.shadow.radius = 5; l.shadow.intensity = .82; }
  enter(focus) { this.focus = focus && FOCUS[focus] ? focus : null; const f = FOCUS[this.focus]; this.az = f ? f.az : 38; this.el = f ? f.el : 13; this.vaz = this.vel = 0; this.zoom = 1; this.scene.add(this.st.car.root); this.st.car.root.position.set(0, 0, 0); this.st.car.root.rotation.set(0, 0, 0); this.recolor(); this.dirtyShadow = true; this.goal = null; }
  leave() { // yarim kalan gosteri bitirilir, parcalar yerine doner
    const car = this.st.car; if (this.anim) { const a = this.anim; car.state.parts[a.part] = a.phase; car.showPart(a.part, a.phase); this.anim = null; this.st.post({ type: 'fitted', part: a.part, phase: a.phase }); } this.ex = null; this.explode = 0; for (const p of Object.keys(LIFT)) this._offset(p, 0, 0, 0); this.st.U.uSweepI.value = 0; this.st.U.uSweepX.value = 99; this.key.intensity = 2.3; this.held = false; }
  recolor() { const h = shades(this.st.car.state.colors.primary), tr = this.st.transparent; this.bu.cW.value.copy(h.wall); this.bu.cF.value.copy(h.floor); this.bu.cL.value.copy(h.line); this.back.visible = !tr; this.fu.uRef.value = tr ? 0 : 1; this.scene.background = null; this.dirtyShadow = true; }
  setFocus(part) { const nf = part && FOCUS[part] ? part : null; if (nf === this.focus && Math.abs(this.zoom - 1) < .01 && this.fr && !this.goal && (nf ? Math.abs(this.az - FOCUS[nf].az) < 1 : true)) return; this.focus = nf; const f = FOCUS[this.focus]; const naz = f ? f.az : 38, nel = f ? f.el : 13; const cur = ((this.az % 360) + 360) % 360; let d = naz - cur; if (d > 180) d -= 360; if (d < -180) d += 360;
    this.goal = { t: 0, er0: this.er ?? 13, az0: cur, az1: cur + d, el0: this.el, el1: nel, z0: this.zoom, z1: 1, p0: this.curT.clone(), p1: f ? this._ft(f) : this.tg.clone(), d0: [...this.fr], f }; this._placeWant(); this.st.wake(); }
  resize(w, h) { this.w = w; this.h = h; this.cam.aspect = w / h; this.cam.fov = clamp(24 * Math.max(1, .9 * h / w), 24, 34); this.cam.updateProjectionMatrix(); this.mirror.setSize(w, h); this._place(true); }
  _dir(az = this.az, el = this.el) { return new THREE.Vector3(Math.cos(az * D) * Math.cos(el * D), Math.sin(el * D), Math.sin(az * D) * Math.cos(el * D)); }
  _in() { if (this.inset) return this.inset; const h = this.h || 372; return h > 300 ? { top: Math.min(.36, 130 / h), bottom: Math.min(.22, 74 / h) } : { top: 0, bottom: 0 }; }
  anchors() { this.scene.updateMatrixWorld(); return { parts: partPoints(this.st.car, this.cam), horizon: +(1 - this.bu.uH.value).toFixed(4) }; }
  _ft(f) { const b = f.b; return new THREE.Vector3((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2); }
  _box(k = .96, ky = .97) { const i = this._in(), p = this.cam.aspect < 1.25, x = p ? k : .80, y0 = 1 - 2 * i.top, y1 = -1 + 2 * i.bottom, m = (y0 - y1) * (1 - ky) / 2; return [-x, x, y1 + m, y0 - m]; }
  _table() { // aci basina kadraj: araba her acidan ekrani doldurur ve ortalanir
    const box = this._box(); this.tab = []; for (let a = 0; a < 360; a += 15) { const r = frame(this.cam, this.tg, this._dir(a, 13), CAR_PTS, box); this.tab.push([r.D, r.sx, r.sy]); }
    this.tab = this.tab.map((v, n, t) => { const q = t[(n + 23) % 24], w = t[(n + 1) % 24]; return [Math.max(v[0] * .99, (q[0] + 2 * v[0] + w[0]) / 4), (q[1] + 2 * v[1] + w[1]) / 4, (q[2] + 2 * v[2] + w[2]) / 4]; }); }
  _full(az) { const u = (((az % 360) + 360) % 360) / 15, n = Math.floor(u), f = u - n, a = this.tab[n % 24], b = this.tab[(n + 1) % 24], z = 1 + .16 * this.explode; return [mix(a[0], b[0], f) * z, mix(a[1], b[1], f), mix(a[2], b[2], f)]; }
  _placeWant() { const f = FOCUS[this.focus]; if (!f) return (this.want = this._full(this.goal ? this.goal.az1 : this.az)); const r = frame(this.cam, this._ft(f), this._dir(f.az, f.el), PTS(f.b), this._box(.95, 1), CAR_PTS); return (this.want = [r.D, r.sx, r.sy]); }
  _place(refit) {
    if (refit) { this._table(); this._placeWant(); } const f = FOCUS[this.focus]; if (!this.goal) { this.fr = f ? this.want : this._full(this.az); this.curT.copy(f ? this._ft(f) : this.tg); }
    this.cam.position.copy(this.curT).addScaledVector(this._dir(), this.fr[0] * this.zoom); this.cam.position.y = Math.max(.10, this.cam.position.y); this.cam.lookAt(this.curT); shift2(this.cam, this.fr[1], this.fr[2]);
    const rf = f ? f.el : 13, er = this.goal ? mix(this.goal.er0, rf, ease.inOut(this.goal.t)) : rf; if (!this.goal) this.er = rf; let hz = .634; if (this.h > this.w * 1.2) { const g = new THREE.Vector3().copy(this.curT).addScaledVector(this._dir(this.az, 0), -1.6); g.y = 0; g.project(this.cam); hz = clamp(.5 - g.y * .5, .2, .9) + (this.el - er) * .004; } this.bu.uH.value = clamp(1 - hz + (this.el - er) * .011, .05, .97); this.bu.uPx.value = 3 / (this.h || 372);
  }
  config(m) { if (m.insets) { this.inset = { top: m.insets.top || 0, bottom: m.insets.bottom || 0 }; if (this.tab) this._place(true); } }
  drag(dx, dy) { this.goal = null; this.az += dx * .32; this.el = clamp(this.el + dy * .16, 3, 62); this.vaz = dx * .32; this.vel = dy * .16; this.held = true; this.st.wake(); }
  release() { this.held = false; this.st.wake(); }
  pinch(k) { this.zoom = clamp(this.zoom * k, .45, 1.25); this.st.wake(); }
  fit(part, phase) {
    const car = this.st.car, old = car.state.parts[part]; this.anim = { part, phase, old, t: 0, swapped: false }; this.st.wake();
  }
  explodeTo(k) { this.ex = { from: this.explode, to: k, t: 0 }; this.st.wake(); }
  _offset(part, x, y, z) { const car = this.st.car; for (let n = 1; n <= 5; n++) for (const o of car.part(part, n)) { if (!o.userData.p0) o.userData.p0 = o.position.clone(); if (/^(brake|cover)/.test(o.name)) { const s = /R$/.test(o.name) ? 1 : 1; o.position.copy(o.userData.p0); o.position.z = o.userData.p0.z - (Math.abs(y) + Math.abs(z)) * .7 * s; } else o.position.copy(o.userData.p0).add(new THREE.Vector3(x, y, z)); } }
  update(dt) {
    let live = false; const car = this.st.car, U = this.st.U;
    if (this.goal) { const g = this.goal; g.t = Math.min(1, g.t + dt / .85); const e = ease.inOut(g.t); this.az = mix(g.az0, g.az1, e); this.el = mix(g.el0, g.el1, e); this.zoom = mix(g.z0, g.z1, e); this.curT.lerpVectors(g.p0, g.p1, e); this.fr = g.d0.map((q, i) => mix(q, this.want[i], e)); if (g.t >= 1) this.goal = null; live = true; }
    if (!this.held && (Math.abs(this.vaz) > .01 || Math.abs(this.vel) > .01)) { const f = Math.exp(-dt * 3.4); this.az += this.vaz * dt * 60; this.el = clamp(this.el + this.vel * dt * 60, 3, 62); this.vaz *= f; this.vel *= Math.exp(-dt * 7); live = true; }
    if (this.anim) {
      const a = this.anim; a.t += dt; const L = LIFT[a.part]; const T1 = .42, T2 = .62, T3 = .75;
      if (a.t < T1) { const e = ease.in(a.t / T1); this._offset(a.part, L[0] * e, L[1] * e + (a.part === 'floor' ? .0 : 0), a.part === 'floor' ? 0 : 0); if (a.part === 'floor') this._offset(a.part, 1.1 * e, 0, 0); }
      else { if (!a.swapped) { a.swapped = true; car.state.parts[a.part] = a.phase; car.showPart(a.part, a.phase); this.st.requestDecals(); }
        const u = Math.min(1, (a.t - T1) / T2), e = ease.back(u), k = 1 - e; if (a.part === 'floor') this._offset(a.part, 1.1 * k, 0, 0); else this._offset(a.part, L[0] * k, L[1] * k, 0);
        const w = clamp((a.t - T1 - .30) / T3, 0, 1); U.uSweepX.value = mix(3.1, -2.7, ease.inOut(w)); U.uSweepI.value = Math.sin(Math.PI * w); this.key.intensity = 2.3 + .9 * Math.sin(Math.PI * clamp(u * 1.4 - .4, 0, 1));
        if (w >= 1) { this._offset(a.part, 0, 0, 0); U.uSweepI.value = 0; U.uSweepX.value = 99; this.key.intensity = 2.3; this.anim = null; this.st.post({ type: 'fitted', part: a.part, phase: a.phase }); } }
      this.dirtyShadow = true; live = true;
    }
    if (this.ex) { const x = this.ex; x.t = Math.min(1, x.t + dt / .8); this.explode = mix(x.from, x.to, ease.inOut(x.t)); const e = this.explode; this._offset('frontWing', .75 * e, .05 * e, 0); this._offset('rearWing', -.7 * e, .35 * e, 0); this._offset('powerUnit', -.15 * e, .75 * e, 0); this._offset('sidepod', 0, .32 * e, 0); this._offset('floor', 0, 0, 0); this._offset('suspension', 0, .22 * e, 0); if (x.t >= 1) this.ex = null; this.dirtyShadow = true; live = true; }
    this._place(false); return live;
  }
  render() { const r = this.st.renderer; if (this.dirtyShadow) { this.contact.update(this.scene, this.st.car.root); this.dirtyShadow = false; r.shadowMap.needsUpdate = true; } if (!this.st.transparent) this.mirror.update(this.scene, this.cam, [this.floor, this.back], this.st.car); r.render(this.scene, this.cam); }
}
