// Garaj: takim renginde boyali duvar, koyu zemin, net ufuk cizgisi, duvarda dev sira numarasi,
// arabanin altinda beyaz izgara cebi. Esyalar seviyeyle iki yanda cogalir; ortasi hep acik kalir.
import * as THREE from 'three';
import { studioEnv } from './env.js';
import { Contact, Mirror, View, sun, CONTACT_GLSL, MIRROR_GLSL, CAR_PTS, turnY, clamp } from './kit.js';
import { Orbit } from './orbit.js';
import { drawScreens } from './screens.js';
import { shades, WallNumber, fonts } from './paint.js';
import { partPoints } from './anchors.js';
import { unpack, attributes, Slice } from './buffers.js';
import { propsMaterials, contactMaterial } from './materials.js';
import { figure } from './figure.js';
import { Cast } from './folk.js';
import { Build } from './world.js';
import { AXLE } from './dims.js';
import PROPS from 'pitwall:garage';

const BACK = 4.6, YAW = -50 * Math.PI / 180, HORIZON = .664, FRONT = 90;      // kamera +z'den bakar: azimut 90
const PTS = turnY(CAR_PTS, YAW), LIFT = .052, STEER = -9 * Math.PI / 180;
// arabaya gore yerler (x on, z sol) -> dunya; bak: arabaya gore baktigi nokta
const at = (x, z, lx, lz, more = {}) => { const c = Math.cos(YAW), s = Math.sin(YAW), W = (x, z) => [x * c + z * s, -x * s + z * c], [X, Z] = W(x, z), [A, B] = W(lx, lz); return { x: X, z: Z, yaw: Math.atan2(A - X, B - Z), ...more }; };
const PLACE = { left: at(-3.15, -.35, 1.4, 2.6), right: at(.35, -1.52, 1.5, 1.8), kneel: at(AXLE + .02, -1.60, AXLE + .02, 0) };
const CREW = ['s13', 's06', 's02'];
// is nerede yapilir: onde diz coker, govdenin arkasindan arabaya egilir
const WORK = { frontWing: ['kneel_work', at(1.98, -1.52, 2.35, -.2)], suspension: ['kneel_work', at(AXLE + .02, -1.60, AXLE + .02, 0)], floor: ['stand_work', at(-.62, -1.20, -.62, 0)], sidepod: ['stand_work', at(-.36, -1.20, -.36, 0)], powerUnit: ['stand_work', at(-1.15, -1.02, -1.15, 0)], rearWing: ['stand_work', at(-2.10, -1.12, -2.10, 0)] };
const SEAT = { x: 2.42, z: .02, yaw: -.42 };
const AA = 'float aas(float d){ float k = fwidth(d) * .75 + 1e-5; return smoothstep(-k, k, d); } float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }';
const VERT = 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w,1.); }';
const ALB = { White: ['#efece6', .5, 0], Grey: ['#8d9096', .5, .1], DarkM: ['#23252a', .45, .1], Steel: ['#c3c6cb', .32, .7], Rubber2: ['#17181b', .8, 0], BlanketR: ['#dd3a30', .75, 0], BlanketY: ['#f4bb27', .75, 0], BlanketW: ['#efede7', .75, 0], BlanketG: ['#2ea354', .75, 0], BlanketB: ['#2f6fd0', .75, 0], Gold: ['#f2ba44', .26, .8], Wood: ['#a8713f', .6, 0], Red: ['#d8322a', .4, 0], Leaf: ['#4b9a48', .6, 0], Glass: ['#333355', .1, 0], Glow: ['#fff6e6', .5, 0, 1] };

