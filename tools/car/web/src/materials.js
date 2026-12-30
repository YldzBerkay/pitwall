// Malzemeler. Boya tek shader: govde konumundan (rest) hesaplanan livery deseni,
// karbon dokusu ve panel cizgileri; kenarlar her cozunurlukte keskin.
import * as THREE from 'three';

export const PATTERNS = ['sweep', 'split', 'stripe', 'block', 'fade', 'chevron', 'wave', 'dazzle'];
const SALT = (typeof window !== 'undefined' && window.__PW_SALT) || '1.';      // yalniz derleme suresi olcumu icin
export const TYRES = { soft: '#F0342B', medium: '#FFC81E', hard: '#F4F4F2', inter: '#2EB85C', wet: '#2C7BEA' };

export const U = {
  uP: { value: new THREE.Color('#0B5FD9') }, uS: { value: new THREE.Color('#ffffff') }, uA: { value: new THREE.Color('#FF7A1A') },
  uPattern: { value: 0 }, uSweepX: { value: 99 }, uSweepI: { value: 0 }, uTread: { value: 0 }, uSpin: { value: 0 }, uWet: { value: 0 }, uLift: { value: 0 },
  uHB: { value: new THREE.Color('#ffffff') }, uHA: { value: new THREE.Color('#FF7A1A') },
};

const COMMON = /* glsl */`
varying vec3 vRest; varying vec3 vRestN; varying vec3 vBake;
uniform vec3 uP, uS, uA, uHB, uHA; uniform float uLift, uPattern, uSweepX, uSweepI, uTread, uSpin, uWet;
float aa(float d){ float w = fwidth(d) * .75 + 1e-5; return smoothstep(-w, w, d); }
float line(float d, float hw){ float w = fwidth(d) * .75 + 1e-5; return smoothstep(hw + w, hw - w, abs(d)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// 2x2 dimi karbon: donus = (parlaklik, egim)
vec3 twill(vec3 p, vec3 n){
  vec3 a = abs(n); vec2 q = a.y > a.x && a.y > a.z ? p.xz : (a.z > a.x ? p.xy : p.zy);
  q *= 175.; float fw = max(fwidth(q.x), fwidth(q.y));
  float fade = 1. - smoothstep(.28, .85, fw);
  vec2 c = floor(q); vec2 f = fract(q) - .5; float over = step(1.5, mod(c.x + c.y, 4.)); over = mod(c.x - c.y, 4.) < 1.5 ? 1. : 0.;
  float t = over > .5 ? f.x : f.y;
  return vec3(mix(.5, over * .55 + .25 * (1. - 4. * t * t) + .1, fade), (over > .5 ? vec2(t, 0.) : vec2(0., t)) * fade);
}
`;

