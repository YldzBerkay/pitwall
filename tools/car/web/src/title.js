// Acilis: mavi saat, islak pist. Bes kirmizi lamba yanar, soner; araba cikar, siradaki takim cizgisine gelir.
// Dunya takimin renginden koyulasir. Sahne tek cekimdir: araba onde, pit duvari ve iki kisi arkada, garajlar uzaga gider.
import * as THREE from 'three';
import { Contact, Mirror, View, sun, CONTACT_GLSL, MIRROR_GLSL, CAR_PTS, clamp, mix, smooth, ease } from './kit.js';
import { Build } from './world.js';
import { Cast } from './folk.js';
import { paintMaterial, miniMaterial, PATTERNS } from './materials.js';
import { TEAMS } from '../teams.mjs';
import { R as WHEEL } from './dims.js';

const WALL = -5.4, FACE = -14, PITCH = 7, ROW0 = -4;      // pit duvari, garaj cephesi, garaj araligi, ilk garaj
const LAMP = 1, HOLD = .9, OUT = 5 * LAMP + HOLD, GO = .45, SWAP = .47, ROLL = .65, REST = 3.4, FADE = .6;
const INK = new THREE.Color('#101116'), RED = new THREE.Color('#ff2414');
const PARTS = { frontWing: 5, floor: 5, sidepod: 5, rearWing: 5, suspension: 5, powerUnit: 5 };
const SPONSOR = { sidepod: { text: 'MERIDIAN', bg: null, fg: '#fff' }, engineCover: { text: 'HALDEN', bg: null, fg: '#fff' }, rearWingMain: { text: 'KORVEX', bg: null, fg: '#fff' }, frontWingFlap: { text: 'ORBIT', bg: null, fg: '#fff' }, noseTop: null, halo: null, rearWingEndplate: null, mirrors: null };
const NS = 'float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }';
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export class Title {
  constructor(st) {
    this.st = st; this.endless = true; const s = this.scene = new THREE.Scene(), r = st.renderer; this.cam = new THREE.PerspectiveCamera(50, 1, .1, 400); this.view = new View(); this.inset = {}; this.clock = 0; this.t = -2; this.i = 0; this.lamps = 0;
    this.key = sun('#e9f0ff', 1.9, [5.2, 6.4, 4.4]); this.rim = new THREE.DirectionalLight('#ffffff', 3); this.rim.position.set(-5, 2.6, -5.5); s.add(this.key, this.key.target, this.rim);
    this.contact = new Contact(r); this.mirror = new Mirror(r, 640); this.mirror.tall = 4.5; this.T = TEAMS.map((q) => ({ key: q[0], primary: new THREE.Color(q[1]), secondary: new THREE.Color(q[2]), accent: new THREE.Color(q[3]) }));
    // renkler: a -> b, k ile
    this.U = { deep: { value: new THREE.Color() }, hue: { value: new THREE.Color() }, cP: { value: new THREE.Color() }, cS: { value: new THREE.Color() }, cA: { value: new THREE.Color() }, uLamp: { value: new Float32Array(5) }, uBox: { value: new Float32Array(11).fill(.3) }, uT: { value: 0 }, uDim: { value: new THREE.Vector2(0, 1) }, uCar: { value: 0 }, uRed: { value: 0 },
      tC: { value: this.contact.tex }, uC: { value: this.contact.size }, tM: { value: this.mirror.tex }, mM: { value: this.mirror.m }, tRow: { value: this._row() } };
    this._sky(); this._ground(); this._world(); this._glow(); this._smoke(); this._env();
    // yazinin arkasi sakin kalsin: yalniz yatayda, arabanin gerisinde duran koyu tul
    this.hush = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.U, z: { value: .99 }, a: { value: 0 }, b: { value: new THREE.Vector4(0, 1, 0, 1) } }, vertexShader: 'varying vec2 u; uniform float z; void main(){ u = uv; gl_Position = vec4(position.xy, z, 1.); }', fragmentShader: `varying vec2 u; uniform vec3 deep; uniform vec4 b; uniform float a; void main(){ vec2 q = vec2((u.x - b.x) / b.y, (1. - u.y - b.z) / b.w); float k = (1. - smoothstep(.36, .62, q.x)) * (1. - smoothstep(.30, .50, q.y)); gl_FragColor = vec4(deep * .8, a * k);${END} }` })); this.hush.frustumCulled = false; this.hush.renderOrder = 5; s.add(this.hush);
    this.cast = new Cast(st, s, new THREE.Vector3(0, .5, 0)); this.car = new THREE.Group(); s.add(this.car); this.keep = {}; this.shift = new THREE.Matrix4(); this.shadow0 = new THREE.Matrix4(); this.from = this.T[0]; this.to = this.T[0]; this.mixK = 1;
  }
  _row() { const d = new Uint8Array(44); this.T.forEach((t, i) => { const c = t.primary; d.set([c.r, c.g, c.b, 1].map((x) => Math.round(Math.sqrt(x) * 255)), i * 4); }); const t = new THREE.DataTexture(d, 11, 1); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
  _sky() {
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { ...this.U, iP: { value: new THREE.Matrix4() }, iV: { value: new THREE.Matrix4() } }, vertexShader: 'varying vec3 d; uniform mat4 iP, iV; void main(){ vec4 p = iP * vec4(position.xy, 1., 1.); d = mat3(iV) * (p.xyz / p.w); gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 deep, hue; uniform float uT; ${NS} void main(){ vec3 n = normalize(d); float y = max(n.y, 0.); vec3 c = mix(hue, deep, smoothstep(0., .30, y)); c = mix(c, deep * .55, smoothstep(.22, .75, y)); vec2 q = n.xz / (y + .16) * 1.3; float cl = smoothstep(.45, .95, ns(q + uT * .006) * .6 + ns(q * 2.7) * .4) * smoothstep(.02, .2, y); c += hue * cl * .16; c += (h(gl_FragCoord.xy) - .5) * .006; gl_FragColor = vec4(c, 1.);${END} }` })); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
  }
  _ground() {
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 120).rotateX(-Math.PI / 2).translate(-90, 0, 0), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 w; uniform vec3 deep, hue, cP; uniform float uT, uCar, uRed; uniform vec2 uDim; uniform sampler2D tC, tM, tRow; uniform vec4 uC; uniform mat4 mM; ${CONTACT_GLSL}${MIRROR_GLSL}${NS}
      float edge(float d){ float k = fwidth(d) * .8 + 1e-4; return smoothstep(-k, k, d); } float box(vec2 p, vec2 c, vec2 b){ vec2 d = b - abs(p - c); return edge(min(d.x, d.y)); }
      void main(){ vec2 p = w.xz; float n = ns(p * vec2(.7, 1.9)) * .55 + ns(p * vec2(3.1, 7.)) * .3 + ns(p * 17.) * .15; vec3 base = mix(vec3(.020, .021, .025), deep * .55 + .006, .55); vec3 c = base * (.7 + .7 * n);
        c *= 1. - .28 * (exp(-pow((abs(p.y) - .82) / .34, 2.)));                                              // lastik izi
        // cizgiler: izgara cebi, start cizgisi, pit cikisi
        float wear = .62 + .38 * ns(p * vec2(6., 11.)); float L = box(p, vec2(3.02, 0.), vec2(.07, 1.26)) + box(p, vec2(2.05, 1.20), vec2(1.02, .06)) + box(p, vec2(2.05, -1.20), vec2(1.02, .06)); L += box(p, vec2(-8., 2.6), vec2(.07, 1.2)) + box(p, vec2(-9., 3.75), vec2(1., .06)) + box(p, vec2(-9., 1.45), vec2(1., .06)); float pit = box(p, vec2(-60., ${(WALL - 1.6).toFixed(2)}), vec2(80., .07)); L = min(1., L + pit * .7);
        vec3 light = deep * .9 + vec3(.10, .11, .13); c = mix(c, light * 1.9 * wear, L * .82);
        // garajlarin onune dusen isik
        float a = smoothstep(${(FACE + 9).toFixed(1)}, ${FACE.toFixed(1)}, p.y) * step(${FACE.toFixed(1)}, p.y); float u = (${ROW0.toFixed(1)} - p.x) / ${(PITCH * 11).toFixed(1)}; vec3 g = texture2D(tRow, vec2(clamp(u, .02, .98), .5)).rgb; c += g * g * a * a * .22 * step(-.05, u) * step(u, 1.05);
        vec2 k = touch(tC, uC, p - vec2(uCar, 0.)); float sh = clamp(k.r * 1.1 + k.g * .35, 0., .93);
        // islak zemin: yansima dikeyde uzar, su birikintisinde netlesir
        vec3 V = normalize(cameraPosition - w); float pud = smoothstep(.42, .70, ns(p * vec2(.33, .62) + 3.7)); float fr = .10 + .72 * pow(1. - max(V.y, 0.), 4.); vec4 pc = mM * vec4(w, 1.); float rip = (ns(p * vec2(5., 9.)) - .5) * mix(.014, .003, pud); pc.x += rip * pc.w; float len = mix(.030, .006, pud); vec4 m = vec4(0.); float jit = h(gl_FragCoord.xy) - .5;
        for (int i = 0; i < 4; i++) { vec4 q = pc; q.y += (float(i) - 1.2 + jit) * len * pc.w; q.x += (jit * .5) * .006 * pc.w; vec4 e = texture2D(tM, q.xy / q.w); m += vec4(e.rgb * e.rgb, e.a); } m *= .25; vec3 sk = m.rgb + hue * .85 * (1. - clamp(m.a, 0., 1.)); float w2 = clamp(fr * mix(.55, 1.15, pud), 0., .85) * (1. - sh * .55); c *= 1. - sh; c = c * (1. - w2) + sk * w2;
        c += vec3(.55, .05, .03) * uRed * .05 * exp(-length(p - vec2(-5., -1.)) * .12);
        float D = length(cameraPosition - w); c = mix(c, hue * .8, smoothstep(40., 150., D)); float sy = gl_FragCoord.y * uDim.y; c *= mix(.42, 1., smoothstep(uDim.x * .15, uDim.x * 1.25 + .001, sy)); gl_FragColor = vec4(c, 1.);${END} }` })); this.ground.matrixAutoUpdate = false; this.ground.frustumCulled = false; this.scene.add(this.ground);
  }
  // tur: 0 boyali, 1-3 takim rengi, 4 isik, 5-9 lamba, 10-20 garaj ici (o takimin parlakligi), 21 takim renginde isik
  _mat(mirror) {
    return new THREE.ShaderMaterial({ uniforms: this.U, side: mirror ? THREE.DoubleSide : THREE.FrontSide, vertexShader: 'attribute vec4 tint; uniform float uLamp[5], uBox[11]; varying vec3 vC, n, w; varying vec2 k; uniform vec3 cP, cS, cA; void main(){ int t = int(tint.a + .5); vC = tint.rgb; float e = 0.; if (t == 1) vC *= cP; else if (t == 2) vC *= cS; else if (t == 3) vC *= cA; else if (t == 4) e = 1.; else if (t == 21) { vC *= cP; e = 1.; } else if (t > 9) { vC *= uBox[t - 10]; e = 1.; } else if (t > 4) { vC = mix(vec3(.030, .006, .005), vec3(.98, .022, .012), uLamp[t - 5]); e = 1.; } k = vec2(e, 0.); n = mat3(modelMatrix) * normal; w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: `varying vec3 vC, n, w; varying vec2 k; uniform vec3 deep, hue, cP; uniform float uRed; void main(){ vec3 N = normalize(n); vec3 L = mix(deep * 1.1 + .025, hue * 1.5 + .05, N.y * .5 + .5) + vec3(.62, .68, .82) * max(dot(N, normalize(vec3(.62, .62, .48))), 0.) * .42 + (cP * .7 + .12) * max(dot(N, vec3(-.45, .1, -.88)), 0.) * .35; vec3 c = mix(vC * L, vC, k.x); float D = length(cameraPosition - w); c = mix(c, hue * .8, smoothstep(34., 170., D) * mix(1., .45, k.x)); ${mirror ? 'gl_FragColor = vec4(sqrt(clamp(c, 0., 1.)), 1.);' : `gl_FragColor = vec4(c, 1.);${END}`} }` });
  }
  _world() {
    const b = new Build(), conc = '#8f949c', dark = '#23262d', steel = '#5b616b';
    // pit duvari: beton, takim renginde ust serit, tel orgu direkleri
    for (let i = 0; i < 34; i++) { const x = 3 - i * 3; b.box(x, .52, WALL, 2.96, 1.04, .30, conc, { shade: (v) => .55 + .45 * smooth(0, .9, v.y) }); b.box(x, .82, WALL + .156, 2.96, .30, .012, '#ffffff', { kind: 1 }); b.box(x, 1.06, WALL, 2.96, .05, .36, '#c9ccd2'); }
    // garaj cephesi
    this.T.forEach((t, i) => {
      const x = ROW0 - (i + .5) * PITCH, k = 10 + i, c = t.primary, C = (m, w = 0) => new THREE.Color(c.r * m + w, c.g * m + w, c.b * m + w), z = FACE, box = (...a) => b.box(...a);
      box(x, 1.7, z - 6, 6.0, 3.4, .1, C(.80, .02), { kind: k, shade: (v) => .22 + .86 * smooth(0, 3.4, v.y) ** 1.4 }); for (const [q, m] of [[-3, .30], [3, .40]]) box(x + q, 1.7, z - 3, .1, 3.4, 6, C(m, .008), { kind: k, shade: (v) => (.25 + .75 * smooth(0, 3.4, v.y)) * (v.z > z - 1 ? .45 : 1) }); box(x, .02, z - 3, 6, .04, 6, C(.26, .05), { kind: k, shade: (v) => v.z > z - 1 ? .35 : 1 }); box(x, 3.42, z - 3, 6, .06, 6, C(.07, .012), { kind: k });
      for (const q of [-1.6, 0, 1.6]) box(x + q, 3.36, z - 2.6, .22, .05, 4.4, '#fff3dc', { kind: k, shade: () => 3.4 });
      box(x + 1.9, .55, z - 4.8, 1.5, 1.1, .7, C(.10, .02), { kind: k }); box(x - 1.9, .75, z - 5.2, 1.2, 1.5, .8, C(.16, .10), { kind: k }); box(x - .2, .32, z - 2.6, 1.5, .42, 3.4, C(.55, .02), { kind: k }); box(x - .2, .62, z - 3.3, .5, .35, 1.4, C(.45, .02), { kind: k });
      box(x + PITCH / 2, 1.75, z - .1, 1.0, 3.5, .5, dark); box(x, 3.86, z + .06, PITCH - .06, .72, .5, C(1), { kind: k, shade: (v) => .55 + .5 * smooth(3.5, 4.2, v.y) }); box(x, 4.27, z + .12, PITCH, .07, .7, '#8d939d');
      box(x, 5.5, z - 1.4, PITCH, 2.2, .2, '#151a26'); for (let q = -3; q <= 3; q++) { box(x + q, 5.5, z - 1.25, .07, 2.3, .12, dark); const lit = [0, 3, 1, 0, 2, 0, 4][(i * 3 + q + 9) % 7]; if (lit) box(x + q + .5, 5.0 + .12 * lit, z - 1.27, .86, .5 + .24 * lit, .04, lit > 2 ? '#ffc987' : '#ffe0b0', { kind: 4, shade: (v) => .10 + .26 * smooth(4.6, 6.2, v.y) }); } box(x, 6.85, z - .9, PITCH, .5, 2.4, dark); box(x, 4.75, z + .30, PITCH, .06, .06, steel); });
    b.box(ROW0 + 6.1, 3.5, FACE - 1, 12, 7, 3, '#59627a', { shade: (v) => .35 + .5 * smooth(6.5, 0, v.y) }); for (let i = 0; i < 5; i++) { b.box(ROW0 + 2 + i * 2.1, 5.3, FACE + .53, 1.5, .9, .04, '#ffd29a', { kind: 4, shade: () => .22 }); b.box(ROW0 + 2 + i * 2.1, 1.7, FACE + .53, 1.5, 2.6, .04, '#1c2230'); } b.box(ROW0 + 6, 3.86, FACE + .56, 12, .72, .1, '#ffffff', { kind: 1, shade: () => .8 }); b.box(ROW0 - 11 * PITCH - 8, 3, FACE - 1, 16, 6, 3, dark);
    // duzlugun sonundaki tribun: karanlik kutle, sira isiklari
    for (let r = 0; r < 8; r++) b.box(-104 - r * 1.6, 1.4 + r * 1.05, -8, 1.6, 1.05, 52, r % 2 ? '#3a3f49' : '#2f333c'); b.box(-116, 12.5, -8, 16, .4, 56, '#22252c'); for (let q = -4; q <= 4; q++) b.box(-108.4, 12.2, -8 + q * 6, .3, .22, 3.4, '#fff0d2', { kind: 4, shade: () => 1.6 });
    for (let i = 0; i < 4; i++) { const x = -62 - i * 17, z = FACE - 9; b.box(x, 7, z, .26, 14, .26, steel); b.box(x, 13.8, z + .3, 3.4, 1.0, .3, '#f4f7ff', { kind: 4, shade: () => 2.2 }); }
    this.world = new THREE.Mesh(b.geometry(), this._mat(false));
    // komuta sehpasi: basamak, masa, ekranlar, isikli sacak
    const s = new Build(); s.box(0, .27, 0, 4.4, .54, 1.7, '#2b2e36'); s.box(0, .50, .86, 4.4, .09, .02, '#ffffff', { kind: 21, shade: () => 1.5 }); s.box(0, .56, 0, 4.4, .04, 1.72, '#6c727c'); for (const x of [-2.0, 2.0]) s.box(x, 1.1, -.74, .08, 1.2, .08, '#383c45');
    s.box(0, 1.42, -.62, 4.1, .07, .50, '#4a505c'); s.box(0, .98, -.52, 4.0, .82, .05, '#262a33'); s.box(0, 1.22, -.49, 4.0, .10, .02, '#ffffff', { kind: 1 }); for (let i = -2; i <= 2; i++) { s.box(i * .78, 1.80, -.70, .70, .42, .04, '#0c0d10'); s.box(i * .78, 1.80, -.675, .64, .36, .01, '#0b1420', { kind: 4 }); for (let j = 0; j < 6; j++) { const w = .10 + ((j * 7 + i * 5 + 20) % 9) * .042, y = 1.935 - j * .052; s.box(i * .78 - .28 + w / 2, y, -.668, w, .020, .006, i % 2 ? (j ? '#8fd8e8' : '#ffffff') : j === 2 ? '#ffb13d' : '#c9d2dc', { kind: 4, shade: () => .8 }); if (i % 2 === 0) s.box(i * .78 + .22, y, -.668, .10, .020, .006, '#5fd08a', { kind: 4, shade: () => .7 }); } }
    this.stand = new THREE.Mesh(s.geometry(), this.world.material);
    const f = new Build(); for (const x of [-2.1, 2.1]) f.box(x, 1.75, -.74, .10, 2.5, .10, '#383c45'); f.box(0, 3.04, -.30, 4.7, .10, 1.5, '#ffffff', { kind: 1 }); f.box(0, 2.97, .38, 4.5, .04, .08, '#fff4e0', { kind: 4, shade: () => 2.2 }); this.roof = new THREE.Mesh(f.geometry(), this.world.material); this.roof.frustumCulled = false; this.scene.add(this.roof);      // yatayda sacak lambalari kapatir: yalniz dikeyde
    // lamba koprusu: kafes kiris + bes kutu
    const g = new Build(); for (const [y, z] of [[5.62, -.28], [5.62, .28], [6.16, -.28], [6.16, .28]]) g.box(0, y, z, 26, .075, .075, '#b9bec6'); for (let i = 0; i < 26; i++) { const x = i - 12.5; g.box(x, 5.89, .28, .045, .54, .045, '#9aa0aa'); g.box(x, 5.89, -.28, .045, .54, .045, '#9aa0aa'); g.box(x, 5.62, 0, .045, .045, .56, '#9aa0aa'); } for (const x of [-13, 13]) g.box(x, 3.1, 0, .34, 6.2, .5, '#2b2e36');
    g.box(0, 5.89, -.34, 6.6, .74, .05, '#ffffff', { kind: 1 }); for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.12; g.box(x, 4.98, .02, .86, 1.28, .26, '#15161a'); g.box(x, 5.66, .06, .92, .08, .44, '#23252b'); for (const y of [5.27, 4.69]) { g.add(new THREE.CylinderGeometry(.235, .235, .05, 22), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, .165), '#ffffff', 5 + i); g.add(new THREE.TorusGeometry(.25, .025, 5, 20), new THREE.Matrix4().makeTranslation(x, y, .18), '#2b2d33', 0); } }
    this.gantry = new THREE.Mesh(g.geometry(), this.world.material); const mm = this._mat(true); this.twins = [this.world, this.stand, this.gantry].map((m) => { m.frustumCulled = false; this.scene.add(m); const q = new THREE.Mesh(m.geometry, mm); q.frustumCulled = false; this.mirror.scene.add(q); return [m, q]; });
  }
  // isik haleleri: her zaman kameraya bakan yumusak lekeler. kind: 0 sabit, 1..5 lamba, 6 takim renginde
  _glow() {
    const P = [], C = [], K = [], I = []; const add = (p, size, c, kind) => { const n = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...p); C.push(...c); K.push(x * size, y * size, kind); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    for (let i = 0; i < 4; i++) add([-62 - i * 17, 13.8, FACE - 8.6], 6, [.16, .19, .25], 0); this.T.forEach((t, i) => { const c = t.primary; add([ROW0 - (i + .5) * PITCH, 2.4, FACE - .5], 6.2, [c.r * .22 + .02, c.g * .22 + .02, c.b * .22 + .02], 10 + i); });
    this.halo0 = P.length / 3; for (let i = 0; i < 5; i++) for (const y of [5.27, 4.69]) add([(i - 2) * 1.12, y, .25], 1.10, [.50, .022, .012], 1 + i); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('c', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I);
    this.glowM = { value: new THREE.Matrix4() }; this.halo = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...this.U, gM: this.glowM }, vertexShader: 'attribute vec3 c, k; uniform mat4 gM; uniform float uLamp[5], uBox[11]; varying vec3 v; varying vec2 u; void main(){ int t = int(k.z + .5); bool lamp = t > 0 && t < 6; vec4 p = lamp ? gM * vec4(position, 1.) : vec4(position, 1.); float s = lamp ? length(gM[0].xyz) : 1.; v = c * (lamp ? uLamp[t - 1] : t > 9 ? uBox[t - 10] : 1.); vec4 e = viewMatrix * p; e.xy += k.xy * s; u = sign(k.xy); gl_Position = projectionMatrix * e; }', fragmentShader: `varying vec3 v; varying vec2 u; void main(){ float r = length(u); float a = pow(max(0., 1. - r), 2.4); gl_FragColor = vec4(v * a, 1.);\n#include <colorspace_fragment>\n }` })); this.halo.frustumCulled = false; this.halo.renderOrder = 4; this.scene.add(this.halo);
  }
  _smoke() { // kalkista lastik dumani (w < .7), garaj onunde hafif buhar
    const n = 110, P = new Float32Array(n * 3), W = new Float32Array(n * 2); let x = 77; const R = () => (x = (x * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const f = i < 92; P.set(f ? [-1.72, .12, i % 2 ? .78 : -.78] : [-9 - R() * 26, .3, FACE + 1 + R() * 5], i * 3); W[i * 2] = f ? R() * .68 : .75 + R() * .25; W[i * 2 + 1] = R(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('w', new THREE.BufferAttribute(W, 2)); this.sU = { ...this.U, px: { value: 800 }, go: { value: 9 } };
    this.smoke = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.sU, vertexShader: 'attribute vec2 w; uniform float uT, px, go; varying float a; void main(){ vec3 p = position; float s; if (w.x < .7) { float t = go - w.x * .62, k = clamp(t / (1.1 + w.y * .7), 0., 1.); p.x += (w.y - .5) * 1.1 * k + step(0., t) * min(w.x * w.x * 9., 4.2); p.y += k * (.35 + w.y * 1.1); p.z += (fract(w.y * 17.) - .5) * 1.7 * k; s = .5 + 2.3 * sqrt(k) * (.6 + w.y * .6); a = step(0., t) * (1. - k) * (1. - k) * smoothstep(0., .22, k) * .19; } else { float k = fract(uT * .055 + w.y); p.x += k * 2.2; p.y += k * 2.1; s = 2. + 3.4 * k; a = .030 * sin(k * 3.1416); } vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = min(px * s / -v.z, 420.); }', fragmentShader: `uniform vec3 hue; varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(hue * 1.6 + .30, a * pow(max(0., 1. - d), 1.5));${END} }` })); this.smoke.frustumCulled = false; this.smoke.renderOrder = 6; this.scene.add(this.smoke);
  }
  _env() { // arabaya yansiyan gece: ustte lamba siralari, garaj tarafinda sicak pencere dizisi, mavi gok
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; void main(){ vec3 a = vec3(.030, .042, .075), b = vec3(.16, .20, .30), g = vec3(.020, .021, .026); vec3 c = p.y > 0. ? mix(b, a, smoothstep(0., .5, p.y)) : mix(b * .5, g, smoothstep(0., -.15, p.y)); gl_FragColor = vec4(c, 1.); }' })));
    const pl = (w, h, p, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, .5, 0); s.add(m); };
    for (let i = 0; i < 5; i++) { pl(2.6, 1.5, [12 - i * 6, 2.0, -15], '#ffe9cc', 3.4); pl(2.4, .7, [10 - i * 7, 12, -11], '#eef3ff', 24); pl(2.4, .7, [12 - i * 7, 11, 13], '#eef3ff', 16); } pl(16, 1.0, [0, 9, 7], '#dfe8ff', 6); pl(20, .5, [2, 1.6, 16], '#c9d6f2', 1.6); pl(7, 2.2, [15, 4, 4], '#dfe8ff', 1.8);
    const pm = new THREE.PMREMGenerator(this.st.renderer); this.scene.environment = pm.fromScene(s, .012).texture; pm.dispose();
  }

  // --- mesajlar
  config(m) { if (m.insets) { this.inset = m.insets; this.laid = false; } if (this.w && !this.laid) this._lay(); }
  title(m) {
    if (m.calm !== undefined) this.calm = !!m.calm; if (m.team !== undefined) { const i = this.T.findIndex((t) => t.key === m.team); if (i >= 0 && i !== this.i) { if (this.on && this.shown) { this._cut(); } this.i = i; if (this.on) this._wear(i); this.from = this.to = this.T[i]; this.mixK = 1; this._still(); if (this.on && this.shown) this.st.post({ type: 'team', key: this.T[i].key }); } }
    if (m.hold !== undefined && !!m.hold !== !!this.hold) { this.hold = !!m.hold; if (this.t < OUT) { this.t = -1.2; this.lamps = 0; } } this.st.wake(3);
  }
  people(m) { this.want = { left: m.left?.id ? m.left : null, right: m.right?.id ? m.right : null }; this._crowd(); }
  car_(m) { const s = this.saved; for (const k of ['colors', 'parts', 'sponsors']) if (m[k]) s[k] = { ...s[k], ...m[k] }; for (const k of ['pattern', 'number', 'tyre', 'helmet']) if (m[k] != null) s[k] = m[k]; }      // oyuncunun arabasi baslikta giyilmez, saklanir

  enter() {
    const c = this.st.car; this.on = true; this.saved = structuredClone(c.state); this.aero0 = c.aero; this.car.add(c.root); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.steer(0); c.R.uWet.value = 1; this.contact.scene.add(c.blob); this.mirror.scene.add(c.ghost); this._wear(this.i); this.from = this.to = this.T[this.i]; this.mixK = 1; this.t = -2; this.shown = false; this._still(); this._crowd(); this.fresh = true;
  }
  leave() { const c = this.st.car; this.on = false; c.R.uWet.value = 0; c.R.uSpin.value = 0; c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.root.visible = c.ghost.visible = true; c.state.sponsors = {}; c.apply(this.saved); this.key.position.set(5.2, 6.4, 4.4); this._uncut(); }
  _still() { this.x = 0; this.pitch = 0; this.vp = 0; this.go = 9; this.swapped = true; this.lamps = 0; this.dirtyShadow = true; if (this.t >= OUT) this.t = -2; }
  _wear(i) { const q = TEAMS[i], c = this.st.car; c.state.sponsors = {}; c.apply({ colors: { primary: q[1], secondary: q[2], accent: q[3] }, pattern: q[4], number: q[5], parts: PARTS, tyre: 'inter', helmet: { base: q[1], accent: q[3] }, sponsors: SPONSOR }); }
  _crowd() {
    if (!this.cast || !this.on) return; const w = this.want || {}, y = .58, s = this.stand.position, a = this.stand.rotation.y, P = (x, z, yaw) => ({ x: s.x + x * Math.cos(a) + z * Math.sin(a), y, z: s.z - x * Math.sin(a) + z * Math.cos(a), yaw: a + yaw }), g = this.gap || .62; this.cast.set('left', w.left || { id: 'm1', clip: 'arms_crossed' }, 'stand', P(-g, .30, .42)); this.cast.set('right', w.right || { id: 'e1' }, 'stand', P(g, .22, -.12));
  }
  recolor() {}
  dirty() { this.laid = false; }

  // --- kadraj: paylar tasarimdan. Dikey: araba %54-77, insanlar %36-54, lambalar %25-32. Yatay: araba solda, insanlar sagda.
  resize(w, h) { if (this.w === w && this.h === h && this.laid) return; this.w = w; this.h = h; this.sU.px.value = h * this.st.renderer.getPixelRatio(); this.mirror.setSize(w, h); this._lay(); }
  _lay() {
    if (!this.w) return; this.laid = true; const I = this.inset, L = I.left || 0, R = I.right || 0, T = I.top || 0, B = I.bottom || 0, W = 1 - L - R, H = 1 - T - B, a = this.w * W / (this.h * H), k = this.k = smooth(.85, 1.35, a), v = this.view, X = (s) => -1 + 2 * (L + s * W), Y = (s) => 1 - 2 * (T + s * H);
    const tall = smooth(.5, .8, a) * (1 - k), fov = this.fov = clamp(mix(50, 24 * Math.min(1.5, 2.17 / Math.max(a, 1.2)), k), 20, 52), az = this.az0 = mix(25, 27, k), x0 = X(mix(.02 + tall * .08, .06, k)), x1 = X(mix(.98 - tall * .08, .625, k)), yB = Y(mix(.775, .930, k)), yH = Y(mix(.452, .392, k)); this.cam.fov = fov; this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix(); v.lens(fov, this.w / this.h); v.t.set(0, .42, 0);
    let lo = 2, hi = 26, f, el; for (let n = 0; n < 18; n++) { el = (lo + hi) / 2; f = v.frame(CAR_PTS, [x0, x1, -9, 9], az, el); let low = 9; for (const p of CAR_PTS) low = Math.min(low, v.at(p[0], p[1], p[2], az, el, f[0], f[1], 0)[1]); f[2] = yB - low; if (Math.tan(el * Math.PI / 180) * v.fy + f[2] > yH) hi = el; else lo = el; } this.f = [f[0], f[1], f[2], el]; this._aim(0);
    // istenen ekran noktasindan gecen isin, verilen uzaklikta
    const O = [0, 0, 0], d = [0, 0, 0], hit = (nx, ny, dist) => { v.ray(nx, ny, O, d); const q = dist / Math.hypot(d[0], d[2]); return [O[0] + d[0] * q, O[1] + d[1] * q, O[2] + d[2] * q]; }, far = f[0];
    const s = hit(X(mix(.50, .735, k)), Y(.5), far + mix(4.4, 4.6, k)); this.stand.position.set(s[0], 0, Math.max(s[2], WALL + 1.05)); this.roof.position.copy(this.stand.position); this.roof.visible = k < .5; this.stand.rotation.y = this.roof.rotation.y = mix(.30, .42, k); this.gap = mix(.66, .72, k); const g = hit(X(mix(.50, .69, k)), Y(mix(.285, .125, k)), far + mix(8.5, 9, k)), S = Math.max(.35, g[1] / 4.98); this.gantry.scale.setScalar(S); this.gantry.position.set(g[0], 0, g[2]); this.gantry.rotation.y = Math.PI / 2 - az * Math.PI / 180 - .16;
    for (const [m, q] of this.twins) { m.updateMatrix(); m.updateMatrixWorld(true); q.matrixAutoUpdate = false; q.matrix.copy(m.matrix); q.matrixWorldNeedsUpdate = true; } this.glowM.value.copy(this.gantry.matrixWorld); { const h = this.hush.material.uniforms, d = far + 3.2, n = this.cam.near, q = this.cam.far; h.z.value = (q + n - 2 * q * n / d) / (q - n); h.a.value = .70 * k; h.b.value.set(L, W, T, H); this.hush.visible = k > .05; } this.U.uDim.value.set(B + mix(.25, .10, k), 1 / (this.h * this.st.renderer.getPixelRatio())); this._crowd(); this.st.lastA = null;
  }
  _aim(t) { const v = this.view, f = this.f, s = Math.sin(t * .16); v.az = this.az0 + 1.5 * s; v.el = f[3] + .35 * Math.sin(t * .11); v.D = f[0] * (1 + .008 * Math.sin(t * .13)); v.sx = f[1]; v.sy = f[2]; v.apply(this.cam); }

  // --- gecisler
  _next() { return (this.i + 1) % this.T.length; }
  _prepare() { // siradaki desen lambalar yanarken hazirlanir: arka planda derlenir, sonra bir kez bos ucgenle cizilir (Metal hatti o an kurulur)
    const pat = TEAMS[this._next()][4]; if (this.keep[pat]) return; const c = this.st.car, L = c.liv[1], n = PATTERNS.indexOf(pat), r = this.st.renderer, tm = r.toneMapping, rt = r.getRenderTarget(); if (!this.dot) { this.dot = new THREE.BufferGeometry(); for (const k in c.gPaint.attributes) this.dot.setAttribute(k, c.gPaint.attributes[k]); this.dot.setIndex(new THREE.BufferAttribute(new Uint32Array(3), 1)); }
    const mk = (m) => { m.defines.PAT = n; const o = new THREE.Mesh(this.dot, m); o.receiveShadow = true; o.frustumCulled = false; return o; }, K = (this.keep[pat] = [mk(paintMaterial(c.R, L)), mk(miniMaterial(c.R, L))]), wait = [];
    try { wait.push(r.compileAsync(K[0], this.cam, this.scene)); r.setRenderTarget(this.mirror.a); r.toneMapping = THREE.NoToneMapping; wait.push(r.compileAsync(K[1], this.cam, this.mirror.scene)); } catch {} r.setRenderTarget(rt); r.toneMapping = tm; Promise.all(wait).then(() => (this.warm = K), () => {});      // yansima programi kendi hedefine gore derlenir
  }
  _cut() { // sakin gecis: eski kare yeni karenin ustunde erir
    const r = this.st.renderer, w = this.st.canvas.width, h = this.st.canvas.height; if (!this.old || this.old.image.width !== w || this.old.image.height !== h) { this.old?.dispose(); this.old = new THREE.FramebufferTexture(w, h); this.old.colorSpace = THREE.NoColorSpace; } this.st.cur.render(); r.copyFramebufferToTexture(this.old);
    if (!this.veil) { this.veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, a: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float a; void main(){ gl_FragColor = vec4(texture2D(t, u).rgb, a); }' })); this.veil.frustumCulled = false; this.veil.renderOrder = 20; this.scene.add(this.veil); } this.veil.material.uniforms.t.value = this.old; this.veil.visible = true; this.veilT = 0;
  }
  _uncut() { if (this.veil) this.veil.visible = false; }
  _out() { const n = this._next(); this.st.post({ type: 'team', key: this.T[n].key }); if (this.calm) { this._cut(); this._wear(n); this.i = n; this.from = this.to = this.T[n]; this.mixK = 1; this.dirtyShadow = true; this.swapped = true; } else { this.from = this.T[this.i]; this.to = this.T[n]; this.mixK = 0; this.go = 0; this.swapped = false; } }

  update(dt) {
    const car = this.st.car, c = car.root, U = this.U; if (!dt && this.fresh) { this.clock = 0; } this.clock += dt; U.uT.value = this.clock; this.shown = true; const t0 = this.t; if (!(this.hold && this.t >= -1.2 && this.t < 0)) this.t += dt; else this.t = -1.2; if (this.t >= OUT + REST) this.t -= OUT + REST; if (this.hold && this.t >= 0 && this.t < OUT) this.t = -1.2;
    const t = this.t; if (!this.primed || (t0 < OUT + 1.5 && t >= OUT + 1.5)) { this.primed = true; this._prepare(); } if (t0 < OUT && t >= OUT) this._out(); const n = t < 0 || t >= OUT ? 0 : Math.min(5, Math.floor(t / LAMP) + 1); this.lamps = n; let red = 0; for (let i = 0; i < 5; i++) { const g = i < n ? 1 : 0, q = U.uLamp.value; q[i] += (g - q[i]) * (1 - Math.exp(-dt * (g ? 26 : 34))); red += q[i] / 5; } U.uRed.value = red;
    // araba: kalkis, sonra siradaki takim cebine
    let x = 0, spin = 0, pitch = 0; const u = t - OUT; if (!this.swapped || (this.go < 5)) { this.go += dt; }
    if (t >= OUT && !this.calm) { if (u < SWAP) { const q = Math.min(1, u / GO); x = 15 * Math.pow(q, 2.1); pitch = .016 * Math.sin(Math.min(1, q * 1.6) * Math.PI * .5); } else { if (!this.swapped) { this.swapped = true; this.i = this._next(); this._wear(this.i); this.px = -15; } const q = clamp((u - SWAP) / ROLL, 0, 1); x = -15 * Math.pow(1 - q, 2.3); const s = Math.max(0, u - SWAP - ROLL * .75); pitch = -.017 * smooth(.25, .85, q) * Math.exp(-s * 5.5) * Math.cos(s * 17); } }
    spin = (x - (this.px ?? 0)) / WHEEL; this.px = x; if (spin) car.spin(spin); car.R.uSpin.value = clamp(Math.abs(spin) / Math.max(dt, .004) / 60, 0, 1) * .8; c.position.x = x; c.position.y = Math.max(0, Math.abs(pitch) * .12); c.rotation.z = pitch; U.uCar.value = x; this.sU.go.value = this.go;
    this.busy = !(u >= 0 && u < SWAP + .1);      // cozunurluk yalniz araba degisirken inebilir
    // renkler
    if (this.mixK < 1) this.mixK = Math.min(1, this.mixK + dt / FADE); const k = ease.inOut(this.mixK), A = this.from, Z = this.to, P = U.cP.value.lerpColors(A.primary, Z.primary, k); U.cS.value.lerpColors(A.secondary, Z.secondary, k); U.cA.value.lerpColors(A.accent, Z.accent, k);
    U.deep.value.lerpColors(INK, P, .15); U.hue.value.lerpColors(INK, P, .44).lerp(tint, .20); const lit = U.uBox.value, ia = this.T.indexOf(A), iz = this.T.indexOf(Z); for (let i = 0; i < 11; i++) lit[i] = .30 + .70 * Math.max(i === ia ? 1 - k : 0, i === iz ? k : 0);
    this.rim.color.copy(P).lerp(white, .18).multiplyScalar(1).lerp(RED, red * .45); this.rim.intensity = 3.4 + red * 1.6; this.dressK !== k || this.dressT !== Z ? (this.cast.dress(hexes(U)), (this.dressK = k), (this.dressT = Z)) : 0;
    if (this.veil?.visible) { this.veilT += dt; const q = this.veilT / FADE; this.veil.material.uniforms.a.value = 1 - ease.inOut(Math.min(1, q)); if (q >= 1) this.veil.visible = false; }
    this._aim(this.clock); const su = this.sky.material.uniforms; su.iP.value.copy(this.cam.projectionMatrixInverse); su.iV.value.copy(this.cam.matrixWorld);
    this.cast.car.x = clamp(x, -9, 6); if (u >= 0 && u < 1.3) for (const p of this.cast.list) { p.eye.set(this.cast.car.x, .6, 0); p.p.look(p.eye); p.next = 1.5; } this.cast.update(dt, this.cam); return true;
  }
  render() {
    const W = this.warm; if (W) { this.scene.add(W[0]); this.mirror.scene.add(W[1]); } this._draw(); if (W) { this.scene.remove(W[0]); this.mirror.scene.remove(W[1]); this.warm = null; }
  }
  _draw() {
    const r = this.st.renderer, c = this.st.car, sh = this.key.shadow; if (this.dirtyShadow || c.dirtyT !== this.i) { // temas ve golge arabanin durdugu yerde bir kez cizilir, sonra onunla kayar
      c.dirtyT = this.i; const x = c.root.position.x, p = c.root.rotation.z; c.root.position.x = 0; c.root.rotation.z = 0; c.follow(); this.contact.update(); r.shadowMap.needsUpdate = true; sh.updateMatrices(this.key); this.shadow0.copy(sh.matrix); c.root.position.x = x; c.root.rotation.z = p; this.dirtyShadow = false; this.reShadow = true; }
    if (this.reShadow) { const x = c.root.position.x; c.root.position.x = 0; c.root.updateMatrixWorld(true); r.shadowMap.needsUpdate = true; r.render(this.scene, this.cam); this.shadow0.copy(sh.matrix); r.shadowMap.needsUpdate = false; c.root.position.x = x; c.root.updateMatrixWorld(true); this.reShadow = false; }
    sh.matrix.copy(this.shadow0).multiply(this.shift.makeTranslation(-c.root.position.x, 0, 0)); c.follow(); this.mirror.update(this.cam); r.render(this.scene, this.cam);
  }
}
const tint = new THREE.Color('#5a78c8'), white = new THREE.Color('#ffffff');
const hexes = (U) => ({ primary: '#' + U.cP.value.getHexString(), secondary: '#' + U.cS.value.getHexString(), accent: '#' + U.cA.value.getHexString() });
