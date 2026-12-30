// Lobi: gece pit yolu. Garajlar yan yana, kamera kaldirimda durur; yana kaydirinca bir garaj ileri yurur.
// Her garaj takiminin halini gosterir: guclu takimda kupalar ve parlak isik, zayifta yarim inik kepenk ve sehpada tekerleksiz araba.
// Isik hesapla: tavandaki lambalar ve acik kapidan dokulen isik shader'da, golge haritasi yok.
import * as THREE from 'three';
import { Contact, sun, CONTACT_GLSL, clamp, smooth } from './kit.js';
import { Build } from './world.js';
import { Actor, Feet } from './folk.js';
import { studioEnv } from './env.js';
import { fonts } from './paint.js';

const M = 5.1, W = 4.5, H = 2.75, D = 5.2, N = 14;      // garaj araligi, kapi eni ve boyu, oda derinligi, en cok garaj
// kamera: garaja gore yeri, bakisi. on: kisi sana gelince durdugu yer; kapi: beklerken durdugu yer
const EYE = [-2.9, 1.5, 6.2], YAW = 33 * Math.PI / 180, DOOR = [-.9, 1.3];
const KIND = {
  mine: { lit: 1.12, door: 0, spot: [-2.0, 3.68], far: 'idle_tablet', near: 'idle_tablet', turn: 14, phase: 4 },
  strong: { lit: 1.25, door: 0, spot: [.85, 2.35], home: [.85, 2.35], far: 'arms_crossed', near: 'arms_crossed', turn: -22, cups: 1, phase: 5 },
  mid: { lit: 1, door: 0, spot: [-2.25, 3.55], far: 'wave', near: 'talk', turn: 24, phase: 3 },
  weak: { lit: .62, door: .40, spot: [-.98, 3.95], far: 'worry', near: 'talk', turn: -10, phase: 1, stand: 1, car: [.25, -2.35, -84, .27], without: ['wheel', 'frontWing'] },
  empty: { lit: .95, door: .46 }, locked: { lit: 0, door: 1 }, wall: { lit: 0, door: 1 },
};
const CAR = [.55, -1.7, -78, 0];
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const NOISE = 'float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }';
const LIST = `uniform vec4 gW[${N}], gB[${N}], gF[${N}], gC[${N}]; uniform vec4 gP[${N}];`;      // duvar+isik, kusak+kapi, zemin, dolap; arabanin yeri (x, z, aci, golge)
// tavandaki uc lamba sirasi: noktadan en yakin yerine bakilir
const LAMPS = `float lamps(vec3 p, vec3 n){ float s = 0.; for (int k = 0; k < 3; k++) { vec3 d = vec3(clamp(p.x, -1.75, 1.75), ${(H - .07).toFixed(2)}, -.7 - 1.7 * float(k)) - p; float r = dot(d, d); s += max(dot(n, d) / sqrt(r) * .86 + .14, 0.) / (.75 + r); } return s; }`;
const lum = (c) => .2126 * c.r + .7152 * c.g + .0722 * c.b;