const LIVERY = /* glsl */`
// p: x ileri, y yukari, z yana. zone: 0 govde 1 taban 2 yan kutu 3 on kanat 4 arka kanat 5 motor kapagi 6 susp 7 kapak 8 halo 9 ayna
// w: (birincil, ikincil, vurgu, karbon)
vec4 mixw(vec4 a, vec4 b, float t){ return mix(a, b, clamp(t, 0., 1.)); }
vec4 livery(vec3 p, vec3 n, float zone){
  const vec4 P = vec4(1,0,0,0), S = vec4(0,1,0,0), A = vec4(0,0,1,0), K = vec4(0,0,0,1);
  float az = abs(p.z), x = p.x, y = p.y; const int pat = PAT; vec4 w = P;
  bool body = zone < .5 || (zone > 1.5 && zone < 2.5) || (zone > 4.6 && zone < 5.5);
  if (body) {
    
#if PAT == 0
    {            // sweep: alttan kalkan kavis
      float h = .30 + .36 * smoothstep(1.9, -.2, x) + .42 * smoothstep(-.1, -1.7, x) - .9 * pow(max(0., x - 1.2) / 1.5, 1.5) - .30 * az * step(1.2, x);
      if (zone > 1.5 && zone < 2.5) h = .30 + .62 * smoothstep(.66, .40, x + (y - .6) * .6); float d = h - y; w = mixw(w, S, aa(d)); w = mixw(w, A, line(d - .012, .016));
    }
#elif PAT == 1
    {     // split: on birincil, arka ikincil, egik dikis
      float d = -.42 + (y - .55) * .95 - x; w = mixw(w, S, aa(d)); w = mixw(w, A, line(d + .035, .022));
      float d2 = x - 2.18 - .25 * az; w = mixw(w, S, aa(d2)); w = mixw(w, A, line(d2 + .03, .014));
    }
#elif PAT == 2
    {     // stripe: burundan yuzgece iki serit
      float e = mix(.052, .10, smoothstep(2.4, .9, x)); float d = az - e;
      float top = zone > 1.5 && zone < 2.5 ? 0. : 1.;
      w = mixw(w, S, top * aa(-d)); w = mixw(w, A, top * line(d - .016, .008));
      float b = y - mix(.40, .30, smoothstep(.8, -1.5, x)) ; w = mixw(w, S, aa(-(b - .02 * sin(x * 2.)))); w = mixw(w, A, line(b - .02 * sin(x * 2.) - .012, .010));
    }
#elif PAT == 3
    {     // block: buyuk duz alanlar
      float d = max(x - .95, -.15 - x) ; w = mixw(w, S, aa(-(d - (y - .5) * .0)) * step(.5, abs(zone - 5.)) );
      d = x + .15 - (y - .5) * .55; w = zone > 1.5 ? mixw(P, S, aa(d)) : mixw(P, S, aa(min(d, 1.02 + (y - .5) * .55 - x)));
      w = mixw(w, A, zone > 1.5 ? line(d + .045, .030) : max(line(d + .045, .030), line(1.02 + (y - .5) * .55 - x + .045, .030)));
      float t = x - 2.30; w = mixw(w, A, aa(t));
    }
#elif PAT == 4
    {     // fade: noktali gecis
      float g = smoothstep(.75, -1.25, x + (y - .5) * .35); vec2 q = vec2(x, y + az * .55) * 26.; q.x += .5 * mod(floor(q.y), 2.);
      vec2 f = fract(q) - .5; float r = g * .78; float dd = r - length(f); w = mixw(w, S, aa(dd) * step(.03, g)); w = mixw(w, S, smoothstep(.86, 1., g));
      float d = x - 2.22 - .3 * az; w = mixw(w, A, aa(d)); float l = y - .60 - .10 * smoothstep(1., -.6, x); w = mixw(w, A, line(l, .006) * step(zone, .5));
    }
#elif PAT == 5
    {     // chevron: one bakan uc ok
      float u = x + abs(y - .50) * .95 + (zone < .5 ? az * 1.0 : 0.);
      float d = -.30 - u; w = mixw(w, S, aa(d)); w = mixw(w, A, line(d + .075, .035)); w = mixw(w, S, line(d + .19, .028)); w = mixw(w, S, line(d + .275, .016));
      float d2 = x - 2.05 + az * 1.1; w = mixw(w, S, aa(d2)); w = mixw(w, A, line(d2 + .05, .020));
    }
#elif PAT == 6
    {     // wave
      float h = .47 + .11 * sin(x * 2.3 + .4) + .18 * smoothstep(.4, -1.6, x); float d = h - y; w = mixw(w, S, aa(d));
      w = mixw(w, A, line(d - .035 - .02 * sin(x * 2.3), .020)); w = mixw(w, S, line(d + .045, .010));
    }
#else
    {                   // dazzle: kirik ucgenler
      vec2 q = vec2(x * 2.1 + y * 1.2, y * 3.2 - x * .7 + az); vec2 c = floor(q), f = fract(q); float k = hash(c); float d = (k > .5 ? f.x - f.y : f.x + f.y - 1.);
      float s = aa(d) * step(.25, k); w = mixw(w, S, s * smoothstep(1.7, 1.2, x)); w = mixw(w, A, step(.86, hash(c + 7.)) * (1. - aa(d)) * smoothstep(1.2, .8, x));
    }
#endif
    // yan kutunun alti ve govde tabani ciplak karbon
    if (zone > 1.5 && zone < 2.5) {
      float cb = mix(.300, .215, smoothstep(.5, -.9, x)) + .07 * smoothstep(.45, .75, x); float under = aa(cb - y); under = max(under, aa(-n.y - .62) * step(y, .56));
      w = mixw(w, K, under); 
    } else if (zone < .5) {
      float cb = mix(.10, .335, smoothstep(1.15, .85, x) ) - .4 * smoothstep(1.6, 2.4, x); w = mixw(w, K, aa(cb - y) * step(x, 1.3)); w = mixw(w, K, aa(-n.y - .80) );
    } else if (zone > 4.6) { w = mixw(w, K, aa(-1.52 - x - (y - .4) * .5) * step(y, .56)); }
  } else if (zone < 1.5) { w = P; }
  else if (zone < 3.3) { w = pat == 0 || pat == 5 ? P : S; float lip = p.y - .06; w = mixw(w, A, aa(p.y - .235 + (2.3 - x) * .0) * step(.7, az) * (pat == 3 ? 1. : 0.)); w = mixw(w, A, line(x - 2.36 + (y - .15) * .7, .014) * step(.74, az)); }
  else if (zone < 3.8) { w = pat == 2 || pat == 3 || pat == 4 ? P : S; float d = az - .66; w = mixw(w, A, aa(d)); }
  else if (zone < 4.3) { w = pat == 0 || pat == 1 || pat == 5 ? S : P; if (az > .47) { w = pat == 1 ? S : P; float d = y - .905 - (x + 1.95) * .25; w = mixw(w, A, aa(d)); w = mixw(w, S, line(d + .035, .012)); w = mixw(w, K, aa(.565 - y)); } }
  else if (zone < 4.8) { w = pat == 0 || pat == 3 || pat == 5 ? P : (pat == 1 ? S : P); }
  else if (zone < 6.5) { w = P; }
  else if (zone < 7.5) { w = pat == 1 || pat == 4 ? S : P; }
  else if (zone < 8.5) { w = K; }
  else { w = pat == 2 || pat == 5 ? A : (pat == 0 ? A : S); }
  return w;
}
// panel dikisleri: ince koyu cizgiler
float seams(vec3 p, float zone){
  float s = 0., az = abs(p.z);
  if (zone < .5) { s = max(s, line(p.x - 1.33 - .02 * az, .0022)); s = max(s, line(p.x - 2.40, .0018)); }
  else if (zone > 4.6 && zone < 5.5) { s = max(s, line(p.x + .235 + (p.y - .8) * .25, .0022)); s = max(s, line(p.x + 1.32, .0020) * step(p.y, .74)); }
  else if (zone > 1.5 && zone < 2.5) { s = max(s, line(p.x - .36 + (p.y - .6) * .3, .0020) * step(.36, az)); s = max(s, line(p.x + .98, .0020)); }
  return s;
}
`;

