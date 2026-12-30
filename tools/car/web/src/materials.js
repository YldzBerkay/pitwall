// Malzemeler. Araba uc cizimdir: boya + karbon, geri kalan her sey (palet), reklamlar.
// Hareketli parcalar kemik matrisleriyle nokta shader'inda oynar; ayni yama golge, temas ve yansima gecislerinde de calisir.
import * as THREE from 'three';
import { PATTERNS, COMMON, TWILL, LIVERY } from './livery.js';
import { XS, RS } from './dims.js';
export { PATTERNS };

const SALT = (typeof window !== 'undefined' && window.__PW_SALT) || '1.';      // yalniz derleme suresi olcumu icin
export const TYRES = { soft: '#F0342B', medium: '#FFC81E', hard: '#F4F4F2', inter: '#2EB85C', wet: '#2C7BEA' };
export const BONES = 17;

// her arabanin kendi hareket ve gosterim degerleri
export function rigUniforms(scale) {
  return {
    uB: { value: Array.from({ length: BONES }, () => new THREE.Matrix4()) }, uQ: { value: scale },
    uSweepX: { value: 99 }, uSweepI: { value: 0 }, uTread: { value: 0 }, uSpin: { value: 0 }, uWet: { value: 0 }, uLift: { value: 0 },
    uHB: { value: new THREE.Color('#ffffff') }, uHA: { value: new THREE.Color('#FF7A1A') },
    uPalA: { value: PALETTE.map((q) => new THREE.Vector4(...new THREE.Color(q[1]).toArray(), q[2])) }, uPalB: { value: PALETTE.map((q) => new THREE.Vector4(q[3], q[4] || 0, 0, 0)) },
  };
}
// her takimin renkleri (baslik sahnesinde iki takim ayni anda gorunur)
export const liveryUniforms = () => ({ uP: { value: new THREE.Color('#0B5FD9') }, uS: { value: new THREE.Color('#ffffff') }, uA: { value: new THREE.Color('#FF7A1A') }, uCut: { value: new THREE.Vector2(-99, 99) } });

// ad, renk, puruz, metal, isima -- sira pack.mjs'teki MATS ile ayni
const PALETTE = [
  ['Paint', '#808080', .46, 0], ['Carbon', '#1c1c20', .44, 0], ['Metal', '#9a9da3', .30, 1], ['Dark', '#050506', .85, 0], ['Rubber', '#0d0d0f', .62, 0], ['Rim', '#6b6f78', .38, .7], ['Helmet', '#ffffff', .16, 0],
  ['Visor', '#4f7f92', .07, 1], ['Suit', '#ffffff', .85, 0], ['Headrest', '#141416', .7, 0], ['TyreBand', '#F0342B', .55, 0], ['Accent', '#FF7A1A', .3, .5], ['Light', '#ff0a04', .4, 0, 1.15], ['Screen', '#37e0c8', .3, 0, .9],
];
export const MI = Object.fromEntries(PALETTE.map((q, i) => [q[0], i]));