export class Pit {
  constructor(st) {
    this.st = st; const s = this.scene = new THREE.Scene(), r = st.renderer; this.cam = new THREE.PerspectiveCamera(50, 1, .1, 80); this.list = []; this.t = 0; this.v = 0; this.goal = 0; this.inset = {}; this.cars = []; this.hosts = []; this.first = true;
    this.key = new THREE.DirectionalLight('#fff4e0', 1.75); this.key.position.set(-1.4, 4.6, 5); s.add(this.key, this.key.target); this.rim = new THREE.DirectionalLight('#dfeaff', 1.1); this.rim.position.set(2.5, 3.2, -4); s.add(this.rim); s.add(new THREE.HemisphereLight('#aebfca', '#3b4044', .55));
    this.contact = new Contact(r, 6.6, 3.6, 384); const V4 = () => Array.from({ length: N }, () => new THREE.Vector4());
    this.U = { gW: { value: V4() }, gB: { value: V4() }, gF: { value: V4() }, gC: { value: V4() }, gP: { value: V4() }, uN: { value: 0 }, tS: { value: null }, tC: { value: this.contact.tex }, uC: { value: this.contact.size } };
    this._sky(); this._arch(); this._ground(); this._signs(); this.feet = new Feet(6); this.feet.mesh.renderOrder = -1; s.add(this.feet.mesh);
    s.environment = studioEnv(r, { top: '#2a343a', bot: '#1d2224', k: .92, strips: 3, yaw: -78 * Math.PI / 180 }); this.loading = fonts().then(() => { this._paintSigns(); st.wake(3); });
  }
  _sky() { const m = this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uH: { value: .3 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: `varying vec2 u; uniform float uH; ${NOISE} void main(){ float k = pow(clamp((1. - u.y) / uH, 0., 1.), 1.7); vec3 c = mix(vec3(.0060, .0160, .0252), vec3(.0610, .1070, .1220), k); c += (h21(gl_FragCoord.xy) - .5) * .0016; gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }` })); m.frustumCulled = false; m.renderOrder = -10; this.scene.add(m); }
  // tek modul: oda, cephe, dolaplar. tur: 0 duz, 1 duvar, 2 kusak, 3 dolap, 4 lamba, 5 tavan, 6 zemin, 7 cephe boyasi, 8 celik
  _arch() {
    const b = new Build(), P = (w, h, x, y, z, rx, ry, kind, c = '#ffffff') => b.add(new THREE.PlaneGeometry(w, h), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)), c, kind), q = Math.PI / 2, X = W / 2 + .1, B = .86;
    for (const [y, h, k] of [[B / 2, B, 2], [B + (H + .1 - B) / 2, H + .1 - B, 1]]) { P(X * 2, h, 0, y, -D, 0, 0, k); P(D, h, -X, y, -D / 2, 0, q, k); P(D, h, X, y, -D / 2, 0, -q, k); } P(X * 2, D, 0, H + .04, -D / 2, q, 0, 5, '#c9ced0'); P(X * 2, D, 0, .003, -D / 2, -q, 0, 6);
    for (const z of [-.7, -2.4, -4.1]) b.box(0, H - .035, z, W - .9, .04, .11, '#fff6e2', { kind: 4 }); for (let n = 0; n < 4; n++) b.box(-1.55 + n * .66, .45, -D + .26, .62, .88, .5, n % 2 ? '#23292c' : '#ffffff', { kind: n % 2 ? 0 : 3 });
    for (const k of [-1, 1]) { b.box(k * (W / 2 + (M - W) / 4), H / 2, -.16, (M - W) / 2, H, .32, '#626c70', { kind: 7 }); b.box(k * (W / 2 + .02), H / 2, .012, .05, H, .06, '#aab3b9', { kind: 8 }); } b.box(0, H + .49, -.16, M, .98, .32, '#626c70', { kind: 7 }); b.box(0, H + 1.02, .08, M, .09, .75, '#c4ccd1', { kind: 8 }); b.box(0, H + .50, .012, W - .42, .70, .05, '#9ea8ae', { kind: 8 }); b.box(0, H + .01, .05, W + .1, .10, .14, '#9ea8ae', { kind: 8 });
    this.geo = b.geometry(); this.mat = this._archMat(); this.arch = this._many(this.geo, this.mat);
    // kepenk: ustten iner, dilimleri shader'da
    this.shut = this._many(new THREE.PlaneGeometry(W, 1).translate(0, -.5, -.05), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.U, vertexShader: `attribute float gi; ${LIST} varying vec3 l; varying float g; varying float dn; void main(){ g = gi; int i = int(gi + .5); dn = gB[i].w * ${H.toFixed(2)}; l = vec3(position.x, ${H.toFixed(2)} + position.y * dn, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(l + vec3((gi - 1.) * ${M.toFixed(1)}, 0., 0.), 1.); }`,
      fragmentShader: `varying vec3 l; varying float g; varying float dn; ${LIST} void main(){ if (dn < .02) discard; int i = int(g + .5); float y = (l.y - (${H.toFixed(2)} - dn)) / .13, f = fract(y); float n = mix(-.75, .95, smoothstep(.0, .85, f)); float gap = smoothstep(.10, .0, f) + smoothstep(.92, 1., f); vec3 c = vec3(.50, .53, .54) * (.58 + .36 * n); c *= 1. - .62 * clamp(gap, 0., 1.); if (y < .55) c = vec3(.30, .32, .34); if (!gl_FrontFacing) c *= .35 + gW[i].w * .7; c *= .62 + .24 * (1. - l.y / ${H.toFixed(2)}) + .22 * gW[i].w; gl_FragColor = vec4(c, 1.);${END} }` }));
    // kupalar ve sehpa: yalniz onlari olan garajda
    { const c = new Build(), G = new THREE.LatheGeometry([[0, 0], [.13, 0], [.13, .05], [.035, .09], [.03, .20], [.09, .26], [.15, .40], [.16, .56], [.14, .56], [.12, .40], [0, .30]].map((v) => new THREE.Vector2(...v)), 20); G.computeVertexNormals(); for (let n = 0; n < 3; n++) { const k = n === 1 ? 1.25 : 1; c.add(G, new THREE.Matrix4().makeScale(k, k, k).setPosition(-1.55 + n * .66, .89, -D + .30), '#e9c25a', 9); } this.cups = this._many(c.geometry(), this.mat, 0); }
    { const c = new Build(); for (const [dx, dz] of [[-.05, -3.75], [.45, -1.55]]) { c.box(dx, .30, dz, 1.15, .07, .16, '#c8462e'); for (const k of [-1, 1]) for (const m of [-1, 1]) c.add(new THREE.CylinderGeometry(.022, .022, .33, 8), new THREE.Matrix4().makeRotationX(m * .28).setPosition(dx + k * .46, .15, dz + m * .10), '#c8462e', 0); } this.stands = this._many(c.geometry(), this.mat, 0); }
  }
  _many(geo, mat, n = N) { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('gi', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1)); g.instanceCount = n; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m); return m; }
  _archMat() {
    return new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: `attribute vec4 tint; attribute float gi; varying vec4 c0; varying vec3 n, l, w; varying float g; void main(){ c0 = tint; n = normal; l = position; g = gi; w = l + vec3((gi - 1.) * ${M.toFixed(1)}, 0., 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec4 c0; varying vec3 n, l, w; varying float g; ${LIST} uniform sampler2D tC; uniform vec4 uC; ${NOISE}${CONTACT_GLSL}${LAMPS}
      void main(){ int i = int(g + .5); float k = c0.a, lit = gW[i].w; vec3 N = normalize(n), c, V = normalize(w - cameraPosition);
        if (k > 6.5 && k < 8.5) { float up = l.y / ${(H + 1).toFixed(2)}; vec3 a = c0.rgb; if (k > 7.5) { float e = max(dot(reflect(V, N), normalize(vec3(.2, .7, .6))), 0.); a *= .55 + 1.3 * pow(e, 3.) + .5 * max(N.y, 0.); } float glow = lit * exp(-max(l.z, 0.) * .8) * smoothstep(1., .0, up) * .22; c = a * (.25 + .17 * N.z + .32 * max(N.y, 0.) + glow) * (1. + (ns(l.xy * vec2(9., 3.)) - .5) * .05); if (abs(N.x) > .5 && l.z < .0) c += a * lit * .55 * smoothstep(-.4, .0, l.z); }
        else if (k > 3.5 && k < 4.5) c = c0.rgb * lit * 1.5;
        else { vec3 a = k > 8.5 ? c0.rgb : k > 5.5 ? gF[i].rgb : k > 4.5 ? c0.rgb : k > 2.5 ? gC[i].rgb * c0.rgb : k > 1.5 ? gB[i].rgb : k > .5 ? gW[i].rgb : c0.rgb;
          vec3 q = l - vec3(0., 0., 0.); float e = lamps(q, N) * 2.25; float X = ${(W / 2 + .1).toFixed(2)}, ax = X - abs(l.x), az = l.z + ${D.toFixed(1)}, ao = 1.; if (k < 2.6 && k > .4) { ao = 1. - .34 * exp(-l.y * 5.); ao *= 1. - .22 * exp(-(abs(N.x) > .5 ? az : ax) * 4.); } if (k > 4.5 && k < 5.5) e = .34 + .9 * exp(-min(min(abs(l.z + .7), abs(l.z + 2.4)), abs(l.z + 4.1)) * 3.2) * smoothstep(2.6, 1.6, abs(l.x));
          if (k > 5.5 && k < 6.5) { ao = (1. - .3 * exp(-ax * 4.)) * (1. - .3 * exp(-az * 4.)); vec4 P = gP[i]; vec2 d = l.xz - P.xy; float ca = cos(P.z), sa = sin(P.z); vec2 t = touch(tC, uC, vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca)); ao *= 1. - clamp(t.r * 1.1 + t.g * .3, 0., .88) * P.w; }
          c = a * (e * ao * lit + .035); if (k > 8.5) { float s = max(dot(reflect(V, N), normalize(vec3(-.1, .9, .5))), 0.); c = a * (.22 + 1.6 * pow(s, 6.) + .5 * max(N.y, 0.)) * lit; }
          if (k > 5.5 && k < 6.5) { vec3 R = reflect(V, vec3(0., 1., 0.)); float t = (${(H - .06).toFixed(2)} - l.y) / max(R.y, .02); vec3 h = l + R * t; float s = 0.; for (int j = 0; j < 3; j++) s += smoothstep(.34, .04, abs(h.z + .7 + 1.7 * float(j))); s *= smoothstep(2.2, 1.6, abs(h.x)); float F = .05 + .55 * pow(1. - max(-V.y, 0.), 5.); c += vec3(1., .96, .86) * s * F * lit * 1.4; float tw = (-${D.toFixed(1)} - l.z) / min(R.z, -.02); vec3 hw = l + R * tw; if (hw.y < ${H.toFixed(2)}) c += gW[i].rgb * F * lit * .5; } }
        gl_FragColor = vec4(c, 1.);${END} }` });
  }
  // asfalt: kapilardan dokulen isik ve islak parlaklik; cizgiler her garajin onunde
  _ground() {
    const m = this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: `varying vec3 w; ${LIST} uniform float uN; uniform sampler2D tC; uniform vec4 uC; ${NOISE}${CONTACT_GLSL}
      vec2 aw; float box(vec2 p, vec2 c, vec2 h){ vec2 d = smoothstep(-aw, aw, h - abs(p - c)); return d.x * d.y; }      // kenar yumusatmasi dunya olcusunden: garaj sinirinda ek yeri cikmaz
      void main(){ vec2 p = w.xz; aw = fwidth(p) * .75 + 1e-5; float gi = floor(p.x / ${M.toFixed(1)} + .5), lx = p.x - gi * ${M.toFixed(1)}; vec3 V = normalize(w - cameraPosition), R = vec3(V.x, -V.y, V.z);
        float far = smoothstep(.004, .03, max(aw.x, aw.y)), grain = mix(ns(p * 95.) * .55 + ns(p * 210.) * .45, .5, far), broad = ns(p * vec2(.9, .7)); vec3 a = vec3(.040, .044, .046) * (.70 + .46 * grain + .14 * broad); a = mix(a, vec3(.60, .62, .60), max(max(box(p, vec2(p.x, 1.02), vec2(9., .055)), box(vec2(lx, p.y), vec2(0., 3.95), vec2(2.25, .05))), max(box(vec2(lx, p.y), vec2(-2.2, 2.5), vec2(.05, 1.45)), box(vec2(lx, p.y), vec2(2.2, 2.5), vec2(.05, 1.45)))) * (.80 + .2 * ns(p * 14.)));
        vec3 L = vec3(.075, .085, .095), S = vec3(0.); float F = .035 + .50 * pow(1. - max(-V.y, 0.), 4.5);
        for (int o = -1; o <= 1; o++) { float j = gi + float(o) + 1.; if (j < -.5 || j > uN) continue; int i = int(j + .5); float lit = gW[i].w * (1. - gB[i].w * .9), top = ${H.toFixed(2)} * (1. - gB[i].w), x0 = (j - 1.) * ${M.toFixed(1)}; if (lit < .01) continue;
          float dx = max(abs(p.x - x0) - 1.5, 0.); vec3 warm = mix(vec3(1., .93, .80), gW[i].rgb * 1.6, .16); L += warm * lit * 2.1 * exp(-dx * .95) / (1. + p.y * p.y * .22 + p.y * .25);
          if (R.z < -.001) { float t = -p.y / R.z; vec2 h = vec2(p.x + R.x * t - x0, R.y * t); float b = .06 + t * .11 + grain * .10; float in1 = smoothstep(${(W / 2).toFixed(2)} + b, ${(W / 2).toFixed(2)} - b, abs(h.x)) * smoothstep(top + b, top - b, h.y); vec3 c = mix(gW[i].rgb, vec3(1., .95, .84), .30 + .55 * smoothstep(1.2, 2.6, h.y)); S += c * in1 * lit; } }
        vec4 P = gP[clamp(int(gi + 1.5), 0, ${N - 1})]; vec2 d = vec2(lx, p.y) - P.xy; float ca = cos(P.z), sa = sin(P.z); vec2 tc = touch(tC, uC, vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca)); float sh = 1. - clamp(tc.r * 1.1 + tc.g * .3, 0., .9) * P.w;
        vec3 c = a * L * 5.2 * sh + S * F * .95 * sh; c *= 1. - .55 * smoothstep(5., 11., p.y); gl_FragColor = vec4(c, 1.);${END} }` })); m.scale.set(M * (N + 4), 1, 16); m.position.set(M * (N / 2 - 2), 0, 0); m.frustumCulled = false; m.renderOrder = -4; this.scene.add(m);
  }
  _signs() {
    const cv = this.cv = document.createElement('canvas'); cv.width = 1024; cv.height = 150 * N; const t = this.tex = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.U.tS.value = t;
    this.sign = this._many(new THREE.PlaneGeometry(W - .5, .60).translate(0, H + .50, .042), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: `attribute float gi; ${LIST} varying vec2 u; varying float g; void main(){ g = gi; u = vec2(uv.x, 1. - (gi + 1. - uv.y) / ${N}.); gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3((gi - 1.) * ${M.toFixed(1)}, 0., 0.), 1.); }`, fragmentShader: `varying vec2 u; varying float g; ${LIST} uniform sampler2D tS; void main(){ int i = int(g + .5); vec3 c = texture2D(tS, u).rgb * (.34 + .52 * gW[i].w); gl_FragColor = vec4(c, 1.);${END} }` }));
  }
  _paintSigns() {
    const g = this.cv.getContext('2d'), h = 150; g.fillStyle = '#2a3135'; g.fillRect(0, 0, 1024, h * N); g.textAlign = 'center'; g.textBaseline = 'middle';
    this.list.forEach((q, i) => { const y = (i + 1) * h, [bg, fg] = this._ink(q); g.fillStyle = bg; g.fillRect(0, y, 1024, h); if (!q.sign) return; g.fillStyle = fg; let px = 116; g.font = `${px}px PWStencil, "Arial Narrow", sans-serif`; const w = g.measureText(q.sign).width; if (w > 940) { px *= 940 / w; g.font = `${px}px PWStencil, "Arial Narrow", sans-serif`; } g.fillText(q.sign, 512, y + h / 2 + px * .06); }); this.tex.needsUpdate = true;
  }
  // tabela: takimin koyu rengi zemin, yazi ikinci renk okunuyorsa o, yoksa beyaz
  _ink(q) { if (!q.primary) return ['#3a4449', '#d3dadd']; const a = new THREE.Color(q.primary), b = new THREE.Color(q.secondary), con = (x, y) => { const l = lum(x), k = lum(y); return (Math.max(l, k) + .05) / (Math.min(l, k) + .05); }, white = new THREE.Color('#fff'), dark = lum(a) < .22 ? a : lum(b) < .1 ? b : a, col = dark === a && con(a, b) > 4.2 ? b : white; return ['#' + dark.clone().multiplyScalar(dark === a ? .82 : 1.15).getHexString(), '#' + col.getHexString()]; }

  // {type:'pit', garages:[{key, sign, kind, primary, secondary, accent, pattern, number, parts, sponsors, person}], at, calm}
  pit(m) {
    if (m.calm !== undefined) this.calm = !!m.calm; if (m.garages) this._fill(m.garages.slice(0, N - 2)); if (m.at !== undefined) this.go(m.at, this.first || m.jump); this.st.wake(3);
  }
  _fill(L) {
    const key = JSON.stringify(L); if (key === this._key) return; this._key = key; this.list = L; const U = this.U, set = (v, c, w, k = 1) => { const q = new THREE.Color(c).multiplyScalar(k); v.set(q.r, q.g, q.b, w); }; U.uN.value = L.length + 1;
    for (let i = 0; i < N; i++) { const q = L[i - 1], k = KIND[q?.kind] || KIND.wall, p = q?.primary || '#8f9ba0', dark = new THREE.Color(p).multiplyScalar(.30); set(U.gW.value[i], '#' + new THREE.Color(p).lerp(new THREE.Color('#8a8f92'), .10).getHexString(), k.lit, 1.02); const s = q?.secondary ? new THREE.Color(q.secondary) : new THREE.Color('#5b656a'); set(U.gB.value[i], lum(s) > .5 && lum(new THREE.Color(p)) < .12 ? dark : s, k.door, .85); set(U.gF.value[i], '#' + dark.clone().lerp(new THREE.Color('#2b3033'), .35).getHexString(), 0, 1.15); set(U.gC.value[i], q?.secondary || '#4b555a', 0, .8); const c = k.car || CAR, has = q && q.primary && !['empty', 'locked'].includes(q.kind); U.gP.value[i].set(c[0], c[1], c[2] * Math.PI / 180, has ? (c[3] ? .55 : 1) : 0); }
    const pick = (mesh, f) => { const I = L.map((q, i) => (f(KIND[q.kind] || {}) ? i + 1 : -1)).filter((i) => i > 0), a = mesh.geometry.attributes.gi; I.forEach((v, k) => a.setX(k, v)); a.needsUpdate = true; mesh.geometry.instanceCount = I.length; mesh.visible = I.length > 0; }; pick(this.cups, (k) => k.cups); pick(this.stands, (k) => k.stand); for (const o of [this.arch, this.shut, this.sign]) o.geometry.instanceCount = L.length + 2;
    this._paintSigns(); this._cars(); this._people();
  }
  _cars() {
    const L = this.list, tok = (this.ctok = (this.ctok || 0) + 1); for (const c of this.cars) if (c) c.root.visible = false; const base = this.st.car, order = L.map((q, i) => i).filter((i) => L[i].primary && !['empty', 'locked'].includes(L[i].kind)).sort((a, b) => Math.abs(a - this.goal) - Math.abs(b - this.goal)); let first = true;
    // her kareye bir araba: acilista takilmasin
    const next = () => { if (this.ctok !== tok) return; const i = order.shift(); if (i === undefined) { this.carsIn = true; this._shown(); return; } const q = L[i], k = KIND[q.kind], c = (this.cars[i] ||= base.sibling()), P = k.car || CAR; c.without = k.without || []; const f = k.phase || 3; const w = q.paint || q; c.apply({ colors: { primary: w.primary, secondary: w.secondary, accent: w.accent }, pattern: w.pattern, number: q.number ?? '', tyre: 'medium', helmet: { base: q.primary, accent: q.accent }, sponsors: q.sponsors || {}, parts: q.parts || { frontWing: f, floor: f, sidepod: f, rearWing: f, suspension: f, powerUnit: f } }); c.root.position.set(i * M + P[0], P[3], P[1]); c.root.rotation.y = P[2] * Math.PI / 180; c.root.updateMatrixWorld(true); c.bones(); if (!c.root.parent) this.scene.add(c.root); c.root.visible = true; if (first) { first = false; if (!this.baked) { this.baked = true; c.R && this.contact.scene.add(c.blob); c.blob.matrix.identity(); c.blob.matrixWorldNeedsUpdate = true; this.bake = true; } } this.st.wake(3); setTimeout(next, 16); };
    next();
  }
  // insanlar yakindan uzaga sirayla yuklenir
  async _people() {
    const L = this.list, tok = (this.ptok = (this.ptok || 0) + 1), want = L.map((q) => q.person || null); this.hosts.forEach((h, i) => { if (h && h.id !== want[i]) { this.scene.remove(h.a.p.object); h.a.p.dispose(); this.hosts[i] = null; } }); const order = L.map((q, i) => i).filter((i) => want[i] && Math.abs(i - this.goal) < 3).sort((a, b) => Math.abs(a - this.goal) - Math.abs(b - this.goal) || a - b);
    for (const i of order) {
      const q = L[i], k = KIND[q.kind] || KIND.mid; if (!this.hosts[i]) { let p = null; try { p = await this.st.folk.make(want[i]); } catch (e) { this.st.post({ type: 'error', message: 'insan: ' + (e && e.message || e) }); } if (!p) continue; if (this.ptok !== tok) { p.dispose(); return; } const a = new Actor(p, 'host', { x: 0, z: 0 }); this.hosts[i] = { id: want[i], a, i, pos: null, yaw: 0, clip: '' }; p.update(.016); try { await this.st.renderer.compileAsync(p.object, this.cam, this.scene); } catch {} if (this.ptok !== tok) return; this.scene.add(p.object); }
      const h = this.hosts[i]; h.k = k; h.a.p.dress({ primary: q.primary || '#5E6064', secondary: q.secondary || '#C9CBCD', accent: q.accent || '#fff' }); h.pos = null; if (!this.peopleIn) { this.peopleIn = true; this._shown(); } this.st.wake(3);
    }
    this.peopleIn = true; this._shown();
  }
  _shown() { if (this.told || !this.carsIn || !this.peopleIn) return; this.told = true; setTimeout(() => this.st.post({ type: 'pit', shown: true, at: this.goal }), 120); }
  // kapidaki yer ve sana gelince durdugu yer; yaklasinca yuruyerek gelir
  _host(h, dt) {
    const o = h.a.p.object, near = Math.abs(this.goal - h.i) < .5 && Math.abs(this.t - h.i) < .8, far = this.w > this.h, vis = h.i - this.t < (far ? 3.4 : 1.75) && h.i - this.t > (far ? -1.5 : -1.15); o.visible = vis; const k = h.k, S = near ? k.spot : (k.home || DOOR), x = h.i * M + S[0], z = S[1]; if (!vis || !h.pos || this.calm) { h.pos = [x, z]; h.go = false; } if (!vis) { h.clip = ''; h.yaw = null; return; }
    const dx = x - h.pos[0], dz = z - h.pos[1], d = Math.hypot(dx, dz), c = this.cam.position; let to;
    if (d > .06) { const v = Math.min(d, 1.75 * dt); h.pos[0] += dx / d * v; h.pos[1] += dz / d * v; to = Math.atan2(dx, dz); this._clip(h, 'walk', .2, 1.75 * h.a.p.moves.walk?.s / Math.max(.2, h.a.p.stride)); } else { to = Math.atan2(c.x - h.pos[0], c.z - h.pos[1]) + (near ? k.turn : 12) * Math.PI / 180; this._clip(h, near ? k.near : k.far, .35, 1); }
    if (h.yaw === null || h.yaw === undefined) h.yaw = to; let e = to - h.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); h.yaw += e * (1 - Math.exp(-dt * 7)); o.position.set(h.pos[0], 0, h.pos[1]); o.rotation.y = h.yaw; h.a.w = { x: h.pos[0], z: h.pos[1] };
    if (d <= .06 && (h.look = (h.look || 0) - dt) <= 0) { h.see = !h.see || Math.random() < .55; h.look = h.see ? 2.4 + Math.random() * 3 : .9 + Math.random() * 1.2; h.a.p.look(h.see ? c : null); } if (d > .06) h.a.p.look(null); h.a.p.update(dt || .001);
  }
  _clip(h, n, fade, speed) { const p = h.a.p; if (!p.clips.includes(n)) n = 'idle_a'; if (h.clip === n) return; const cold = h.clip === ''; h.clip = n; const once = n === 'talk'; p.play(n, { fade: cold ? 0 : fade, speed: Number.isFinite(speed) ? speed : 1, loop: !once }); if (n === 'talk') p.talk(null); }

  // --- yurumek
  go(i, jump) { i = clamp(Math.round(i), 0, Math.max(0, this.list.length - 1)); const was = this.goal; this.goal = i; if (jump || this.calm) { this.t = i; this.v = 0; this.first = false; } if (was !== i && this._key) this._people(); if (was !== i || this.first) this.st.post({ type: 'pit', at: i }); this.first = false; this.st.wake(3); }
  grab(x, y, t) { this.held = { x, t0: this.t, last: x, lt: t, v: 0 }; } 
  move(x, y, t) { const h = this.held; if (!h) return; const k = this.w / this.h > 1 ? 1.05 : .74, dt = Math.max(8, t - h.lt); h.v = h.v * .6 - (x - h.last) * k / dt * 1000 * .4; h.last = x; h.lt = t; const n = this.list.length - 1; let q = h.t0 - (x - h.x) * k; if (q < 0) q *= .25; if (q > n) q = n + (q - n) * .25; this.t = q; this.v = 0; this.moved = true; this.st.wake(); }
  release() { const h = this.held; this.held = null; if (!h || !this.moved) return; this.moved = false; const from = Math.round(h.t0), way = this.t - from + h.v * .16, to = Math.abs(way) < .16 ? from : Math.abs(way) > 1.25 ? Math.round(this.t + h.v * .16) : from + Math.sign(way); this.v = h.v; this.go(to); }
  tap(x) { const edge = this.w / this.h > 1 ? .55 : .36; if (x > edge && this.goal < this.list.length - 1) { this.go(this.goal + 1); return true; } if (x < -.86 && this.goal > 0) { this.go(this.goal - 1); return true; } return false; }
  config(m) { if (m.insets) { this.inset = m.insets; this._lens(); } } car_() {}
  enter() { this.st.wake(3); } leave() {} recolor() {}
  resize(w, h) { this.w = w; this.h = h; this._lens(); }
  // ufuk ve odak ekrana gore: dik ekranda sahne ustte, yatikta sagda
  _lens() { if (!this.w) return; const { w, h } = this, i = this.inset, wide = w / h > 1; if (wide) { this.f = h * .98; this.cy = h * .53; this.cx = w * ((i.left || 0) + (1 - (i.left || 0)) * .50); } else { const k = Math.min(w, h * .56); this.f = k * .981; this.cy = h * .35; this.cx = w * .5; } this.sky.material.uniforms.uH.value = this.cy / h; this.st.wake(3); }
  _place() { const c = this.cam, n = .1, { w, h, f, cx, cy } = this; c.projectionMatrix.makePerspective(-cx / f * n, (w - cx) / f * n, cy / f * n, -(h - cy) / f * n, n, 70, c.coordinateSystem); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); const bob = this.calm ? 0 : Math.sin(this.t * Math.PI * 5) * .012 * Math.min(1, Math.abs(this.v)); c.position.set(this.t * M + EYE[0], EYE[1] + bob, EYE[2]); c.up.set(0, 1, 0); c.lookAt(c.position.x + Math.sin(YAW), c.position.y, c.position.z - Math.cos(YAW)); c.updateMatrixWorld(); }
  update(dt) {
    let live = !!this.held; if (!this.held) { const d = this.goal - this.t; if (Math.abs(d) > .0006 || Math.abs(this.v) > .004) { const w = Math.abs(d) > 1.2 ? 4.2 : 5.4; this.v += (d * w * w - 2 * .98 * w * this.v) * dt; this.v = clamp(this.v, -3.4, 3.4); this.t += this.v * dt; live = true; } else { this.t = this.goal; this.v = 0; } }
    this._place(); const seen = this.hosts.filter(Boolean); for (const h of seen) if (h.k) this._host(h, dt); const on = seen.filter((h) => h.pos && h.a.p.object.visible); if (on.length) this.feet.update(on.map((h) => h.a)); else this.feet.mesh.visible = false; this.cars.forEach((c, i) => { if (c && this.list[i]) c.root.visible = !!this.list[i].primary && !['empty', 'locked'].includes(this.list[i].kind) && i - this.t < (this.w > this.h ? 4.5 : 2.3) && i - this.t > (this.w > this.h ? -1.7 : -.95); }); this.alive = on.length > 0 && !this.calm; return live;
  }
  render() { const r = this.st.renderer; if (this.bake) { this.bake = false; this.contact.update(); } r.render(this.scene, this.cam); }
  anchors() { return { at: this.goal, x: +(this.cx / this.w).toFixed(3) }; }
}