function patchBase(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = clamp(gl_FragColor.rgb * ' + SALT + ', 0., 40.); if (!(gl_FragColor.r >= 0. && gl_FragColor.g >= 0. && gl_FragColor.b >= 0.)) gl_FragColor.rgb = vec3(0.);');
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aRest; attribute vec3 aBake; varying vec3 vRest; varying vec3 vRestN; varying vec3 vBake;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = aRest; vRestN = normal; vBake = aBake;`);
}
// pisirilmis golge: hem dolayli isigi hem yansimayi kisar
const AO = `#include <aomap_fragment>
{ float ao = mix(vBake.r, 1., uLift); float aoD = mix(.22, 1., ao); reflectedLight.indirectDiffuse *= aoD; float nv = saturate(dot(normal, normalize(vViewPosition)));
  float so = saturate(pow(nv + ao, exp2(-16. * roughnessFactor - 1.)) - 1. + ao); so = mix(so, 1., .06); reflectedLight.indirectSpecular *= so; clearcoatSpecularIndirect *= so * so; reflectedLight.directDiffuse *= mix(.55, 1., ao); reflectedLight.directSpecular *= mix(.3, 1., ao); }`;
const AO_STD = AO.replace('clearcoatSpecularIndirect *= so * so; ', '');

const WEAVE_N = `vec3 tw = twill(vRest, vRestN); normal = normalize(normal + (dFdx(vViewPosition) * 0.) + (vec3(tw.y, tw.z, 0.) * .20) * pwK);`;

// Verilen konumlarda desenin rengini GPU'dan okur (sponsor murekkebi secimi icin)
export function probeLivery(renderer, pts) {
  const n = pts.length, rt = new THREE.WebGLRenderTarget(n, 1), P = new Float32Array(n * 4), N = new Float32Array(n * 4);
  pts.forEach((p, i) => { P.set([...p.p, p.zone], i * 4); N.set([...p.n, 0], i * 4); });
  const tx = (a) => { const t = new THREE.DataTexture(a, n, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }; const a = tx(P), b = tx(N);
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, a: { value: a }, b: { value: b }, n: { value: n } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D a, b; ${COMMON.replace(/varying[^;]+;/g, '').replace(/fwidth\(d\) \* \.75/g, '0.')} #define PAT ${U.uPattern.value | 0}
${LIVERY} void main(){ vec4 p = texture2D(a, u); vec3 n = texture2D(b, u).xyz; vec4 w = livery(p.xyz, n, p.w); gl_FragColor = vec4(uP * w.x + uS * w.y + uA * w.z + vec3(.02) * w.w, 1.); }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); const old = renderer.getRenderTarget(), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera());
  const out = new Uint8Array(n * 4); renderer.readRenderTargetPixels(rt, 0, 0, n, 1, out); renderer.setRenderTarget(old); renderer.toneMapping = tm; rt.dispose(); a.dispose(); b.dispose(); m.dispose(); q.geometry.dispose(); return out;
}

// Yansima gecisi: tek kucuk shader (boyali / boyasiz). Hem derleme hem cizim ucuz kalir.
export function miniMaterials() {
  const V = 'attribute vec3 aRest; attribute vec3 aBake; varying vec3 vRest; varying vec3 vRestN; varying vec3 vBake; varying vec3 vN; void main(){ vRest = aRest; vRestN = normal; vBake = aBake; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const mk = (p) => new THREE.ShaderMaterial({ defines: p ? { PAINT: 1, PAT: 0 } : {}, uniforms: { ...U, col: { value: new THREE.Color() } }, vertexShader: V, fragmentShader: `varying vec3 vN; uniform vec3 col; ${COMMON} \n#ifdef PAINT\n${LIVERY}\n#endif\n void main(){ vec3 c = col;\n#ifdef PAINT\n vec4 w = livery(vRest, normalize(vRestN), vBake.g * 16.); c = uP * w.x + uS * w.y + uA * w.z + vec3(.02) * w.w;\n#endif\n float h = normalize(vN).y; gl_FragColor = vec4(c * (.45 + .65 * smoothstep(-.6, .9, h)) * mix(.25, 1., vBake.r) * ${SALT}, 1.); }` });
  return { paint: mk(true), flat: mk(false) };
}