const BONE_DECL = `attribute float aBone; uniform mat4 uB[${BONES}]; uniform float uQ;`;
const BONE_POS = `vec3 rest = position * uQ; mat4 bM = uB[int(aBone + .5)]; vec3 transformed = (bM * vec4(rest, 1.)).xyz;
if (aBone > 8.5 && aBone < 12.5) { float sq = smoothstep(.085, -.004, transformed.y); transformed.z += sign(transformed.z - bM[3].z) * sq * sq * .011; transformed.y = max(transformed.y, .0008 + .004 * (1. - sq)); }`;
function boned(sh, U, decl = '', body = '') {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${BONE_DECL}\n${decl}`)
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = mat3(uB[int(aBone + .5)]) * objectNormal;')
    .replace('#include <begin_vertex>', `${BONE_POS}\n${body}`);
}

const VARY = 'varying vec3 vRest; varying vec3 vRestN; varying vec3 vBake; varying float vMat;';
const VERT = 'vRest = rest; vRestN = normal; vBake = aBake.rgb; vMat = aMat;';
const GUARD = `#include <opaque_fragment>\n gl_FragColor.rgb = clamp(gl_FragColor.rgb * ${SALT}, 0., 40.); if (!(gl_FragColor.r >= 0. && gl_FragColor.g >= 0. && gl_FragColor.b >= 0.)) gl_FragColor.rgb = vec3(0.);`;
// pisirilmis golge: hem dolayli isigi hem yansimayi kisar
const AO = (cc) => `#include <aomap_fragment>
{ float ao = mix(vBake.r, 1., uLift); reflectedLight.indirectDiffuse *= mix(.22, 1., ao); float nv = saturate(dot(normal, normalize(vViewPosition)));
  float so = saturate(pow(nv + ao, exp2(-16. * roughnessFactor - 1.)) - 1. + ao); so = mix(so, 1., .06); reflectedLight.indirectSpecular *= so; ${cc ? 'clearcoatSpecularIndirect *= so * so;' : ''} reflectedLight.directDiffuse *= mix(.55, 1., ao); reflectedLight.directSpecular *= mix(.3, 1., ao); }`;
const SWEEP = (body) => `#include <emissivemap_fragment>\n{ float d = vRest.x - uSweepX; totalEmissiveRadiance += (${body}) * exp(-d * d * 60.) * uSweepI; }`;

export function paintMaterial(R, L) {
  const m = new THREE.MeshPhysicalMaterial({ defines: { STANDARD: '', PHYSICAL: '', PAT: 0 }, color: 0xffffff, roughness: .46, metalness: 0, clearcoat: 1, clearcoatRoughness: .07 });
  m.onBeforeCompile = (sh) => {
    boned(sh, { ...R, ...L }, `attribute float aMat; attribute vec4 aBake; ${VARY}`, VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${VARY}\nuniform vec3 uP, uS, uA; uniform vec2 uCut; uniform float uLift, uSweepX, uSweepI;\n${COMMON}${TWILL}${LIVERY}`)
      .replace('#include <color_fragment>', `if (vRest.x < uCut.x || vRest.x > uCut.y) discard;
float zone = vBake.g * 16.; float crb = step(.5, vMat); vec3 lp = vec3(vRest.x * ${(1 / XS).toFixed(5)}, vRest.yz); vec4 lw = livery(lp, normalize(vRestN), zone); lw = mix(lw, vec4(0., 0., 0., 1.), crb); float pwK = lw.w; vec3 twc = twill(vRest, vRestN);
vec3 carbonC = vec3(.012, .0125, .0145) + vec3(.017, .0175, .019) * twc.x; float sm = seams(lp, zone) * (1. - crb);
float flr = crb * (1. - smoothstep(.2, .6, abs(zone - 1.))) * smoothstep(.3, .8, vRestN.y);
diffuseColor.rgb = uP * lw.x + uS * lw.y + uA * lw.z + carbonC * lw.w; diffuseColor.rgb *= 1. - .72 * sm;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, .43, pwK), .72, flr);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + vec3(twc.y, twc.z, 0.) * .22 * pwK);')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
 material.clearcoat *= mix(mix(1., .55, pwK), .38, crb) * (1. - .8 * sm) * (1. - .85 * flr); material.clearcoatRoughness = mix(material.clearcoatRoughness, .20, crb); material.specularF90 *= 1. - .75 * flr;`)
      .replace('#include <emissivemap_fragment>', SWEEP('vec3(1., .95, .85) * .5 + diffuseColor.rgb * .8'))
      .replace('#include <aomap_fragment>', AO(true)).replace('#include <opaque_fragment>', GUARD);
  };
  m.name = 'Boya'; return m;
}

// lastik, jant, metal, kask, vizor...: renk ve yuzey degerleri paletten; lastik ve kask kendi desenini cizer
export function baseMaterial(R) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    boned(sh, R, `attribute float aMat; attribute vec4 aBake; ${VARY} varying vec4 vPA; varying vec2 vPB; uniform vec4 uPalA[${PALETTE.length}], uPalB[${PALETTE.length}];`, `${VERT} vPA = uPalA[int(aMat + .5)]; vPB = uPalB[int(aMat + .5)].xy;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${VARY} varying vec4 vPA; varying vec2 vPB; uniform vec3 uHB, uHA; uniform float uLift, uTread, uSpin, uWet, uSweepX, uSweepI;\n${COMMON}`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = vPA.rgb * (1. - step(.01, vPB.y) * .9); float rgh = vPA.a;
if (abs(vMat - ${MI.Rubber}.) < .5) { float rr = length(vRest.xy) * ${(1 / RS).toFixed(5)}, tread = smoothstep(.366, .379, rr); diffuseColor.rgb = mix(vec3(.0115, .012, .0135), vec3(.0225, .024, .0275), tread); float ang = atan(vRest.y, vRest.x), gz = abs(vRest.z), grv = 0.;
  if (uTread > .5) { float k = uTread > 1.5 ? 1. : .72; float c = fract(ang * 36. / 6.28318 + gz * 5.) - .5; grv = max(line(gz - .030, .006 * k), line(gz - .085, .0055 * k)); grv = max(grv, smoothstep(.16 * k + .03, .16 * k, abs(c)) * step(.034, gz)); grv *= tread * (1. - uSpin); }
  diffuseColor.rgb *= (1. - .85 * grv) * (1. + .10 * (hash(floor(vec2(ang * 200., gz * 300.))) - .5) * tread); rgh = mix(.50, .80, tread) - uWet * .25; }
else if (abs(vMat - ${MI.TyreBand}.) < .5) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.014), uSpin * step(length(vRest.xy), ${(.34 * RS).toFixed(4)})); }      // hizda yaylar bulanik halkaya birakir
else if (abs(vMat - ${MI.Helmet}.) < .5) { vec3 h = (vRest - vec3(${(.215 * XS).toFixed(4)}, .748, 0.)) / .9; float az = abs(h.z), sw = h.y + .015 + h.x * .55 + .02 * sin(h.x * 20.); vec3 c = mix(uHB, uHA, aa(-sw)); c = mix(c, mix(uHA, vec3(.02), .75), line(sw - .012, .006)); c = mix(c, uHA, line(az - .030, .0085) * step(.05, h.y)); c = mix(c, vec3(.02), aa(-h.y - .118)); diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPB.x;')
      .replace('#include <emissivemap_fragment>', `${SWEEP('vec3(1., .95, .85) * .25')}\n totalEmissiveRadiance += vPA.rgb * vPB.y;`)
      .replace('#include <aomap_fragment>', AO(false)).replace('#include <opaque_fragment>', GUARD);
  };
  m.name = 'Palet'; return m;
}

export function decalMaterial(R, map) {
  const m = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: .30, envMapIntensity: .75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  m.onBeforeCompile = (sh) => boned(sh, R); m.name = 'Reklam'; return m;
}
export function depthMaterial(R) { const m = new THREE.MeshDepthMaterial(); m.side = THREE.DoubleSide; m.onBeforeCompile = (sh) => boned(sh, R); m.name = 'Golge'; return m; }

// Alttan bakan temas gecisi: yere yakinlik kirmiziya, degme yesile
export function contactMaterial(R) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, uniforms: R || {}, defines: R ? { BONED: 1 } : {},
    vertexShader: `#ifdef BONED\n${BONE_DECL}\n#else\nuniform float uQ;\n#endif\n varying float y; void main(){\n#ifdef BONED\n${BONE_POS}\n#else\n vec3 transformed = position * uQ;\n#endif\n vec4 w = modelMatrix * vec4(transformed, 1.); y = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: 'varying float y; void main(){ float k = clamp(1. - y / .75, 0., 1.); gl_FragColor = vec4(k * k, k > .93 ? 1. : 0., 0., 1.); }' });
}