export class Garage {
  constructor(st) {
    this.st = st; const s = this.scene = new THREE.Scene(), r = st.renderer; this.level = 1; this.inset = {}; this.wallText = ''; this.num = new WallNumber(); this.cam = new THREE.PerspectiveCamera(30, 1, .1, 90); this.view = new View(); this.view.t.set(0, .42, 0);
    this.contact = new Contact(r, 6.6, 6.6, 384); this.shade = new Contact(r, 12, 5, 512, 0, -2.6); this.mirror = new Mirror(r); this.pivot = new THREE.Group(); this.pivot.rotation.y = YAW; s.add(this.pivot);
    this.key = sun('#fffaf2', 2.4, [-2.6, 6.4, 4.6]); this.key.shadow.intensity = .72; s.add(this.key, this.key.target); const rim = new THREE.DirectionalLight('#dfe8ff', 1.3); rim.position.set(6, 3.4, -3); s.add(rim);
    this.U = { cW: { value: new THREE.Color() }, cF: { value: new THREE.Color() }, cL: { value: new THREE.Color() }, cN: { value: new THREE.Color() }, tN: { value: this.num.tex }, uN: { value: new THREE.Vector4(0, 0, 1, 1) }, uOn: { value: 0 }, tC: { value: this.contact.tex }, uC: { value: this.contact.size }, tP: { value: this.shade.tex }, uP2: { value: this.shade.size }, tM: { value: this.mirror.tex }, mM: { value: this.mirror.m }, uYaw: { value: new THREE.Vector2(Math.cos(YAW), -Math.sin(YAW)) }, uSp: { value: new THREE.Vector4() }, uPpl: { value: new THREE.Vector2() }, uFt: { value: new THREE.Vector4(0, .2, 0, .2) } };
    const plane = (g, f, o) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VERT, fragmentShader: f })); m.renderOrder = o; m.matrixAutoUpdate = false; m.frustumCulled = false; s.add(m); return m; };
    this.wall = plane(new THREE.PlaneGeometry(60, 30).translate(0, 15, -BACK), `varying vec3 w; uniform vec3 cW, cL, cN; uniform sampler2D tN; uniform vec4 uN; uniform float uOn; ${AA}
      void main(){ vec2 p = w.xy; float roll = (ns(p * vec2(2.2, .7)) - .5) * .018 + (ns(p * vec2(38., 9.)) - .5) * .014; vec3 c = cW; vec2 u = (p - uN.xy) / uN.zw; if (uOn > .5 && u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) c = mix(c, cN, texture2D(tN, u).r); c *= 1. + roll; c *= 1. - .10 * exp(-p.y * 5.); c = mix(c, cL, aas(.050 - p.y)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }`, -4);
    this.floor = plane(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2).translate(0, 0, 20 - BACK), `varying vec3 w; uniform vec3 cF; uniform sampler2D tC, tP, tM; uniform mat4 mM; uniform vec2 uYaw, uPpl; uniform vec4 uC, uP2, uSp, uFt; ${CONTACT_GLSL}${MIRROR_GLSL}${AA}
      float box(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return aas(-max(d.x, d.y)); }
      void main(){ vec2 p = w.xz, q = vec2(p.x * uYaw.x + p.y * uYaw.y, -p.x * uYaw.y + p.y * uYaw.x); vec3 c = cF * (1. + (ns(p * vec2(1.3, 3.)) - .5) * .05 + (ns(p * 26.) - .5) * .03);
        // izgara cebi: onde tam cizgi, iki yanda geriye donen kol; arkasi acik
        float bw = .058, fx = 2.98, hy = 1.20; float o = box(q, vec2(fx - bw, 0.), vec2(bw, hy)) + box(q, vec2(fx - 1.05, hy - bw), vec2(1.05, bw)) + box(q, vec2(fx - 1.05, -hy + bw), vec2(1.05, bw)); c = mix(c, vec3(.93), min(o, 1.) * (.94 + .06 * ns(p * 9.)));
        vec2 k = max(touch(tC, uC, p), touch(tP, uP2, p)); float sh = clamp(k.r * 1.15 + k.g * .35, 0., .90);
        for (int i = 0; i < 2; i++) { vec2 d = p - (i == 0 ? uSp.xy : uSp.zw), f = i == 0 ? uFt.xy : uFt.zw; d.x = max(abs(d.x - f.x) - f.y, 0.); d.y += .05; float r = length(d * vec2(1., .85)); sh = max(sh, (.62 * exp(-r * r * 46.) + .26 * exp(-r * r * 7.)) * (i == 0 ? uPpl.x : uPpl.y)); }   // resim insanlarin ayak golgesi
        vec3 V = normalize(cameraPosition - w); float fr = (.07 + .26 * pow(1. - max(V.y, 0.), 4.)) * (1. - sh * .4); vec4 m = mirrored(tM, mM * vec4(w, 1.)); c *= 1. - sh * .92; c = c * (1. - clamp(m.a, 0., 1.) * fr) + m.rgb * fr; gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }`, -3);
    this.orbit = new Orbit(this.view, () => this.fr, { el: [4, 24], az: [FRONT - 12, FRONT + 12], home: () => [FRONT, this.fr[3]] }); this.orbit.yaw = YAW; this.fr = [10, 0, 0, 12]; this.orbit.az = FRONT; this.orbit.el = 12;
    this.ppl = {}; this.cast = new Cast(st, s, new THREE.Vector3(0, .55, 0)); this.cast.onset = () => { this.st.lastA = null; }; this._stands(); fonts().then(() => { this.num.text = null; this.num.set(this.wallText); if (st.car) { st.car._dk = null; st.car.paintDecals(); } this._lay(); st.wake(3); }); this.loading = this._load();
  }
  async _load() {
    const { head, vb, ib } = await unpack(PROPS), A = attributes(vb(0, head.n, 8), vb(1, head.n, 4), vb(2, head.n, 4)), idx = ib(3, head.ni); this.names = head.mats; this.head = head; const sum = (k) => head.groups.reduce((s, g) => s + (g[k]?.[1] || 0), 0);
    this.gFull = new Slice(A, idx, sum('full')); this.gLod = new Slice(A, idx, sum('lod')); const M = this.pm = propsMaterials(head.scale, head.mats.map((n) => { const q = ALB[n] || ['#888888', .5, .1]; return { c: q[0], r: q[1], m: q[2], e: q[3] || 0 }; }));
    const mk = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; return o; }; this.props = mk(this.gFull, M.main); this.props.renderOrder = -2; this.scene.add(this.props); this.mirror.scene.add(mk(this.gLod, M.mirror)); const cm = contactMaterial(); cm.uniforms.uQ = { value: head.scale }; this.shade.scene.add(mk(this.gLod, cm));
    this.scr = drawScreens(); this.gScr = new THREE.BufferGeometry(); this.screens = new THREE.Mesh(this.gScr, new THREE.MeshBasicMaterial({ map: this.scr.tex, toneMapped: false })); this.screens.renderOrder = -2; this.screens.frustumCulled = false; this.screens.matrixAutoUpdate = false; this.scene.add(this.screens); this.recolor(); this._level(); this.st.wake(3);
  }
  _level() { // seviyenin esyalari tek listede
    if (!this.head) return; const on = (g) => g.lo <= this.level && this.level <= g.hi, G = this.head.groups.filter(on); this.gFull.set(G.map((g) => g.full)); this.gLod.set(G.map((g) => g.lod)); const S = this.head.screens.filter(on), P = [], T = []; for (const q of S) { P.push(q.v[0], q.v[1], q.v[2]); T.push(q.v[3], q.v[4]); }
    this.gScr.dispose(); this.gScr.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); this.gScr.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); this.screens.visible = P.length > 0; this.dirtyShade = true; this.st.wake(3);
  }
  config(m) {
    if (m.garageLevel) { const l = clamp(m.garageLevel | 0, 1, 5); if (l !== this.level) { this.level = l; this._level(); if (this.st.cur === this) this._sit(); } } if (m.wall !== undefined) { const t = m.wall == null ? '' : String(m.wall).replace(/[^0-9]/g, ''); if (t !== this.wallText) { this.wallText = t; this.num.set(t); this.laid = false; } } if (m.insets) { this.inset = m.insets; this.laid = false; } if (this.w && !this.laid) this._lay();
  }
  // ust seviyelerde araba tekerlekli alcak sehpalarda durur
  _stands() {
    const b = new Build(); for (const [x, z, w] of [[AXLE, .8075, .285], [AXLE, -.8075, .285], [-AXLE, .76, .38], [-AXLE, -.76, .38]]) { b.box(x, .040, z, .50, .022, w + .10, '#2a2d33'); for (const d of [-1, 1]) { b.box(x + d * .215, .066, z, .05, .055, w + .06, '#c9ccd1'); b.box(x + d * .262, .040, z, .03, .030, w + .16, '#ffffff', { kind: 3 }); for (const e of [-1, 1]) b.cyl(x + d * .20, .016, z + e * (w / 2 + .075), .030, .032, '#141518', { n: 12 }); } }
    const g = b.geometry(); g.setAttribute('color', g.attributes.tint); this.stand = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: .42, metalness: .35 })); this.stand.material.onBeforeCompile = (sh) => { sh.uniforms.uAc = this.uAc; sh.vertexShader = 'attribute vec4 tint; varying vec4 vT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = tint;'); sh.fragmentShader = 'uniform vec3 uAc; varying vec4 vT;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vT.a > 2.5 ? uAc : vT.rgb;'); };
    // isi olmayanin oturdugu alet sandigi
    const q = new Build(), bx = SEAT.x - Math.sin(SEAT.yaw) * .13, bz = SEAT.z - Math.cos(SEAT.yaw) * .13, r = { r: SEAT.yaw }; q.box(bx, .215, bz, .50, .40, .38, '#2b2f35', r); q.box(bx, .425, bz, .53, .035, .41, '#c9ccd1', r); q.box(bx, .30, bz, .515, .03, .39, '#ffffff', { ...r, kind: 3 }); const qg = q.geometry(); qg.setAttribute('color', qg.attributes.tint); this.bench = new THREE.Mesh(qg, null); this.bench.visible = false; this.scene.add(this.bench);
    this.uAc = { value: new THREE.Color() }; const m = contactMaterial(); m.uniforms.uQ = { value: 1 }; this.standC = new THREE.Mesh(g, m); this.standC.rotation.y = YAW; this.pivot.add(this.stand); this.contact.scene.add(this.standC);
    this.bench.material = this.stand.material; this.bench.renderOrder = -1; this.benchC = new THREE.Mesh(qg, m); this.benchC.visible = false; this.contact.scene.add(this.benchC);
  }
  // {type:'people', left:{id, clip}|null, right:{id, clip}|null, crew:0..3}  (canli)
  live(m) {
    const C = this.cast; for (const k of ['left', 'right']) if (m[k] !== undefined) { if (m[k]?.id) this._drop(k); C.set(k, m[k]?.id ? m[k] : null, 'stand', PLACE[k]); } if (m.crew === undefined) return; const n = clamp(m.crew | 0, 0, 3), busy = [m.left?.id, m.right?.id], ids = (m.crewIds || CREW).filter((i) => !busy.includes(i));
    // m.work: su an gelistirilen parcalar. Isi olan arabanin basinda, isi olmayan oturur ya da kollarini kavusturur.
    const W = (m.work || []).filter((k) => WORK[k]).slice(0, 2), used = new Set(); const spot = (k) => { let [clip, w] = WORK[k]; if (used.has(k)) w = { ...w, x: w.x + .5, z: w.z - .3 }; used.add(k); return [clip, w]; };
    const one = (slot, id, k, rest) => { if (!id) return C.set(slot, null); if (!k) return rest(); const [clip, w] = spot(k); C.set(slot, { id, clip }, 'work', w); };
    one('kneel', n > 0 || W[0] ? ids[0] : null, W[0], () => C.set('kneel', { id: ids[0], clip: 'sit_idle' }, 'sit', SEAT));
    one('walk', n > 1 || W[1] ? ids[1] : null, W[1], () => C.set('walk', { id: ids[1] }, 'walk', { x: 2.0, x2: -.55, z: -3.45, yaw: 0 }));
    C.set('back', n > 2 && ids[2] ? { id: ids[2], clip: 'arms_crossed' } : null, 'stand', { x: 2.75, z: -2.9, yaw: -.75 }); this.bench.visible = this.benchC.visible = !W[0] && n > 0; this.dirtyShadow = true;
  }
  // {type:'people', left:{src|layers:[{src,tint?}], h?, flip?}|null, right:{...}}: duvarla araba arasina cizilir, arabanin arkasinda kalir
  people(m) {
    if (m.left?.id || m.right?.id || m.crew !== undefined || !Object.keys(this.ppl).length) this.live(m);
    this.tok ||= {}; for (const k of ['left', 'right']) {
      if (m[k] === undefined || m[k]?.id) continue; const q = m[k], L = q && (q.layers?.length ? q.layers : q.src ? [{ src: q.src }] : null), t = (this.tok[k] = (this.tok[k] || 0) + 1); if (!L) { this._drop(k); continue; }
      figure(L, !!q.flip).then((f) => { if (this.tok[k] !== t) return; this._drop(k); if (!f) return; const tx = new THREE.CanvasTexture(f.cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.premultiplyAlpha = true;
        const mt = new THREE.MeshBasicMaterial({ map: tx, toneMapped: false, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), me = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), mt); me.renderOrder = -1; me.frustumCulled = false; this.scene.add(me); this.ppl[k] = { mesh: me, h: q.h || .54, a: f.cv.width / f.cv.height, feet: f.feet }; this._lay(); this.st.wake(3); });
    }
    this._lay(); this.st.wake(3);
  }
  _drop(k) { const o = this.ppl[k]; if (!o) return; this.scene.remove(o.mesh); o.mesh.material.map?.dispose(); o.mesh.material.dispose(); o.mesh.geometry.dispose(); delete this.ppl[k]; }
  enter() { const c = this.st.car; this.pivot.add(c.root); this._sit(); this.contact.scene.add(c.blob); this.mirror.scene.add(c.ghost); const o = this.orbit; o.az = FRONT; o.el = this.fr[3]; o.vaz = o.vel = o.held = 0; this.recolor(); this.dirtyShadow = true; }
  leave() { const c = this.st.car; c.steer(0); c.root.position.set(0, 0, 0); }
  _sit() { const c = this.st.car, up = this.level >= 4; c.root.position.set(0, up ? LIFT : 0, 0); c.root.rotation.set(0, 0, 0); c.steer(STEER); this.stand.visible = this.standC.visible = up; this.dirtyShadow = true; }
  recolor() {
    const c = this.st.car.state.colors, h = shades(c.primary), u = this.U; u.cW.value.copy(h.wall); u.cF.value.copy(h.floor); u.cL.value.copy(h.line); u.cN.value.copy(h.number); this.uAc.value.set(c.accent); this.cast.dress(c);
    if (this.pm) { const M = (n, col, k = 1) => { const i = this.names.indexOf(n); if (i >= 0) { const v = this.pm.U.uPal.value[i], q = new THREE.Color(col).multiplyScalar(k); v.set(q.r, q.g, q.b, v.w); } }; M('Team', h.floor, .8); M('Team2', c.secondary, .94); M('TeamA', c.accent, .94); const k = JSON.stringify([c, this.st.car.state.number]); if (k !== this._sk) { this._sk = k; this.scr.paint(c, this.st.car.state); } }
    if (this._ec !== c.primary) { this._ec = c.primary; this.scene.environment?.dispose?.(); const e = h.wall.clone().lerp(new THREE.Color(.5, .5, .5), .45); this.scene.environment = studioEnv(this.st.renderer, { top: '#' + e.clone().multiplyScalar(.42).getHexString(), bot: '#' + h.floor.clone().lerp(new THREE.Color(.2, .2, .2), .4).multiplyScalar(.6).getHexString(), k: 1.0, strips: 4, yaw: YAW }); }
  }
  resize(w, h) { if (this.w === w && this.h === h && this.laid) return; this.w = w; this.h = h; const a = w / h; this.cam.aspect = a; this.cam.fov = clamp(30 * Math.max(1, .86 / a) ** .8, 24, 44); this.cam.updateProjectionMatrix(); this.view.lens(this.cam.fov, a); this.mirror.setSize(w, h); this._lay(); }
  // kadraj: araba alani doldurur, ufuk %66'da, on kanat altta kalir. Yukselis acisi buna gore cozulur. -> [D, sx, sy, el]
  _solve() {
    const i = this.inset, T = i.top || 0, B = i.bottom || 0, L = i.left || 0, R = i.right || 0, F = 1 - T - B, v = this.view, yn = (s) => 1 - 2 * (T + s * F), a = this.w * (1 - L - R) / (this.h * F), k = clamp(1 - Math.max(0, a - 1.05) * .22, .70, 1), m = -1 + 2 * L + (1 - L - R), hw = (1 - L - R) * .96 * k;
    const box = [m - hw + .005, m + hw + .005, -9, 9], yB = yn(a > 1.05 ? .925 - Math.min(.03, (a - 1.05) * .04) : .925), yH = yn(HORIZON - clamp((a - 1.05) * .05, 0, .05)); let lo = 5, hi = 24, r;
    for (let n = 0; n < 16; n++) { const el = (lo + hi) / 2, f = v.frame(PTS, box, FRONT, el); let low = 9; for (const p of PTS) low = Math.min(low, v.at(p[0], p[1], p[2], FRONT, el, f[0], f[1], 0)[1]); const sy = yB - low, hz = v.at(0, 0, -BACK, FRONT, el, f[0], f[1], sy)[1]; r = [f[0], f[1], sy, el, hz]; if (hz > yH) hi = el; else lo = el; }
    if (Math.abs(r[4] - yH) > .02) r[2] += (yH - r[4]) * .75; return r;
  }
  _hit(x, y, wall) { const O = [0, 0, 0], d = [0, 0, 0]; this.view.ray(x, y, O, d); const t = wall ? (-BACK - O[2]) / d[2] : -O[1] / d[1]; return new THREE.Vector3(O[0] + d[0] * t, O[1] + d[1] * t, O[2] + d[2] * t); }
  _lay() { // numara ve insanlar: ekrandaki yerinden duvara / zemine geri izdusum (duz bakista)
    if (!this.w) return; this.laid = true; const v = this.view, i = this.inset, T = i.top || 0, F = 1 - T - (i.bottom || 0), Y = (s) => 1 - 2 * (T + s * F), f = this.fr = this._solve(); v.az = FRONT; v.el = f[3]; v.D = f[0]; v.sx = f[1]; v.sy = f[2]; this.orbit.el = f[3]; this.orbit.az = FRONT; const mid = -1 + 2 * (i.left || 0) + (1 - (i.left || 0) - (i.right || 0));
    const top = this._hit(mid + .02, Y(.255), true), bot = this._hit(mid + .02, Y(.650), true), half = 1 - (i.left || 0) - (i.right || 0); let y0 = Math.max(.07, bot.y), H = top.y - y0, W = H * this.num.aspect; const Wm = (this._hit(mid + half, 0, true).x - this._hit(mid - half, 0, true).x) * (this.w * half / this.h > 1.15 ? .5 : .74); if (W > Wm) { H *= Wm / W; W = Wm; } this.U.uN.value.set(top.x - W / 2, y0, W, H); this.U.uOn.value = this.num.text ? 1 : 0;
    let X0 = 9, X1 = -9; for (const p of PTS) { const x = v.at(p[0], p[1], p[2])[0]; X0 = Math.min(X0, x); X1 = Math.max(X1, x); } const wd = X1 - X0; this.spots = [this._hit(X0 + wd * .125, Y(.788)), this._hit(X0 + wd * .835, Y(.770))]; this.U.uSp.value.set(this.spots[0].x, this.spots[0].z, this.spots[1].x, this.spots[1].z);
    ['left', 'right'].forEach((n, k) => { const q = this.ppl[n]; this.U.uPpl.value.setComponent(k, q ? 1 : 0); if (!q) return; const s = this.spots[k], a0 = v.at(s.x, 0, s.z)[1], a1 = v.at(s.x, 1, s.z)[1], h = q.h * F * 2 / (a1 - a0), w = h * q.a; q.mesh.position.copy(s); q.mesh.scale.set(w, h, 1); this.U.uFt.value.setComponent(k * 2, q.feet[0] * w); this.U.uFt.value.setComponent(k * 2 + 1, q.feet[1] * w * .92); });
  }
  grab(x, y, t) { this.orbit.grab(x, y, t); this.st.wake(); } move(x, y, t) { this.orbit.move(x, y, t); this.st.wake(); } release(t) { this.orbit.release(t); this.orbit.vaz = this.orbit.vel = 0; this.st.wake(); } home() {}
  update(dt) { const live = this.orbit.update(dt); this.view.apply(this.cam); this.alive = this.cast.update(dt, this.cam); return live; }
  render() {
    const r = this.st.renderer; if (this.dirtyShade) { this.shade.update(.8); this.dirtyShade = false; } if (this.dirtyShadow) { this.st.car.follow(); this.contact.update(); r.shadowMap.needsUpdate = true; this.dirtyShadow = false; } this.mirror.update(this.cam); r.render(this.scene, this.cam); r.shadowMap.needsUpdate = false;
  }
  anchors() {
    const v = this.view, r4 = (n) => +n.toFixed(4), one = (s) => { let q = v.at(s.x, 0, s.z); const x = q[0], y = q[1]; q = v.at(s.x, 1.75, s.z); return { x: r4(x * .5 + .5), y: r4(.5 - y * .5), h: r4((q[1] - y) * .5) }; }; let a = 9, b = -9, c = 9, d = -9; for (const p of PTS) { const q = v.at(p[0], p[1], p[2]); a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }
    const A = this.cast.at, L = (k, i) => one(A[k] || !this.ppl[k] ? PLACE[k] : this.spots[i]); return { left: L('left', 0), right: L('right', 1), car: { x: r4(a * .5 + .5), y: r4(.5 - d * .5), w: r4((b - a) / 2), h: r4((d - c) / 2) }, horizon: r4(.5 - v.at(0, 0, -BACK)[1] * .5), parts: partPoints(this.st.car, v, YAW) };
  }
}