export function makeMaterials() {
  const M = {};
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const paint = phys({ defines: { STANDARD: '', PHYSICAL: '', PAT: 0 }, color: 0xffffff, roughness: .46, metalness: 0, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1 });
  paint.onBeforeCompile = (sh) => {
    patchBase(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + LIVERY)
      .replace('#include <color_fragment>', `float zone = vBake.g * 16.; vec4 lw = livery(vRest, normalize(vRestN), zone); float pwK = lw.w; vec3 twc = twill(vRest, vRestN);
vec3 carbonC = vec3(.012, .0125, .0145) + vec3(.017, .0175, .019) * twc.x;
diffuseColor.rgb = uP * lw.x + uS * lw.y + uA * lw.z + carbonC * lw.w; float sm = seams(vRest, zone); diffuseColor.rgb *= 1. - .72 * sm;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(roughness, .42, pwK);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize(normal + vec3(twc.y, twc.z, 0.) * .22 * pwK);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n material.clearcoat *= mix(1., .55, pwK) * (1. - .8 * sm);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float d = vRest.x - uSweepX; float g = exp(-d * d * 60.); totalEmissiveRadiance += (vec3(1., .95, .85) * .55 + diffuseColor.rgb * .8) * g * uSweepI; }`)
      .replace('#include <aomap_fragment>', AO);
  };
  M.Paint = paint;

  const carbon = phys({ color: 0x0c0c0e, roughness: .44, metalness: 0, clearcoat: .38, clearcoatRoughness: .20 });
  carbon.onBeforeCompile = (sh) => {
    patchBase(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
 float flr = 1. - smoothstep(.2, .6, abs(vBake.g * 16. - 1.)); flr *= smoothstep(.3, .8, vRestN.y); material.clearcoat *= 1. - .85 * flr; material.roughness = mix(material.roughness, .72, flr); material.specularF90 *= 1. - .75 * flr;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON)
      .replace('#include <color_fragment>', `vec3 twc = twill(vRest, vRestN); diffuseColor.rgb = vec3(.012, .0125, .0145) + vec3(.017, .0175, .019) * twc.x;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize(normal + vec3(twc.y, twc.z, 0.) * .22);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float d = vRest.x - uSweepX; float g = exp(-d * d * 60.); totalEmissiveRadiance += vec3(1., .95, .85) * .35 * g * uSweepI; }`)
      .replace('#include <aomap_fragment>', AO);
  };
  M.Carbon = carbon;

  const std = (name, o, frag = '', extra = {}) => {
    const m = new THREE.MeshStandardMaterial(o);
    m.onBeforeCompile = (sh) => {
      patchBase(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + frag)
        .replace('#include <aomap_fragment>', AO_STD);
      if (extra.rough) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + extra.rough);
      if (extra.normal) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + extra.normal);
    };
    m.customProgramCacheKey = () => (frag || extra.rough || extra.normal ? name : 'taban'); m.name = name; M[name] = m; return m;
  };
  std('Metal', { color: 0x9a9da3, roughness: .30, metalness: 1 });
  std('Dark', { color: 0x050506, roughness: .85, metalness: 0, side: THREE.DoubleSide });
  // lastik: vRest burada tekerlek yerel konumu; z ekseni dingil
  std('Rubber', { color: 0x0d0d0f, roughness: .62, metalness: 0 }, `
float rr = length(vRest.xy), tread = smoothstep(.366, .379, rr); diffuseColor.rgb = mix(vec3(.0115, .012, .0135), vec3(.0225, .024, .0275), tread);
float ang = atan(vRest.y, vRest.x), gz = abs(vRest.z);
float grv = 0.; if (uTread > .5) { float k = uTread > 1.5 ? 1. : .72; float c = fract(ang * 36. / 6.28318 + gz * 5.) - .5; grv = max(line(gz - .030, .006 * k), line(gz - .085, .0055 * k)); grv = max(grv, smoothstep(.16 * k + .03, .16 * k, abs(c)) * step(.034, gz)); grv *= tread * (1. - uSpin); }
diffuseColor.rgb *= 1. - .85 * grv; diffuseColor.rgb *= 1. + .10 * (hash(floor(vec2(ang * 200., gz * 300.))) - .5) * tread;`,
  { rough: 'roughnessFactor = mix(.50, .80, tread) - uWet * .25;' });
  std('Rim', { color: 0x6b6f78, roughness: .38, metalness: .7 });
  std('Helmet', { color: 0xffffff, roughness: .16, metalness: 0 }, `
{ vec3 h = vRest - vec3(.215, .762, 0.); float az = abs(h.z); float d1 = h.y - .055 - h.x * .35; float top = line(az - .030, .0085); float sw = aa(-(h.y + .015 + h.x * .55 + .02 * sin(h.x * 20.)));
 vec3 c = uHB; c = mix(c, uHA, sw); c = mix(c, mix(uHA, vec3(.02), .75), line(h.y + .015 + h.x * .55 + .02 * sin(h.x * 20.) - .012, .006)); c = mix(c, uHA, top * step(.05, h.y)); c = mix(c, vec3(.02), aa(-h.y - .118)); diffuseColor.rgb = c; }`);
  std('Visor', { color: 0x4f7f92, roughness: .07, metalness: 1 });
  std('Suit', { color: 0xffffff, roughness: .85, metalness: 0 });
  std('Headrest', { color: 0x141416, roughness: .7, metalness: 0 });
  std('TyreBand', { color: TYRES.soft, roughness: .55 });
  std('Accent', { color: '#FF7A1A', roughness: .3, metalness: .5 });
  std('Light', { color: 0x200202, emissive: 0xff0a04, emissiveIntensity: 1.15, roughness: .4 });
  std('Screen', { color: 0x02080a, emissive: 0x37e0c8, emissiveIntensity: .9, roughness: .3 });
  return M;
}