// Yansima: tek kucuk shader. Sonuc karekok kodlu RGBA8.
export function miniMaterial(R, L) {
  const m = new THREE.ShaderMaterial({ defines: { PAT: 0 }, uniforms: { ...R, ...L }, side: THREE.DoubleSide,
    vertexShader: `${BONE_DECL} attribute float aMat; attribute vec4 aBake; ${VARY} varying vec3 vN; varying vec4 vC; uniform vec4 uPalA[${PALETTE.length}], uPalB[${PALETTE.length}]; void main(){ ${BONE_POS} ${VERT} vN = normalize(mat3(modelMatrix) * mat3(bM) * normal); int i = int(aMat + .5); vC = vec4(uPalA[i].rgb, uPalB[i].y); gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.); }`,
    fragmentShader: `${VARY} varying vec3 vN; varying vec4 vC; uniform vec3 uP, uS, uA; ${COMMON}${LIVERY} void main(){ vec3 c = vC.rgb; if (vMat < .5) { vec4 w = livery(vec3(vRest.x * ${(1 / XS).toFixed(5)}, vRest.yz), normalize(vRestN), vBake.g * 16.); c = uP * w.x + uS * w.y + uA * w.z + vec3(.02) * w.w; }
 float h = normalize(vN).y; c *= (.45 + .65 * smoothstep(-.6, .9, h)) * mix(.25, 1., vBake.r) * ${SALT}; c += vC.rgb * vC.a; gl_FragColor = vec4(sqrt(clamp(c, 0., 1.)), 1.); }` });
  m.name = 'Ayna'; return m;
}

// Hareketsiz esyalar (garaj, pit yolu): palet + pisirilmis isik, ortam haritasi yalniz yansima icin
export function propsMaterials(scale, pal, { gain = 1.12, lift = .10 } = {}) {
  const U = { uQ: { value: scale }, uPal: { value: pal.map((q) => new THREE.Vector4(...new THREE.Color(q.c).toArray(), q.r)) }, uPm: { value: pal.map((q) => new THREE.Vector2(q.m || 0, q.e || 0)) }, uGain: { value: new THREE.Vector2(gain, lift) } }, n = pal.length;
  const DECL = `attribute float aMat; attribute vec4 aBake; uniform float uQ; uniform vec4 uPal[${n}]; uniform vec2 uPm[${n}]; varying vec3 vL; varying vec4 vPA; varying vec2 vPB;`, BODY = 'int i = int(aMat + .5); vPA = uPal[i]; vPB = uPm[i]; vL = aBake.rgb * aBake.rgb * 4.;';
  const mirror = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `${DECL} void main(){ ${BODY} gl_Position = projectionMatrix * modelViewMatrix * vec4(position * uQ, 1.); }`, fragmentShader: 'varying vec3 vL; varying vec4 vPA; varying vec2 vPB; uniform vec2 uGain; void main(){ gl_FragColor = vec4(sqrt(clamp(vPA.rgb * (vL * uGain.x + uGain.y) + vPA.rgb * vPB.y, 0., 1.)), 1.); }' });
  mirror.name = 'EsyaAyna';
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${DECL}`).replace('#include <begin_vertex>', `vec3 transformed = position * uQ; ${BODY}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec4 vPA; varying vec2 vPB; uniform vec2 uGain;').replace('#include <color_fragment>', 'diffuseColor.rgb = vPA.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPA.a;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPB.x;')
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular = vec3(0.); reflectedLight.indirectDiffuse = diffuseColor.rgb * (1. - metalnessFactor * .6) * (vL * uGain.x + uGain.y); reflectedLight.indirectSpecular *= clamp(dot(vL, vec3(.33)), .1, 1.) * .8; totalEmissiveRadiance += vPA.rgb * vPB.y;');
  };
  m.name = 'Esya'; return { main: m, mirror, U };
}

// Verilen konumlarda desenin rengini GPU'dan okur (sponsor murekkebi secimi icin). Tek program butun desenleri bilir:
// takim degisince yeni shader derlenmez, kare atlamaz.
const PROBE_N = 256; let probe = null;
function makeProbe() {
  const tx = () => { const t = new THREE.DataTexture(new Float32Array(PROBE_N * 4), PROBE_N, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }, a = tx(), b = tx(), any = LIVERY.replace('const int pat = PAT;', 'int pat = uPat;').replace(/#if PAT == (\d+)/g, 'if (uPat == $1) {').replace(/#elif PAT == (\d+)/g, '} else if (uPat == $1) {').replace(/#else/g, '} else {').replace(/#endif/g, '}');
  const u = { uP: { value: new THREE.Color() }, uS: { value: new THREE.Color() }, uA: { value: new THREE.Color() }, uPat: { value: 0 }, a: { value: a }, b: { value: b } }, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D a, b; uniform vec3 uP, uS, uA; uniform int uPat; ${COMMON.replace(/fwidth\(d\) \* \.75/g, '0.')}${any} void main(){ vec4 p = texture2D(a, u); vec4 w = livery(p.xyz, texture2D(b, u).xyz, p.w); gl_FragColor = vec4(uP * w.x + uS * w.y + uA * w.z + vec3(.02) * w.w, 1.); }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); return { u, a, b, s, cam: new THREE.Camera(), rt: new THREE.WebGLRenderTarget(PROBE_N, 1, { depthBuffer: false }), out: new Uint8Array(PROBE_N * 4) };
}
export function probeLivery(renderer, L, pat, pts) {
  const K = (probe ||= makeProbe()), n = Math.min(PROBE_N, pts.length), P = K.a.image.data, N = K.b.image.data; for (let i = 0; i < n; i++) { const p = pts[i]; P.set([p[0] / XS, p[1], p[2], p[6]], i * 4); N.set([p[3], p[4], p[5], 0], i * 4); } K.a.needsUpdate = K.b.needsUpdate = true; for (const k of ['uP', 'uS', 'uA']) K.u[k].value.copy(L[k].value); K.u.uPat.value = pat;
  const old = renderer.getRenderTarget(), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(K.rt); renderer.render(K.s, K.cam); renderer.readRenderTargetPixels(K.rt, 0, 0, n, 1, K.out); renderer.setRenderTarget(old); renderer.toneMapping = tm; return K.out;
}
