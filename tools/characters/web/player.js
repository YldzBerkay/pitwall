// The live character: one shared skeleton, any body, outfit and hair on it, any motion. Everything is put together on the device.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { Rig, sample, flat } from './motion.js';
import { Stage, enter, grip, rest, span, standing, ease, value as num1 } from './act.js';
import { PROPS, confetti } from './props.js';
import { bare, below, leggings, naked, sock, strip, thigh } from './corap.js';
import { follow } from './etek.js';
import { gunzipSync } from './lib/fflate.js';
import { edgeOf, fade, join, over, tuck } from './alt.js';
import { open, shape } from './parca.js';
import { partsOf, DRESSES, LEGS } from './boya.js';
import { figureOf, snug } from './beden.js';
import { above, shoesOn, without } from './ayakkabi.js';
import { teamCloth, teamColours, WHITE } from './takim.js';

const KEY = { from: new THREE.Vector3(-1.3, 1.4, 1.8), power: 2.864, color: new THREE.Color(1, 0.93, 0.85) };
const num = (keys, t, S, q) => num1(keys.map((k) => [k[0], k[1][q], k[2]]), t, S);
const MORE = [0.5361, 0.7307, 0.9218, 0.3619, 0.527, 0.689, -0.2018, -0.406, -0.6061, 0.5079, 0.6583, 0.8063, 0.3796, 0.535, 0.6876, -0.3958, -0.647, -0.8936, 0.2487, 0.3741, 0.4969, -0.0313, -0.2045, -0.3743, 0.1477, 0.1321, 0.117]; // what the still pictures add for the deepest skin, as in probeOf()
const CLOSE = 0.3; // seconds from one motion to the next
const STAND = 0.4; // seconds a new character stands as in the still picture: that long the app fades one into the other, and two different poses would show through each other

// The key light is a wide disc: its shadow gets a soft edge from samples spread over a disc, turned from pixel to pixel. Six samples say first whether there is an edge at all: most places are all light or all shadow, and what they save goes into many samples where the edge is (few would be seen as grain)
THREE.ShaderChunk.shadowmap_pars_fragment = '#ifndef TAPS\n#define TAPS 28\n#endif\n' + THREE.ShaderChunk.shadowmap_pars_fragment.replace('#if defined( SHADOWMAP_TYPE_PCF )', `#if defined( SHADOWMAP_TYPE_PCF )
      float turn = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ); shadow = 0.;
      for ( int i = 0; i < 6; i ++ ) { float r = ( i == 5 ? .45 : .97 ) * shadowRadius / shadowMapSize.x, a = float( i ) * 1.2566371 + turn; shadow += texture2DCompare( shadowMap, shadowCoord.xy + r * vec2( cos( a ), sin( a ) * .79 ), shadowCoord.z ); }
      if ( shadow > .5 && shadow < 5.5 ) { shadow = 0.;
      for ( int i = 0; i < TAPS; i ++ ) { float r = sqrt( ( float( i ) + .5 ) / float( TAPS ) ) * shadowRadius / shadowMapSize.x, a = float( i ) * 2.3999632 + turn; shadow += texture2DCompare( shadowMap, shadowCoord.xy + r * vec2( cos( a ), sin( a ) * .79 ), shadowCoord.z ); }
      shadow /= float( TAPS ); } else shadow /= 6.;
    #elif defined( SHADOWMAP_NEVER )`);

// For phones with a weak graphics chip the light from all around is not read from a picture for every pixel but from nine numbers (a light probe), also where it is mirrored
THREE.ShaderChunk.lights_fragment_maps += `
#if defined( PROBE ) && defined( USE_LIGHT_PROBES ) && defined( RE_IndirectSpecular )
  { vec3 way = reflect( - geometryViewDir, geometryNormal ); way = normalize( mix( way, geometryNormal, material.roughness * material.roughness ) ); radiance += RECIPROCAL_PI * getLightProbeIrradiance( lightProbe, way ); }
#endif`;

/** What a phone can afford. `ratio`: points per screen point at most, `taps`: samples of the soft shadow */
/** how far the live picture reaches past the still one, in parts of its width (left, right) and height (top, below): the umbrella and the torch are held on the left */
export const ROOM = { left: 0.24, right: 0, top: 0.34, below: 0.03 };

export const LEVELS = { full: { taps: 44, msaa: 4, map: 1024, ratio: 2 }, light: { taps: 16, msaa: 0, map: 512, ratio: 1.5, probe: true, rare: true, fps: 30 } };

const WEAK = /Adreno[^0-9]*(3|4|5|60|61)\d|Mali-(4|T|G3|G5[1-7])|PowerVR|SwiftShader/i; // chips that are known to be too slow for the full picture

/** A phone that could not keep up gets the light level, but not for ever: it may only have been busy. After 1 day it is tried again, then after 3, 10 and 30. */
const DAYS = [1, 3, 10, 30]; const NOTE = 'karakter-kademe';
function remembered() { try { const [level, at, times] = (localStorage.getItem(NOTE) || '').split(','); const n = Number(times) || 0; const age = (Date.now() - Number(at)) / 864e5; return { light: level === 'light' && n > 0 && age >= 0 && age < DAYS[Math.min(n, DAYS.length) - 1], times: level === 'light' ? n : 0 }; } catch { return { light: false, times: 0 }; } }
function remember(slow) { try { if (slow) localStorage.setItem(NOTE, `light,${Date.now()},${remembered().times + 1}`); else localStorage.removeItem(NOTE); } catch { /* private mode */ } }

export class Character {
  /** `keep`: the picture stays readable after it was shown (for tests); it costs a phone one copy per picture */
  constructor(canvas, base, { keep = false, level = null, get = null, worker = null } = {}) {
    this.seat = { value: 0 }; this.lay = { value: 0 }; // sits; and what the skirt rule has to do then (etek.js)
    this.dot = { value: 0 }; this.kit = teamColours(); // the three colours of the team, shared by every piece of cloth
    /** `get(file)`: where parts come from (bytes), `worker()`: starts the helper; both only differ inside the app */
    this.get = get || ((k) => fetch(k.endsWith('.bin') ? `${base}/../parca/${k}` : `${base}/${k}`).then((r) => { if (!r.ok) throw new Error(`${k} ${r.status}`); return r.arrayBuffer(); })); this.helper = worker || (() => new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' }));
    this.sure = !!level; this.level = level;
    this.base = base; this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: keep }); const r = this.renderer; r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    if (!level) { const g = r.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); const chip = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); const weak = WEAK.test(chip); this.level = weak || remembered().light ? 'light' : 'full'; this.sure = this.level === 'light'; }
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(16, 2 / 3, 0.5, 20); this.view = { angle: 20, height: 0.955, width: 1.36, dist: 5 }; // room above the head for a raised torch or an umbrella
    const key = new THREE.DirectionalLight(KEY.color, KEY.power); key.target.position.set(0, 0.95, 0); key.position.copy(KEY.from).add(key.target.position); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -0.75, right: 0.75, top: 0.95, bottom: -0.95, near: 0.5, far: 5 }); key.shadow.bias = -0.003; key.shadow.normalBias = 0.012; key.shadow.radius = 20; this.scene.add(key, key.target); this.key = key;
    this.files = new Map(); this.rigs = {}; this.clock = 0; this.fade = 0; this.stats = { bytes: 0, triangles: 0 };
  }

  /** a file once, for as long as it is needed; one that failed may be asked for again */
  file(k, read) { if (!this.files.has(k)) { const f = this.get(k).then((b) => { (this.sizes ||= {})[k] = b.byteLength; return read(b); }); this.files.set(k, f); f.catch(() => this.files.delete(k)); } return this.files.get(k); }
  async json(name) { return this.file(`${name}.json`, (b) => JSON.parse(new TextDecoder().decode(b))); }
  /** Cloth of somebody who sits: worked out once per garment as real cloth (scripts/otur_kumas.py) and kept as an offset per point. Standing up puts the garment back as it was */
  async sit(on, parts) {
    const role = parts.bottom ? 'bottom' : 'outfit'; const name = parts[role]; const mesh = this.group.children.find((q) => q.isMesh && q.name === (role === 'bottom' ? 'alt' : name.match(/^kiyafet_([a-z]+)_/)?.[1])); if (!mesh) { this.seat.value = this.lay.value = 0; return; }
    const { position: P, normal: N } = mesh.geometry.attributes; const kept = (mesh.geometry.userData.stands ||= { p: P.array.slice(), n: N.array.slice() }); P.array.set(kept.p); N.array.set(kept.n); if (this.trails && !kept.back) { const { z } = this.rig.head[this.rig.at.leftUpperLeg]; const hip = this.rig.head[this.rig.at.leftUpperLeg].y; const { skinIndex: J, skinWeight: W } = mesh.geometry.attributes; const bell = (i) => { let s = 0; for (let k = 0; k < 4; k++) if (J.getComponent(i, k) === this.rig.at.skirt) s += W.getComponent(i, k); return s > 0.02; }; /* the skirt, not the shoes a dress brings */ kept.back = Uint8Array.from({ length: P.count }, (_, i) => (P.getZ(i) * 2 < z + 0.06 && P.getY(i) * 2 < hip && bell(i) ? 1 : 0)); } let raw = null; if (on) raw = await this.file(`otur_${name}.bin`, (b) => gunzipSync(new Uint8Array(b))).catch(() => null);
    if (raw) { const b = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength); const n = new DataView(b).getUint32(0, true); const at = new Uint32Array(b, 4, n); const off = new Int16Array(b, 4 + n * 4, n * 3); const nor = new Int8Array(b, 4 + n * 10, n * 3); for (let i = 0; i < n; i++) { const k = at[i]; P.setXYZ(k, P.getX(k) + off[i * 3] / 32767, P.getY(k) + off[i * 3 + 1] / 32767, P.getZ(k) + off[i * 3 + 2] / 32767); N.setXYZ(k, nor[i * 3] / 127, nor[i * 3 + 1] / 127, nor[i * 3 + 2] / 127); } }
    for (const q of this.group.children) if (q.name === 'kucak') q.visible = !!on; /* skin and smooth legs each have one */ if (this.look1) this.look1.behind.value = on && this.trails ? .15 : 1; // the skin under a skirt stands back a little; sitting in a long one that would put the calf behind the cushion
    const inside = this.group.children.find((q) => q.name === `${mesh.name}_ic`); if (inside && role === 'bottom') inside.visible = !(on && this.trails); /* the inside of a dress is also seen at the neck */ // the back of a long skirt hangs behind the legs: from the front only its inside would show, cut by the cushion
    if (this.trails) { const g = mesh.geometry; if (!kept.index) { kept.index = g.index.array; g.setIndex(new THREE.BufferAttribute(kept.index.slice(), 1)); } const all = kept.index; /* a copy is changed: the list itself belongs to the part, and whoever wears it next needs it whole */ const { back } = kept; const I = g.index.array; I.set(all); if (on) for (let t = 0; t < all.length; t += 3) if (back[all[t]] && back[all[t + 1]] && back[all[t + 2]]) I[t + 1] = I[t + 2] = I[t]; g.index.needsUpdate = true; } // and of its outside only slivers between the pleats
    P.needsUpdate = N.needsUpdate = true; this.seat.value = on ? 1 : 0; this.lay.value = on ? (raw ? 2 : 1) : 0;
  }

  /** {primary, secondary, accent} as '#rrggbb': nothing is built again, the next picture has them */
  team(t) { this.kit.set(t); this.renderer.shadowMap.needsUpdate = true; }

  async part(name) { return this.file(`${name}.bin`, open); }

  /** models nobody wears any more leave the memory, their pictures the graphics chip; the look before this one stays, for going back and forth */
  async forget() {
    const now = this.names.filter((n) => n.endsWith('.bin')); if (this.last?.join() !== now.join()) { this.before = this.last; this.last = now; } const keep = new Set([...now, ...(this.before || [])]);
    for (const k of [...this.files.keys()]) { if (!k.endsWith('.bin') || keep.has(k)) continue; const s = await this.files.get(k).catch(() => null); this.files.delete(k); for (const t of Object.values(s?.tex || {})) { t.dispose(); t.image?.close?.(); } }
  }

  async light() {
    const from = async (k) => URL.createObjectURL(new Blob([await this.get(k)])); const at = await Promise.all([from('isik.hdr'), from('ton.png')]); const [env, lut] = await Promise.all([new RGBELoader().loadAsync(at[0]), new THREE.TextureLoader().loadAsync(at[1])]); at.forEach((u) => URL.revokeObjectURL(u));
    env.mapping = THREE.EquirectangularReflectionMapping; this.probe = probeOf(env); this.more = new THREE.LightProbe(new THREE.SphericalHarmonics3().fromArray(MORE)); this.env = env; // the mirrored surroundings are only made for phones that show them
    lut.colorSpace = THREE.NoColorSpace; lut.minFilter = lut.magFilter = THREE.LinearFilter; lut.generateMipmaps = false; lut.flipY = false;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, transparent: true, blending: THREE.NoBlending, uniforms: { map: { value: this.target.texture }, lut: { value: lut }, ground: { value: new THREE.Vector4(0, 0, 0, 0) }, edge: { value: new THREE.Vector2(0, 0) }, fall: { value: new THREE.Vector2(9, 0) } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `
      varying vec2 u; uniform vec4 ground; uniform vec2 edge, fall; uniform sampler2D map, lut; const float N=32.;
      vec3 at(vec3 c){ float b=c.b*(N-1.), k=floor(b); vec2 p=vec2((c.r*(N-1.)+.5)/(N*N), 1.-(c.g*(N-1.)+.5)/N); vec3 x=texture2D(lut,p+vec2(k/N,0.)).rgb, y=texture2D(lut,p+vec2(min(k+1.,N-1.)/N,0.)).rgb; return mix(x,y,b-k); }
      vec4 tame(vec2 p){ vec4 c=texture2D(map,p); return vec4(c.rgb/(1.+max(c.r,max(c.g,c.b))),c.a); }
      float lum(vec4 c){ return dot(c.rgb,vec3(.4,.8,.2))+c.a*.6; }
      vec4 smoothed(){ // where light and dark (or figure and nothing) meet, the picture is averaged along the edge; one bright point no longer outshines its neighbours
        vec4 m=tame(u); float a=lum(tame(u+edge*vec2(-.75,-.75))), b=lum(tame(u+edge*vec2(.75,-.75))), c=lum(tame(u+edge*vec2(-.75,.75))), d=lum(tame(u+edge*vec2(.75,.75))), e=lum(m); float lo=min(e,min(min(a,b),min(c,d))), hi=max(e,max(max(a,b),max(c,d)));
        if(hi-lo>max(.035,hi*.10)){ vec2 g=vec2((c+d)-(a+b),(a+c)-(b+d)); g.x=-g.x; float f=max((a+b+c+d)*.03,.008); g=clamp(g/(min(abs(g.x),abs(g.y))+f),-6.,6.)*edge; vec4 n=.5*(tame(u-g*.1667)+tame(u+g*.1667)), w=n*.5+.25*(tame(u-g*.5)+tame(u+g*.5)); float l=lum(w); m=l<lo||l>hi?n:w; }
        return vec4(m.rgb/max(1.-max(m.r,max(m.g,m.b)),.02),m.a); }
      void main(){ vec4 c=edge.x>0.?smoothed():texture2D(map,u); float a=clamp(c.a,0.,1.); vec3 l=a>0.?c.rgb/a:vec3(0.); l*=mix(.63,1.,smoothstep(.25,1.1,fall.x+fall.y*u.y)); /* the lamps of the still pictures hang high: less light reaches the floor. Measured on five looks */ vec3 t=clamp((log2(max(l,vec3(1e-6)))+10.)/16.,0.,1.); gl_FragColor=vec4(at(t)*a,a); if(ground.z>0.){ float d=length((u-ground.xy)/ground.zw); float g=d<.55?mix(.62,.34,d/.55):mix(.34,0.,min(1.,(d-.55)/.45)); gl_FragColor.a+=(1.-a)*g; } }` }));
    this.flat = new THREE.Scene().add(this.post); this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.afford(this.level);
  }

  /** look: {parts: {body, face, tone, outfit, colour, hair | acc, strands}, dye, shine, scalp, motion}, or the short form of `partsOf`. The move is played once, then the character waits `pause` seconds with small things to do, then the move comes again. */
  async wear(look) {
    this.asked = performance.now(); const ticket = (this.ticket = (this.ticket || 0) + 1); const full = look.parts ? look : { ...partsOf(look), motion: look.motion, contact: look.contact, expression: look.expression }; const { motion } = look; const roles = Object.keys(full.parts);
    const [m, waits, ...got] = await Promise.all([this.json(`hareket_${motion}`), this.json('bekleyis'), ...roles.map((r) => this.part(full.parts[r]))]); if (ticket !== this.ticket) return null;
    const worn = Object.fromEntries(roles.map((r, i) => [r, got[i]])); for (const x of ['tone', 'eyes']) if (!worn[x]) throw new Error(`no ${x}`); worn.tone = { ...worn.tone, tex: { ...worn.tone.tex, eyes: worn.eyes.tex.eyes }, eye: worn.eyes.eye }; const shapeOf = figureOf(worn.body.bones, full.figure); const { bones } = shapeOf; const body = bones.body; const rig = (this.rigs[body] ||= new Rig(bones)); const parts = [worn.body, worn.outfit, worn.bottom, worn.hair, worn.acc].filter(Boolean).map(shapeOf.fit).map(({ info: { around, bare: slim, skull, probes, upper } }) => ({ around: (worn.bottom || full.leggings) && slim ? slim : around, skull, probes, upper })).concat(worn.shoes ? [{ shoe: worn.shoes.shoe }] : []); rig.shoe = worn.shoes?.shoe || null; rig.bind = shapeOf.bind; const make = (move) => this.bake({ body, bones, move, parts, contact: look.contact !== false }).then((c) => Object.assign(c, { move }));
    // the first time a character is seen it stands as in the still picture. That needs no working out: it is shown while the worker makes the beginning, in which it takes its things into its hands, and then the move
    const again = this.look?.motion === motion && !!this.clip; const id = JSON.stringify([full.parts, full.dye, full.shine, full.scalp, full.socks, full.leggings, full.shoesColor, full.tights, full.figure, full.beard, full.buzz]); const same = this.id === id; const opening = this.entrance && !(same && again) ? enter(m, m.enter) : null; const first = opening && make(opening); const doing = make(m); for (const x of [first, doing]) x?.catch(() => {}); const action = opening ? null : await doing; if (ticket !== this.ticket) return null; if (!same) { this.build(rig, worn, full); this.id = id; } await this.sit(m.sit, full.parts); if (ticket !== this.ticket) return null; this.stage = new Stage(rig, parts);
    const begin = action || standing(rig, opening); if (same && this.clip) { this.old = { clip: this.clip, clock: this.clock }; this.fade = CLOSE; } else this.old = null;
    this.look = { ...look }; this.flow = { action, small: [], bag: [], last: null, phase: opening ? 'stand' : 'action', left: 0 }; this.clip = begin; this.clock = 0; this.lift = begin.lift || {}; this.hold(m); await this.ready(ticket); if (ticket !== this.ticket) return null;
    this.names = [`hareket_${motion}.json`, ...roles.map((r) => `${full.parts[r]}.bin`)]; this.stats.bytes = this.names.reduce((a, n) => a + (this.sizes[n] || 0), 0); const flow = this.flow; const mine = waits.types[motion] || { common: Object.keys(waits.common), own: {} };
    const list = [...Object.entries(mine.own).map(([name, x]) => ({ ...x, name, own: true })), ...mine.common.map((name) => ({ ...waits.common[name], name }))]; if (list.length > 2) list.splice(1, 0, ...list.splice(2, 1)); // the first ones ready are of both kinds
    flow.done = (async () => { if (first) { const o = await first; if (ticket !== this.ticket) return; flow.open = o; } const a = await doing; if (ticket !== this.ticket) return; if (!flow.action) { flow.action = a; if (flow.phase === 'open') this.lift = a.lift || {}; } for (const x of list) { if (ticket !== this.ticket) return; const c = await make(rest({ ...m, ...(mine.set || {}) }, x)); c.own = x.own; c.small = x.name; flow.small.push(c); } })(); flow.done.catch((e) => console.error('move', e?.message || e)); return begin;
  }

  /** works out a move in the worker; without one, here */
  bake(job) {
    if (this.worker === undefined) { try { this.worker = this.helper(); this.jobs = new Map(); this.count = 0; this.worker.onmessage = ({ data }) => { const j = this.jobs.get(data.id); this.jobs.delete(data.id); if (data.error) j?.no(new Error(data.error)); else j?.yes(data.clip); }; this.worker.onerror = () => { const J = [...this.jobs.values()]; this.worker = null; this.jobs.clear(); J.forEach((j) => this.bake(j.job).then(j.yes, j.no)); }; } catch { this.worker = null; } }
    if (this.worker) return new Promise((yes, no) => { const id = ++this.count; this.jobs.set(id, { yes, no, job }); this.worker.postMessage({ id, ...job }); });
    return import('./act.js').then(({ play, pack }) => pack(play((this.rigs[job.body] ||= new Rig(job.bones)), job.move, job.parts, { contact: job.contact })));
  }

  /** Call with the time of every screen refresh: says how much time to play (seconds), or 0 when this refresh is left out. A phone nobody knows is watched for a good second and goes to the light level by itself if it cannot keep up. */
  pace(now) {
    const L = LEVELS[this.level] || LEVELS.full; if (this.busy || !this.clip) { this.seen = null; this.shown = now; return 0; } this.shown ??= now - 1000; const gap = now - this.shown; if (L.fps && gap < 1000 / L.fps - 5) return 0; this.shown = now;
    if (!this.sure) { // one slow second may be anything, two in a row are the phone
      const s = (this.seen ||= { n: 0, from: 0, slow: 0 }); s.n++; if (s.n === 20) s.from = now; else if (s.n > 20 && now - s.from > 1200) { const slow = ((s.n - 20) * 1000) / (now - s.from) < 42; if (slow && !s.slow) { s.slow = 1; s.n = 20; s.from = now; } else { this.sure = true; remember(slow); if (slow) { this.afford('light'); this.ready(this.ticket); } } }
    }
    return Math.min(0.1, gap / 1000);
  }

  /** deep skin gets more light from the front and the back, but no more gloss: a second diffuse light only */
  brighten(deep) { if (!this.more) return; this.more.intensity = deep; if (deep) this.scene.add(this.more); else this.scene.remove(this.more); }
  /** changes what is drawn how finely; the figure itself stays. Call `ready()` afterwards when something is on the screen. */
  afford(level) {
    const L = LEVELS[level] || LEVELS.full; this.level = level; const s = this.key.shadow; s.radius = (20 * L.map) / 1024; if (s.mapSize.x !== L.map) { s.mapSize.set(L.map, L.map); s.map?.dispose(); s.map = null; } if (this.target.samples !== L.msaa) { this.target.samples = L.msaa; this.target.dispose(); }
    if (!L.probe && !this.around && this.env) { const p = new THREE.PMREMGenerator(this.renderer); this.around = p.fromEquirectangular(this.env).texture; this.env.dispose(); this.env = null; p.dispose(); } this.scene.environment = L.probe ? null : this.around; this.scene.remove(this.probe); if (L.probe) this.scene.add(this.probe); this.tune(); if (this.box) this.size(...this.box);
  }
  tune() { const L = LEVELS[this.level] || LEVELS.full; this.scene.traverse((o) => { const m = o.material; if (!m?.isMeshStandardMaterial || (m.defines?.TAPS === L.taps && !!m.defines?.PROBE === !!L.probe)) return; m.defines = { ...(m.defines || {}), TAPS: L.taps }; if (L.probe) m.defines.PROBE = ''; else delete m.defines.PROBE; m.needsUpdate = true; }); }
  /** the shadow follows every other picture on weak phones: at that size nobody sees it lag */
  shadows() { const L = LEVELS[this.level] || LEVELS.full; const s = this.renderer.shadowMap; s.autoUpdate = !L.rare; if (L.rare) s.needsUpdate = (this.turn = (this.turn || 0) + 1) % 2 === 1; }

  /** Materials are prepared beside the picture, not in it: until they are done the last picture stays. On a phone the first ones take seconds. */
  async ready(ticket) {
    this.busy = true; this.tune(); const r = this.renderer; const t = performance.now(); r.setRenderTarget(this.target || null); try { const left = r.compile(this.scene, this.camera); r.setRenderTarget(null); while (left.size && ticket === this.ticket) { for (const m of left) if (r.properties.get(m).currentProgram?.isReady() !== false) left.delete(m); if (left.size) await new Promise((f) => setTimeout(f, 8)); } /* three's own waiting stops for ever when a material is thrown away meanwhile */ const seen = new Set(); let n = performance.now(); for (const o of this.pictures()) { if (seen.has(o.source)) continue; seen.add(o.source); r.initTexture(o); if (performance.now() - n > 8) { await new Promise((f) => setTimeout(f)); n = performance.now(); } } } finally { r.setRenderTarget(null); if (ticket === this.ticket) this.busy = false; } this.stats.prepare = Math.round(performance.now() - t);
  }
  pictures() { const P = []; this.scene.traverse((o) => { for (const v of Object.values(o.material || {})) if (v?.isTexture && v.image) P.push(v); }); return P; }

  /** what comes when a clip has ended: after the move small things for `pause` seconds, never the same twice in one pause, and at least one that only this type does */
  next(over) {
    const F = this.flow; if (F.phase === 'stand') { this.clock = 0; return; } if (F.phase === 'open') { if (F.action) { F.phase = 'action'; this.old = { clip: this.clip, clock: this.clip.seconds, keep: true }; this.fade = CLOSE; this.clip = F.action; this.clock = Math.max(0, over); } else this.clock = this.clip.seconds; return; }
    if (F.phase === 'action') { F.phase = 'wait'; F.left = this.pause ?? 15; F.own = false; F.used = new Set(); }
    if (F.left > 0.05 && F.small.length) {
      const by = (x) => F.small.find((c) => c.small === x); const must = !F.own && F.left <= 5.1; const pick = (test) => F.bag.findIndex((x) => x !== F.last && test(x)); const fresh = (x) => !F.used.has(x) && (!must || by(x).own);
      let k = pick(fresh); if (k < 0) { const have = new Set(F.bag); F.bag.push(...F.small.map((c) => c.small).filter((x) => !have.has(x)).sort(() => Math.random() - 0.5)); k = pick(fresh); } if (k < 0) k = pick((x) => !F.used.has(x)); if (k < 0) k = Math.max(0, pick(() => true));
      const name = F.bag.splice(k, 1)[0]; const c = by(name); F.last = name; F.used.add(name); F.own ||= !!c.own; F.left -= c.seconds; this.clip = c;
    } else if (F.left > 0.05) { this.clock = F.action.seconds - 1e-3; return; } else { F.phase = 'action'; this.clip = F.action; }
    this.clock = over;
  }

  /** w: the parts by role; look: dye {c: colour (sRGB), k: how much light and dark}, shine, scalp (linear) */
  build(rig, w, look) {
    if (w.shoes) w = without(w); this.turn = 0; /* the first picture never shows the shadow of the look before */ this.look1 = null; if (this.group) { this.scene.remove(this.group); this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); if (o.skeleton) o.skeleton.boneTexture?.dispose(); } }); }
    this.rig = rig; this.pose = rig.pose(); this.pose2 = rig.pose(); this.group = new THREE.Group(); this.bones = rig.names.map((n) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }); this.faces = []; this.lids = []; this.stats.triangles = 0;
    const skeleton = new THREE.Skeleton(this.bones, rig.head.map((h, i) => { const m = new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z); if (rig.bind) m.multiply(rig.bind[i]); return m.scale(new THREE.Vector3(2, 2, 2)); })); const { deep } = w.tone; const tone = new THREE.Color(...w.tone.skin); const grid = { ...w.face.grid, f: w.face.a.G }; const top = w.hair || w.acc; const hat = /^aks_(bere|sapka)/.test(look.parts.acc || ''); this.brighten(deep);
    const wrap = (maps, more) => new THREE.MeshPhysicalMaterial({ normalMap: maps.normal, roughnessMap: maps.orm, aoMap: maps.orm, aoMapIntensity: 1, roughness: 1, metalness: 0, side: THREE.FrontSide, shadowSide: THREE.DoubleSide, ...more });
    const outside = (m) => { const before = m.onBeforeCompile; m.onBeforeCompile = (x, r) => { before?.call(m, x, r); x.fragmentShader = x.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; return m; }; // in a tight crease a bit of the inside shows: it is lit like the outside
    const add = (name, geo, mat, { cast = true, back = false, morph = null } = {}) => {
      if (cast) shadowOf(geo); this.stats.triangles += (geo.cut || geo.index.count) / 3; const q = new THREE.SkinnedMesh(geo, mat); q.name = name; q.bind(skeleton, new THREE.Matrix4()); q.frustumCulled = false; q.castShadow = cast; q.receiveShadow = true; this.group.add(q);
      if (back) { const b = mat.clone(); b.side = THREE.BackSide; b.onBeforeCompile = (x, r) => { mat.onBeforeCompile(x, r); x.vertexShader = x.vertexShader.replace('#include <defaultnormal_vertex>', THREE.ShaderChunk.defaultnormal_vertex.replace('#ifdef FLIP_SIDED', '#ifdef NEVER')); }; b.onBeforeCompile = lined(b.onBeforeCompile, rig, this.seat, 0); b.customProgramCacheKey = () => `inside astar ${mat.customProgramCacheKey()}`; const r = new THREE.SkinnedMesh(geo, b); r.name = `${name}_ic`; r.bind(skeleton, new THREE.Matrix4()); r.frustumCulled = false; r.receiveShadow = true; r.renderOrder = 1; this.group.add(r); } // the inside of a cuff or a hood: drawn after the outside, so that it is only painted where it shows
      if (geo.cut) { q.onBeforeShadow = () => geo.setDrawRange(geo.cut, geo.index.count - geo.cut); q.onAfterShadow = () => geo.setDrawRange(0, geo.cut); }
      if (morph) { q.morphTargetDictionary = morph; q.morphTargetInfluences = Object.keys(morph).map(() => 0); this.faces.push(q); } return q;
    };
    // the body: this face, ears under headphones, only the skin the garment leaves open
    const B = w.body.a; const n = B.P.length / 3; const at = new Float32Array(n * 3); const D = w.face.a.D; const ear = w.acc?.a.EAR; for (let i = 0; i < n * 3; i++) at[i] = (B.P[i] + D[i] + (ear ? ear[i] : 0)) / 32767; const g = shape(B); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('uv1', new THREE.BufferAttribute(Float32Array.from(B.E, (x) => (x * 3) / 32767), 2)); g.setAttribute('uv2', new THREE.BufferAttribute(B.O, 1, true)); if (w.beard) { const { B: all, M: lip, H: head } = w.beard.a; const { only, thick = 0 } = look.beard || {}; const hairs = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { hairs[i * 2] = !look.beard ? 0 : only === 2 ? lip[i] : only === 1 ? Math.min(all[i], Math.max(lip[i], 255 * ring01(B, i))) : all[i]; hairs[i * 2 + 1] = look.buzz ? head[i] : 0; const k = ((thick / 2) * hairs[i * 2] + 0.0011 * hairs[i * 2 + 1]) / 255; if (k) for (let c = 0; c < 3; c++) at[i * 3 + c] += (B.N[i * 3 + c] / 127) * k; } g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('hairs', new THREE.BufferAttribute(hairs, 2, true)); } const own = !w.bottom && !look.leggings; const hem = (own ? w.outfit.hem : w.bottom?.hem) || 0; const socks = look.socks && { ...look.socks, hem, top: hem ? Math.min(look.socks.top, hem + 0.12) : look.socks.top }; const leg = (socks || look.leggings) && g.clone(); const free = own ? w.outfit.a.B : below(g, w.outfit.a.B, rig, w.bottom ? w.bottom.low : look.leggings.low, w.bottom ? w.bottom.top - 0.10 : look.leggings.top - 0.10); const open = hem ? thigh(g, free, rig, hem) : free; const low = own ? 9 : hem ? hem + 0.12 : (w.bottom || look.leggings).low; const knee = rig.head[rig.at.leftLowerLeg].y; const gown = own && DRESSES.includes(w.outfit.cloth); const rise = !w.shoes /* those bring legs of their own */ && (!own || gown) && (hem ? hem < knee && [hem, knee + 0.1 - hem] : w.bottom?.low > 0.3 && [w.bottom.low, 0.2]); this.trails = !!hem && (gown || (!own && hem < knee)); const lap = rise && g.clone(); if (lap) { const low = rise[0] < 0.25 ? Math.max(rise[0], socks && !socks.none ? socks.top + 0.01 : 0) : rise[0] - 0.09; /* not over a sock */ const more = thigh(lap, open, rig, low, rise[0] + rise[1] - low, 0.14, 0); cover(lap, more.map((v, t) => (v && !open[t] ? 1 : 0))); } /* the legs of shorts and a long skirt slide up when somebody sits: the skin that comes out then */ const long = own && ![...LEGS, ...DRESSES].includes(w.outfit.cloth); /* trousers of its own down to the shoe; `hem` is the jacket's then */ const foot = long ? 0.17 : hem ? hem + 0.004 : low > 0.2 && low < 9 ? low + 0.012 : Math.min(low, 0.17); /* with shoes: up to where the smooth legs go, under the edge of what is worn */ cover(g, w.shoes ? above(open, g, hem && !long ? w.legs.top - 0.012 : foot, rig) : !socks ? (own ? open : naked(g, open, rig, low)) : socks.none ? naked(g, open, rig, low) : bare(g, open, rig, socks.top, low)); const garment = shape(w.outfit.a); const tight = look.leggings && leggings(leg, rig, look.leggings); const under = own ? null : tight ? tight.g : shape(w.bottom.a); const tail = w.tail && shape(w.tail.a); if (tail) join(tail, garment, w.outfit.a.G, under, rig.y0);  const edge = own ? null : tail ? edgeOf(tail, new Uint8Array(tail.index.count / 3), rig.y0) : edgeOf(garment, w.outfit.a.G, rig.y0); if (tight) add('tayt', tuck(under, edge, tail ? 0.004 : undefined), tight.mat);
    const skin = outside(wrap(w.body.tex, { map: w.tone.tex.map, specularIntensity: 1 - 0.48 * deep })); this.look1 = look1(skin, w.tone.tex.eyes, w.tone.eye, deep, w.beard && { ...(look.beard || { c: [0, 0, 0], a: 0, grain: 0, thick: 0 }), buzz: look.buzz }); this.look1.hem.value = hem; if (socks && !socks.none) { const q = sock(leg, open, rig, { ...socks, behind: this.look1.behind }); add('corap', q.g, q.mat); } if (hem) { skin.onBeforeCompile = lined(skin.onBeforeCompile, rig, this.seat, hem, gown ? 0.05 : 0, true); skin.customProgramCacheKey = () => 'ten astar'; } if (rig.bind && (own ? ![...LEGS, ...DRESSES].includes(w.outfit.cloth) : w.bottom && !w.bottom.hem && w.bottom.low < 0.2)) snug(skin, rig, this.seat); /* long trousers */ const some = faceOf(g, Object.keys(w.body.unit).map((k) => [k, B[`M_${k}`]])); if (some.rest) add('govde', some.rest, skin); if (lap) { let inner = skin; if (!hem) { inner = skin.clone(); inner.onBeforeCompile = lined(skin.onBeforeCompile, rig, this.seat, w.bottom.low + 0.13, 0, true); inner.customProgramCacheKey = () => 'ten astar sort'; } /* deep inside the leg of shorts: lining, not what the base body wears */ add('kucak', lap, inner); this.group.children.at(-1).visible = false; } if (some.face) add('govde', some.face, skin, { morph: some.names });
    const L = B.LI; const l = new THREE.BufferGeometry(); const take = (a, k, f = (x) => x) => { const o = new Float32Array(L.length * k); for (let i = 0; i < L.length; i++) for (let c = 0; c < k; c++) o[i * k + c] = f(a[L[i] * k + c]); return o; }; const lp = take(at, 3); const ln = take(B.N, 3, (x) => x / 127); for (let i = 0; i < lp.length; i++) lp[i] += ln[i] * 0.00055;
    for (const [k, a, s] of [['position', lp, 3], ['normal', ln, 3], ['skinIndex', Uint8Array.from(take(B.J, 4)), 4], ['skinWeight', take(B.W, 4, (x) => x / 255), 4], ['uv', Float32Array.from(B.LU, (x, i) => ((x * 3) / 32767) * (i % 2 || B.P[L[i >> 1] * 3] > 0 ? 1 : -1)), 2] /* along the eye, away from the nose */]) l.setAttribute(k, new THREE.BufferAttribute(a, s)); l.setIndex(new THREE.BufferAttribute(B.LT, 1)); const names = Object.keys(w.body.unit); l.morphTargetsRelative = true; l.morphAttributes.position = names.map((k) => new THREE.BufferAttribute(take(B[`M_${k}`], 3, (x) => x / 32767), 3)); const near = around(w.tone, B, tone); const lid = lidMaterial(lift(near[0], deep), lift(near[1], deep)); this.lids.push(lid); add('lids', l, lid, { cast: false, morph: Object.fromEntries(names.map((k, i) => [k, i])) });
    if (w.shoes) for (const q of shoesOn(w, look, long ? w.outfit.cuff + 0.062 : hem ? hem + 0.14 : foot + 0.05, lift(tone, deep), long ? w.outfit.cuff + 0.062 : hem ? (hem < knee ? Math.max(hem + 0.14, knee + 0.05) : hem + 0.17) : 9, long ? w.outfit.cuff : 9, this.look1)) { add(q.name, q.geo, q.mat); if (q.name === 'kucak') this.group.children.at(-1).visible = false; }
    // clothes, hair, what is worn on the head
    if (!own) { const G = w.outfit.a.G; if (w.bottom?.over) over(under, garment, G, rig, w.bottom.low); const I = garment.index.array; const k = []; for (let t = 0; t < G.length; t++) { const q = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]; if (G[t] !== 1) k.push(...q); } garment.setIndex(k); } if ([...LEGS, ...DRESSES].includes(w.outfit.cloth) && (socks || !own)) strip(garment, leg || g, rig, DRESSES.includes(w.outfit.cloth) ? w.outfit.a.G : null); /* dresses have the shoes of `kot` */ if (w.bottom) { const m = outside(wrap(w.weave.tex, { map: w.bottomColour.tex.map, metalnessMap: w.weave.tex.orm, metalness: 1 })); add('alt', tuck(under, edge, tail ? 0.004 : undefined), hem ? follow(m, g, rig, hem, this.lay) : m, { back: true }); } if (w.tail) { const m = outside(fade(new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(...(w.outfit.cloth === 'kot' ? [0.955, 0.945, 0.95] : [0.972, 0.932, 0.852]), THREE.SRGBColorSpace), roughness: 0.86, metalness: 0, side: THREE.FrontSide, shadowSide: THREE.DoubleSide }), tail.userData.edge)); m.customProgramCacheKey = () => 'kuyruk'; add('kuyruk', tail, m, { back: true }); } const cloth = teamCloth(outside(wrap(w.outfit.tex, { map: w.colour.tex.map, metalnessMap: w.outfit.tex.orm, metalness: 1 })), w.colour.tex.mask, this.kit); add(w.outfit.cloth, garment, own && hem ? follow(cloth, g, rig, hem, this.lay, DRESSES.includes(w.outfit.cloth)) : cloth, { back: true });
    const T = top.a; const hair = dyed(wrap(w.strands.tex, { map: w.strands.tex.map, specularIntensity: look.shine }), look.dye, w.strands.ref); if (hat) { hair.roughnessMap = null; hair.roughness = 0.72; } const bend = (x) => { lattice(x, grid); return x; }; if (!look.buzz) add('sac', bend(shape(T)), outside(hair), { back: true });
    if (T.SP && !look.buzz) { const s = bend(shape(T, 'S')); const c = new Float32Array((T.SP.length / 3) * 3); const h = look.scalp; const t = [tone.r, tone.g, tone.b]; for (let i = 0; i < T.SC.length; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = t[k] + ((h[k] - t[k]) * T.SC[i]) / 255; s.setAttribute('color', new THREE.BufferAttribute(c, 3)); add('scalp', s, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.75, specularIntensity: 0.4, side: THREE.DoubleSide })); }
    for (const one of [w.acc, w.glasses]) {
      if (!one) continue; const T = one.a; const { tex } = one; const s = shape(T, 'A'); if (!one.bent) lattice(s, grid); const c = new Float32Array(T.AC.length); const k = new THREE.Color(); const radio = /kulaklik/.test(look.parts.acc || '') && one === w.acc; for (let i = 0; i < T.AC.length; i += 4) { k.setRGB(T.AC[i] / 255, T.AC[i + 1] / 255, T.AC[i + 2] / 255, THREE.SRGBColorSpace); c[i] = k.r; c[i + 1] = k.g; c[i + 2] = k.b; c[i + 3] = T.AC[i + 3] / 255; if (radio) { const m = k.r > 0.2 ? 0.45 : 0.030; c[i] = c[i + 1] = c[i + 2] = m; } } if (radio && !tex.map) { const stem = micOf(T, rig, grid); add('mikrofon', stem, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, specularIntensity: 0.5 })); } s.setAttribute('color', new THREE.BufferAttribute(c, 4)); s.setAttribute('rm', new THREE.BufferAttribute(T.AM, 2, true));
      const I = s.index.array; const solid = []; const glass = []; for (let i = 0; i < I.length; i += 3) (c[I[i] * 4 + 3] < 0.995 && c[I[i + 1] * 4 + 3] < 0.995 && c[I[i + 2] * 4 + 3] < 0.995 ? glass : solid).push(I[i], I[i + 1], I[i + 2]); const made = (more, wire) => { const x = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide, ...more }); x.onBeforeCompile = (q) => { q.uniforms.dot1 = this.dot; q.vertexShader = `${wire ? 'attribute vec3 away; ' : ''}attribute vec2 rm; varying vec2 vRm; uniform float dot1;\n${q.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n vRm=rm;${wire ? ' transformed+=away*.5*clamp(dot1-.0019,0.,.004); /* a wire is never thinner than a dot of the screen: it would break into pieces */' : ''}`); q.fragmentShader = `varying vec2 vRm;\n${q.fragmentShader}`.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRm.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRm.y;'); }; return x; };
      if (glass.length) { const f = s.clone(); for (let i = 3; i < c.length; i += 4) f.attributes.color.array[i] = Math.max(0.03, c[i]); f.setIndex(glass); add('cam', f, made({ transparent: true, depthWrite: false }), { cast: false }); } s.setIndex(solid); if (tex.map) { s.deleteAttribute('color'); add('aksesuar', s, teamCloth(new THREE.MeshPhysicalMaterial({ map: tex.map, normalMap: tex.normal, roughness: 0.92, metalness: 0, specularIntensity: 0.4, side: THREE.DoubleSide }), tex.mask, this.kit)); } else { const wire = one === w.glasses || /gozlu/.test(look.parts.acc); if (wire) outward(s); add('aksesuar', s, made({}, wire)); }
    }
    this.unit = w.body.unit; this.scene.add(this.group);
  }

  express(face, weight, add) { for (const f of this.faces) for (const [k, v] of Object.entries(face)) { const i = f.morphTargetDictionary[k]; if (i !== undefined) f.morphTargetInfluences[i] = (add ? f.morphTargetInfluences[i] : 0) + (v / this.unit[k]) * weight; } }

  /** the pose at a time of the loop; `dt` moves the clock */
  // a hand inside a glove is not drawn (this.worn, this.under)
  step(dt, at) {
    if (!this.clip || this.busy) return; const F = this.flow; if (F?.phase === 'stand' && F.open && this.clock >= STAND) { F.phase = 'open'; this.clip = F.open; this.clock = -dt; this.lift = (F.action || F.open).lift || {}; this.stats.began = Math.round(performance.now() - this.asked); } this.clock = at === undefined ? this.clock + dt : at * this.clip.seconds; if (this.auto !== false && at === undefined && this.clock >= this.clip.seconds) this.next(this.clock - this.clip.seconds); const s = sample(this.rig, this.clip, this.clock, this.pose, this.clip.once); let { lid } = s; let w = 1;
    if (this.old && this.fade > 0) { this.fade -= dt; w = 1 - Math.max(0, this.fade) / CLOSE; w = w * w * (3 - 2 * w); const o = sample(this.rig, this.old.clip, (this.old.clock += dt), this.pose2, this.old.clip.once); for (let i = 0; i < this.pose.q.length; i++) { this.pose.q[i].copy(this.pose2.q[i].slerp(this.pose.q[i], w)); this.pose.p[i].lerpVectors(this.pose2.p[i], this.pose.p[i], w); } lid = o.lid + (lid - o.lid) * w; }
    this.swing(dt); this.rig.world(this.pose, this.W ||= []); this.bones.forEach((b, i) => b.matrixWorld.copy(this.W[i])); for (const side of this.worn || []) { if (this.much(this.clip.move.props.findIndex((p) => p.kind === 'glove' && p.in === side)) < 0.5) continue; const h = this.rig.at[`${side}Hand`]; const S = new THREE.Matrix4().copy(this.W[h]).multiply(new THREE.Matrix4().makeScale(0.04, 0.04, 0.04)).multiply(new THREE.Matrix4().copy(this.W[h]).invert()); for (const i of this.under[side]) this.bones[i].matrixWorld.premultiply(S); } for (const f of this.faces) { f.morphTargetInfluences.fill(0); }
    let { gaze } = s; let low = s.face.low || 0; if (this.look.expression !== false) { this.express(s.face, w, true); if (this.old && w < 1) { const o = sample(this.rig, this.old.clip, this.old.clock, this.pose2, this.old.clip.once); this.express(o.face, 1 - w, true); low = low * w + (o.face.low || 0) * (1 - w); gaze = gaze.map((x, i) => o.gaze[i] + (x - o.gaze[i]) * w); } } for (const m of this.lids) { m.uniforms.shut.value = lid; m.uniforms.low.value = this.look.expression === false ? 0 : low; } if (this.look1) this.look1.gaze.value.set(gaze[0], gaze[1]); this.carry(dt, w);
  }

  /** ... and it takes the shape of what it leans on: the chest, headphones, a cheek. The back is pushed out, the front goes along. -> how far each point moves, in its own frame */
  lean(o, g, n) {
    const { rig, W } = this; const out = (g.give ||= new Float32Array(n * 3)); out.fill(0); const half = n / 2; const E = g.ring; const q = new THREE.Vector3(); const N = new THREE.Vector3(); const thick = this.stage.thick;
    for (const [bone, trunk] of [['upperChest', true], ['head', false]]) {
      const b = rig.at[bone]; const h = rig.head[b]; const A = new THREE.Matrix4().copy(W[b]).multiply(new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z)).invert().multiply(o.g.matrixWorld); const back = A.clone().invert(); const e = A.elements; const f = back.elements; const rest = g.rest;
      for (let i = half * 3; i < n * 3; i += 3) { const x = rest[i] + out[i]; const y = rest[i + 1] + out[i + 1]; const z = rest[i + 2] + out[i + 2]; q.x = e[0] * x + e[4] * y + e[8] * z + e[12]; q.y = e[1] * x + e[5] * y + e[9] * z + e[13]; q.z = e[2] * x + e[6] * y + e[10] * z + e[14]; const d = (trunk ? thick.body(q, rig.y0, N) : thick.head(q, N)) + 0.004; if (d <= 0 || d > 0.14) continue; const X = N.x * d; const Y = N.y * d; const Z = N.z * d; out[i] += f[0] * X + f[4] * Y + f[8] * Z; out[i + 1] += f[1] * X + f[5] * Y + f[9] * Z; out[i + 2] += f[2] * X + f[6] * Y + f[10] * Z; }
    }
    const t = (g.even ||= new Float32Array(n * 3)); // evened out along the cloth: first only outward, so that nothing comes back in, then a little in both directions
    for (let r = 0; r < 7; r++) { t.set(out); for (let i = half; i < n; i++) { const k = i - half; const s = half + k - (k % E); const l = s + ((k + 1) % E); const m = s + ((k + E - 1) % E); const u = i + E < n ? i + E : i; const w = i - E >= half ? i - E : i; for (let c = 0; c < 3; c++) { const x = t[i * 3 + c]; const y = (t[l * 3 + c] + t[m * 3 + c] + t[u * 3 + c] + t[w * 3 + c]) / 4; out[i * 3 + c] = r > 4 ? x * 0.5 + y * 0.5 : Math.abs(y) > Math.abs(x) ? y : x * 0.8 + y * 0.2; } } }
    for (let i = 0; i < half; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = out[(i + half) * 3 + c] * (i >= half - E ? 1 : 0.45 + 0.55 * Math.floor(i / E) * E / half); for (let i = 0; i < half - E; i++) out[i * 3 + 2] = Math.max(out[i * 3 + 2], g.rest[(i + half) * 3 + 2] + out[(i + half) * 3 + 2] + 0.012 - g.rest[i * 3 + 2]); return out;
  }

  /** a soft thing gives way where a sleeve or a hand presses into it. Plain numbers and every other picture: a phone does this next to everything else */
  dent(o, much = 1) {
    const st = this.stage; const g = o.soft; const p = g.attributes.position; const v = p.array; const n = p.count; const rest = (g.rest ||= v.slice()); if (g.wait > 0 && g.by === this.clip && Math.abs(this.clock - g.at) < 0.08) { g.wait--; return; } g.wait = 1; g.by = this.clip; g.at = this.clock;
    this.press ||= new Map(); if (!this.press.has(st)) { this.press.clear(); this.press.set(st, st.parts.flatMap((q) => ['left', 'right'].flatMap((s) => (q.probes?.[s] ? [flat(this.rig, [q.probes[s]])] : [])))); }
    const inv = new THREE.Matrix4().copy(o.g.matrixWorld).invert(); const z = 1 / o.g.scale.x; const give = this.lean(o, g, n); for (let i = 0; i < n * 3; i++) v[i] = rest[i] + give[i];
    for (const f of this.press.get(st)) { f.skin(this.W); for (const b of f.balls()) { const c = b.p.applyMatrix4(inv); const r = (b.r + 0.007) * z; if (Math.abs(c.x) > 0.21 + r || Math.abs(c.y) > 0.21 + r || Math.abs(c.z) > 0.12 + r) continue; const r2 = r * r;
      for (let i = 0; i < n * 3; i += 3) { const x = v[i] - c.x; if (x > r || x < -r) continue; const y = v[i + 1] - c.y; if (y > r || y < -r) continue; const w = v[i + 2] - c.z; const l2 = x * x + y * y + w * w; if (l2 >= r2) continue; const dz = Math.min(w, -Math.abs(w) * 0.6 - 0.02); const k = 1 / Math.sqrt(x * x + y * y + dz * dz); const dx = x * k; const dy = y * k; const dw = dz * k; const h = -(dx * x + dy * y + dw * w); const t = h + Math.sqrt(Math.max(0, h * h - (l2 - r2))); v[i] += dx * t; v[i + 1] += dy * t; v[i + 2] += dw * t; } } }
    for (let i = 2; i < n * 3; i += 3) if (v[i] < -0.10) v[i] = -0.10; if (much < 1) for (let i = 0; i < n * 3; i++) v[i] = rest[i] + (v[i] - rest[i]) * much; p.needsUpdate = true; this.shade(g, v, n);
    if (g.trim) { const q = g.trim.attributes.position; const a = q.array; const r = g.trim.rest; const on = g.trim.on; for (let i = 0; i < on.length; i++) { const [k, l, w] = on[i]; for (let c = 0; c < 3; c++) { const x = v[k * 3 + c] - rest[k * 3 + c]; a[i * 3 + c] = r[i * 3 + c] + x + (v[l * 3 + c] - rest[l * 3 + c] - x) * w; } } q.needsUpdate = true; }
  }

  shade(g, v, n) {
    const N = g.attributes.normal; const a = N.array; const I = g.index.array; a.fill(0); for (let t = 0; t < I.length; t += 3) { const i = I[t] * 3; const j = I[t + 1] * 3; const k = I[t + 2] * 3; const ax = v[j] - v[i]; const ay = v[j + 1] - v[i + 1]; const az = v[j + 2] - v[i + 2]; const bx = v[k] - v[i]; const by = v[k + 1] - v[i + 1]; const bz = v[k + 2] - v[i + 2]; const x = ay * bz - az * by; const y = az * bx - ax * bz; const z = ax * by - ay * bx; for (const q of [i, j, k]) { a[q] += x; a[q + 1] += y; a[q + 2] += z; } }
    for (let i = 0; i < n * 3; i += 3) { const l = 1 / (Math.sqrt(a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2]) || 1); a[i] *= l; a[i + 1] *= l; a[i + 2] *= l; }
    for (const b of [0, n / 2]) { let x = 0; let y = 0; let z = 0; for (let i = b + g.ring; i < b + 2 * g.ring; i++) { x += a[i * 3]; y += a[i * 3 + 1]; z += a[i * 3 + 2]; } const l = 1 / Math.hypot(x, y, z); for (let i = b; i < b + g.ring; i++) { a[i * 3] = x * l; a[i * 3 + 1] = y * l; a[i * 3 + 2] = z * l; } } N.needsUpdate = true;
  }

  /** hair and a skirt follow the body with a spring of their own */
  swing(dt) {
    const at = this.rig.at; const W = this.rig.world(this.pose, this.Ws ||= []); const h = Math.min(dt, 1 / 20); for (const [name, up, stiff, damp, most] of [['hair', 0.26, 150, 13, 0.30], ['skirt', -0.30, 95, 11, 0.32]]) {
      const i = at[name]; if (i === undefined) continue; const s = ((this.springs ||= {})[name] ||= { p: null, v: new THREE.Vector3() }); const root = new THREE.Vector3().setFromMatrixPosition(W[i]); const goal = new THREE.Vector3(0, up, 0).applyMatrix4(W[i]); if (name === 'hair') goal.lerp(new THREE.Vector3(0, up, 0).add(root), 0.48); if (!s.p || h <= 0 || s.p.distanceTo(goal) > 0.6) { s.p = goal.clone(); s.v.set(0, 0, 0); } else for (let k = 0; k < 3; k++) { const d = h / 3; s.v.addScaledVector(goal.clone().sub(s.p), stiff * d).multiplyScalar(Math.exp(-damp * d)); s.p.addScaledVector(s.v, d); }
      const q = new THREE.Quaternion().setFromRotationMatrix(W[i]).invert(); const a = goal.clone().sub(root).applyQuaternion(q).normalize(); const b = s.p.clone().sub(root).applyQuaternion(q).normalize(); const r = new THREE.Quaternion().setFromUnitVectors(a, b); const ang = 2 * Math.acos(Math.min(1, Math.abs(r.w))); if (ang > most) r.slerp(new THREE.Quaternion(), 1 - most / ang); this.pose.q[i].copy(r);
    }
  }

  /** puts the things of a move into the scene */
  hold(move) {
    for (const p of this.things || []) { this.scene.remove(p.o.g || p.o); (p.o.g || p.o).traverse?.((x) => { x.geometry?.dispose?.(); x.material?.map?.dispose?.(); x.material?.dispose?.(); }); } this.worn = (move.props || []).filter((p) => p.kind === 'glove').map((p) => p.in); this.under = Object.fromEntries(this.worn.map((side) => [side, this.rig.names.flatMap((n, i) => (n === `${side}Hand` || (n.startsWith(side) && /Thumb|Index|Middle|Ring|Little/.test(n)) ? [i] : []))])); this.things = (move.props || []).map((d) => { const o = d.kind === 'confetti' ? confetti() : PROPS[d.kind](); this.scene.add(o.g || o); return { o }; }); this.now ||= 0;
  }

  /** its light comes with it. The lamp stays in the scene all the time: a new lamp would make every material be built again */
  glow(o, z) { if (z >= 1) return; (o.lamps ||= (() => { const L = []; o.g.traverse((x) => { if (x.isLight) L.push(x); }); return L; })()).forEach((l) => { l.intensity *= z; }); }

  /** how much of a thing is there (0..1): it grows behind the back, before it comes out */
  much(n) { const d = this.clip.move.props[n]; return d?.z === undefined ? 1 : Math.max(0.001, num1(d.z, Math.min(this.clock, this.clip.seconds - 1e-4), this.clip.seconds)); }

  carry(dt, w) {
    this.now = (this.now || 0) + dt; const S = this.clip.seconds; const t = this.clip.once ? Math.min(this.clock, S - 1e-4) : this.clock % S; const st = this.stage; const M = new THREE.Matrix4(); const L = new THREE.Matrix4(); const E = new THREE.Euler(); const one = new THREE.Vector3(1, 1, 1);
    const slant = (to) => { const c = this.clip; const q = c.slips; if (!q) return 0; const n = c.keys; const x = c.once ? Math.min(n - 1.001, (t / S) * n) : ((t / S) * n) % n; const i = Math.floor(x) % n; const j = (i + 1) % n; const o = to === 'left' ? 0 : 1; return q[i * 2 + o] + (q[j * 2 + o] - q[i * 2 + o]) * (x - Math.floor(x)); }; const frame = (to, out) => { if (to === 'left' || to === 'right') return grip(st, this.W, to, out, slant(to)); const a = st.anchors[to || 'room']; return out.copy(this.W[a.b]).setPosition(st.world(to || 'room', this.W, new THREE.Vector3())); };
    for (const [n, { o }] of this.things.entries()) { const d = this.clip.move.props[n]; const z = this.much(n);
      if (d.kind === 'confetti') { if (d.off) { o.visible = false; continue; } const age = (t - d.at + S) % S; const F = frame(d.from, M); const p = new THREE.Vector3(...(d.o || [0, 0, 0])).applyMatrix4(F); if (age < 0.06 || !o.from) { o.from = p; o.lean = new THREE.Vector3(...(d.lean || [0, 0, 0])); } o.tick(age, o.from, o.lean, d.life); continue; }
      const rel = d.by && this.clip.rel?.[n]; if (rel) { frame(d.by, M).multiply(L.fromArray(rel)).decompose(o.g.position, o.g.quaternion, o.g.scale); o.g.scale.setScalar((d.size || 1) * (0.5 + 0.5 * st.s) * z); o.g.updateMatrixWorld(true); o.tick(this.now, dt, d.k === undefined ? undefined : num1(d.k, t, S)); this.glow(o, z); continue; }
      if (d.keys) { // a thing that changes hands or flies: each key says where it is, held by whom
        const pose = (k) => { frame(k.in, M); const p = new THREE.Vector3(...(k.o || [0, 0, 0])).multiplyScalar(st.s); if (k.over) p.set(0, 0, 0).applyMatrix4(M).add(new THREE.Vector3(...k.over).multiplyScalar(st.s)); else p.applyMatrix4(M); const q = new THREE.Quaternion().setFromRotationMatrix(M).multiply(new THREE.Quaternion().setFromEuler(E.set(...(k.r || [0, 0, 0]).map((x) => (x * Math.PI) / 180)))); return { p, q }; };
        const N = d.keys.length; const { i, j, u } = span(d.keys, t, S, (k) => k.t); const A = pose(d.keys[i]); const B = pose(d.keys[j]); const e = d.keys[j].e || ''; if (e === 's') { const a = pose(d.keys[(i + N - 1) % N]).p; const b = pose(d.keys[(j + 1) % N]).p; for (const c of ['x', 'y', 'z']) o.g.position[c] = 0.5 * (2 * A.p[c] + (B.p[c] - a[c]) * u + (2 * a[c] - 5 * A.p[c] + 4 * B.p[c] - b[c]) * u * u + (3 * A.p[c] - a[c] - 3 * B.p[c] + b[c]) * u ** 3); } else o.g.position.lerpVectors(A.p, B.p, ease(u, e));
        o.g.quaternion.slerpQuaternions(A.q, B.q, ease(u, e === 's' ? '' : e)); o.g.scale.setScalar((d.size || 1) * (0.5 + 0.5 * st.s) * z * (this.old && !this.old.keep && w < 1 ? Math.max(0.001, w) : 1)); o.g.updateMatrixWorld(true); o.tick(this.now, dt, d.k === undefined ? undefined : num1(d.k, t, S)); this.glow(o, z); continue;
      }
      const val = (k, q) => (Array.isArray(k) && Array.isArray(k[0]) ? num(k, t, S, q) : (k || [0, 0, 0])[q]); const pos = new THREE.Vector3(val(d.o, 0), val(d.o, 1), val(d.o, 2)).multiplyScalar(st.s); E.set(...[0, 1, 2].map((q) => (val(d.r, q) * Math.PI) / 180), d.order || 'XYZ'); frame(d.in, M); if (d.level) { const p = new THREE.Vector3().setFromMatrixPosition(M); const q = new THREE.Quaternion().setFromRotationMatrix(M).slerp(new THREE.Quaternion(), d.level); M.compose(p, q, one); }
      o.open?.(d.fold === undefined ? 1 : num1(d.fold, t, S)); o.reach?.((o.up = o.up === undefined ? this.lift?.[n] || 0 : o.up + ((this.lift?.[n] || 0) - o.up) * Math.min(1, dt * 5))); L.compose(pos, new THREE.Quaternion().setFromEuler(E), one.clone().multiplyScalar((d.size || 1) * (0.5 + 0.5 * st.s) * z)); M.multiply(L); if (d.mirror) M.scale(new THREE.Vector3(-1, 1, 1)); M.decompose(o.g.position, o.g.quaternion, o.g.scale); if (this.old && !this.old.keep && w < 1) o.g.scale.multiplyScalar(Math.max(0.001, w)); o.g.updateMatrixWorld(true); o.tick(this.now, dt, d.k === undefined ? undefined : typeof d.k === 'number' ? d.k : num1(d.k, t, S)); this.glow(o, z); if (o.soft && (d.solid === undefined || t >= d.solid)) { o.g.updateMatrixWorld(true); this.dent(o, d.solid === undefined ? 1 : Math.min(1, (t - d.solid) * 4)); }
    }
  }

  size(w, h, ratio) { this.box = [w, h, ratio]; ratio = Math.min(ratio, (LEVELS[this.level] || LEVELS.full).ratio); this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); this.target.setSize(Math.round(w * ratio), Math.round(h * ratio)); if ((LEVELS[this.level] || LEVELS.full).msaa) this.post.material.uniforms.edge.value.set(0, 0); else this.post.material.uniforms.edge.value.set(1 / this.target.width, 1 / this.target.height); this.camera.aspect = w / h; }

  /** how much of the figure one dot of the picture covers, in metres: half of it (more where edges are not smoothed) is the least a wire is thick to each side */
  grain(c, dist) { this.dot.value = ((2 * dist) / (c.projectionMatrix.elements[5] * this.target.height)) * ((LEVELS[this.level] || LEVELS.full).msaa ? 0.55 : 0.8); }

  /** the soft shadow on the floor, as wide as the feet stand; it keeps to the floor when a foot is lifted */
  stand(c) {
    c.updateMatrixWorld(); const P = this.spot ||= new THREE.Vector3(); let l = 9; let r = -9; let low = 9; for (const n of ['leftFoot', 'leftToes', 'rightFoot', 'rightToes']) { P.setFromMatrixPosition(this.W[this.rig.at[n]]); P.y = 0; P.project(c); l = Math.min(l, P.x); r = Math.max(r, P.x); low = Math.min(low, P.y); }
    const e = c.projectionMatrix.elements; const unit = e[0] / this.view.dist; const w = ((r - l) / 2 + 0.075 * unit) * 0.6; const h = w * 0.17 * (e[5] / e[0]); this.post.material.uniforms.ground.value.set((l + r) / 4 + 0.5, (low - 0.012 * (e[5] / this.view.dist) + h * 0.7) / 2 + 0.5, w, h);
  }

  draw() {
    if (this.busy) return; this.shadows();
    const v = this.view; const F = this.frame; const a = (v.angle * Math.PI) / 180; const c = this.camera; const y = F ? F[1] : v.height; const X = v.x || 0; /* to the right in the picture */ c.position.set(Math.sin(a) * v.dist + X * Math.cos(a), y, Math.cos(a) * v.dist - X * Math.sin(a)); c.lookAt(X * Math.cos(a), y, -X * Math.sin(a)); const r = this.renderer;
    if (F) { // the window of the still picture, F[0] high around F[1], and the room around it that a raised hand needs (ROOM, in parts of that picture)
      const H = F[0] / 2; const W = H * (2 / 3); const k = c.near / v.dist; const { left, right, top, below } = ROOM; this.post.material.uniforms.fall.value.set(F[1] - F[0] * (0.5 + below), F[0] * (1 + top + below)); c.projectionMatrix.makePerspective(-W * (1 + 2 * left) * k, W * (1 + 2 * right) * k, H * (1 + 2 * top) * k, -H * (1 + 2 * below) * k, c.near, c.far, c.coordinateSystem); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    } else { c.fov = (2 * Math.atan(v.width / c.aspect / 2 / v.dist) * 180) / Math.PI; c.updateProjectionMatrix(); }
    if (this.ground) this.stand(c);
    this.grain(c, v.dist); r.setRenderTarget(this.target); r.clear(); r.render(this.scene, c); r.setRenderTarget(null); r.render(this.flat, this.eye);
  }

  /** The still pictures of the character that is worn now, framed as those of the catalogue (RENDER/scripts/app_look.py): standing, hands empty. want: {full: [w, h], half, head} -> the same names with canvases.
   *  All in one go: what is on the screen is drawn again before anybody can see it change. */
  picture(want = { full: [480, 720], half: [282, 480], head: [320, 320] }) {
    if (this.busy || !this.clip || !this.frame) return null; const { clip, clock, old, fade, flow, ground, box, frame } = this; const r = this.renderer; const c = this.camera; const U = this.post.material.uniforms; const out = {};
    try {
      this.old = null; this.flow = null; this.clip = standing(this.rig, { props: (clip.move.props || []).map((p) => ({ ...p, off: true })) }); this.step(0, 0);
      const chin = this.rig.json.chin; const points = (deg) => { const a = (deg * Math.PI) / 180; const P = []; let all = 0; this.group.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; const cloth = o.name === 'kiyafet'; for (let i = 0; i < p.count; i += 2) { const x = p.getX(i) * 2; const y = p.getY(i) * 2; const z = p.getZ(i) * 2; const u = x * Math.cos(a) - z * Math.sin(a); all = Math.max(all, Math.abs(u)); if (!cloth && y > chin) P.push([u, y]); } }); return { P, all }; };
      const window = (name, [w, h]) => {
        if (name === 'full') return { x: 0, y: frame[1], w: (frame[0] * w) / h, h: frame[0], deg: 20 }; const { P } = points(16); const X = P.map((p) => p[0]); const lo = X.reduce((m, x) => Math.min(m, x), 9); const hi = X.reduce((m, x) => Math.max(m, x), -9); const top = P.reduce((m, p) => Math.max(m, p[1]), 0); const x = (lo + hi) / 2;
        if (name === 'half') { const H = Math.max(((hi - lo) / 0.93) * (h / w), 0.60); return { x, y: top + 0.025 * H - H / 2, w: (H * w) / h, h: H, deg: 16 }; }
        let best = null; for (let k = 0; k <= 12; k++) { const y = (top + chin) / 2 - k * 0.01 * (top - chin); const q = P.reduce((m, p) => Math.max(m, Math.hypot(p[0] - x, p[1] - y)), 0); if (!best || q < best.q - 1e-4) best = { q, y }; } return { x, y: best.y - 0.05 * best.q, w: (2 * best.q) / 0.90, h: (2 * best.q) / 0.90, deg: 16 }; };
      for (const [name, [w, h]] of Object.entries(want)) {
        const q = window(name, [w, h]); const a = (q.deg * Math.PI) / 180; this.size(w * 2, h * 2, 1); const D = 5; const k = c.near / D; const X = q.x * Math.cos(a); const Z = -q.x * Math.sin(a); c.position.set(X + Math.sin(a) * D, q.y, Z + Math.cos(a) * D); c.lookAt(X, q.y, Z); c.projectionMatrix.makePerspective((-q.w / 2) * k, (q.w / 2) * k, (q.h / 2) * k, (-q.h / 2) * k, c.near, c.far, c.coordinateSystem); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); U.fall.value.set(q.y - q.h / 2, q.h); if (name === 'full') this.stand(c); else U.ground.value.set(0, 0, 0, 0);
        this.grain(c, D); r.shadowMap.needsUpdate = true; r.setRenderTarget(this.target); r.clear(); r.render(this.scene, c); r.setRenderTarget(null); r.render(this.flat, this.eye); const e = document.createElement('canvas'); e.width = w; e.height = h; const g = e.getContext('2d'); g.imageSmoothingQuality = 'high'; if (name === 'half') { g.beginPath(); g.rect(0, 0, w, h - w / 2); g.arc(w / 2, h - w / 2, w / 2, 0, Math.PI); g.clip(); } /* a bust ends in a half circle */ g.drawImage(r.domElement, 0, 0, w, h); out[name] = e;
      }
    } finally { Object.assign(this, { clip, old, fade, ground, frame }); if (box) this.size(...box); this.flow = null; this.step(0, clock / clip.seconds); this.flow = flow; this.seen = null; this.shown = undefined; r.shadowMap.needsUpdate = true; this.draw(); }
    return out;
  }
}

/** the light of a panorama as nine numbers per colour */
function probeOf(env) {
  const { data, width: w, height: h } = env.image; const half = data instanceof Uint16Array; const ch = data.length / (w * h); const get = (i) => (half ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]); const sh = new THREE.SphericalHarmonics3(); const b = new Array(9).fill(0); const d = new THREE.Vector3(); let sum = 0; const step = Math.max(1, Math.round(w / 128));
  for (let y = 0; y < h; y += step) { const row = env.flipY ? y : h - 1 - y; const v = ((h - 1 - row) + 0.5) / h; const e = (v - 0.5) * Math.PI; const ce = Math.cos(e); for (let x = 0; x < w; x += step) { const a = ((x + 0.5) / w - 0.5) * 2 * Math.PI; d.set(Math.cos(a) * ce, Math.sin(e), Math.sin(a) * ce); const i = (row * w + x) * ch; THREE.SphericalHarmonics3.getBasisAt(d, b); for (let k = 0; k < 9; k++) { sh.coefficients[k].x += b[k] * ce * get(i); sh.coefficients[k].y += b[k] * ce * get(i + 1); sh.coefficients[k].z += b[k] * ce * get(i + 2); } sum += ce; } }
  sh.scale((4 * Math.PI) / sum); return new THREE.LightProbe(sh);
}


/** ... and the part of a leg that belongs under a skirt is drawn behind it, also when the knee comes forward, and is a little thinner there, so that it stays inside (`hem`: the height of the edge) */
/** While the character sits one can look up a skirt or a trouser leg from the front: what is inside is black, like a lining, and never skin. hem 0: the inside of a garment; else the body above that height */
const lined = (before, rig, seat, hem, more = 0 /* a dress lies flat on the thighs: a little of the leg behind the knee is seen under its edge */, skin = false) => (x, r) => { before?.(x, r); x.uniforms.sits = seat; x.uniforms.lining = { value: new THREE.Vector2(hem ? Math.max(hem + 0.004, rig.head[rig.at.leftLowerLeg].y + more) / 2 : -9, (rig.head[rig.at.leftUpperLeg].y + 0.14) / 2) }; x.uniforms.lower = { value: new THREE.Vector4(...['leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg'].map((b) => rig.at[b])) }; x.uniforms.pelvis = { value: rig.at.hips }; x.vertexShader = `uniform float sits; uniform float pelvis; uniform vec4 lower; varying vec3 vLining;\n${x.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n float legs=0.; for(int k=0;k<4;k++) if(any(equal(vec4(skinIndex[k]),lower)) || skinIndex[k]==pelvis) legs+=skinWeight[k]; /* an arm hangs at the same height */ vLining=vec3(position.xy,sits*${skin ? 'step(.3,legs)' : '1.'});`).replace('#include <project_vertex>', `#include <project_vertex>${hem ? '' : '\n if(sits>.5) gl_Position.z+=.0024*gl_Position.w; /* behind every outside that is about as near: pleats may cross */'}`); x.fragmentShader = `uniform vec2 lining; varying vec3 vLining;\n${x.fragmentShader}`.replace('#include <opaque_fragment>', 'if(vLining.z>.5 && vLining.y>lining.x && vLining.y<lining.y && abs(vLining.x)<.105) outgoingLight=vec3(.0035,.003,.004);\n#include <opaque_fragment>'); };

/** the iris moves inside the eye: the eye is painted from its own flat picture, shifted in the middle and still at the rim */
/** round the mouth only: chin and the sides of the mouth */
const ring01 = (B, i) => { const x = Math.abs(B.P[i * 3]) / 32767; return Math.min(1, Math.max(0, (0.0245 - x) / 0.004)); };

function look1(mat, map, size, deep, beard) {
  map.anisotropy = 4; const u = { gaze: { value: new THREE.Vector2() }, eyes: { value: map }, hem: { value: 0 }, behind: { value: 1 }, deep: { value: deep } }; const before = mat.onBeforeCompile; const Z = size.toFixed(3);
  mat.onBeforeCompile = (s) => { before?.(s); Object.assign(s.uniforms, u); s.vertexShader = `uniform float hem, behind; attribute vec2 uv1, uv2; varying vec2 vEye; varying float vSide, vOn;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEye=uv1; vSide=position.x; vOn=uv2.x;\n if(hem>0. && position.y*2.<hem+.30 && abs(position.x)<.12) transformed-=normal*.006*smoothstep(hem+.03,hem+.08,position.y*2.);').replace('#include <project_vertex>', `#include <project_vertex>\n if(hem>0. && position.y*2.>hem+.03 && position.y*2.<hem+.30 && abs(position.x)<.12) gl_Position.z+=.0085*behind*gl_Position.w*smoothstep(hem+.03,hem+.07,position.y*2.);`); s.fragmentShader = `uniform vec2 gaze; uniform float deep; uniform sampler2D eyes; varying vec2 vEye; varying float vSide, vOn;\n${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      { vec4 fine=vec4(dFdx(vEye),dFdy(vEye))*vec4(.25,-.5,.25,-.5)/${Z}; /* outside the condition: inside it some chips (Adreno 6xx) lose the size of the eye on the screen and take the smallest picture, which is grey */ float r=length(vEye); if(r<1.1 && vOn>.995){ float on=1.-smoothstep(.94,1.08,r); vec2 e=vEye-gaze*(1.-smoothstep(.30,1.02,r)); vec2 q=vec2((e.x/${Z}+1.)*.25+(vSide>0.?0.:.5),(1.-e.y/${Z})*.5); diffuseColor.rgb=mix(diffuseColor.rgb,textureGrad(eyes,q,fine.xy,fine.zw).rgb,on); } }
      float bare=vOn>.995?1.-clamp((1.12-length(vEye))/.14,0.,1.):1.; { float V=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)); diffuseColor.rgb=mix(diffuseColor.rgb,(V-(V-diffuseColor.rgb)*(1.-.08*deep))*(1.+.38*deep),bare); }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=min(1.,roughnessFactor+.15*deep*bare);'); if (beard) hairy(s, beard); }; if (beard) mat.userData.beard = true; return u;
}


/** a beard is painted on the skin: short hairs that point down, thinner towards its edge. `at3` is the place on the resting head, so nothing swims when the face moves */
function hairy(s, b) {
  s.uniforms.beardC = { value: new THREE.Vector3(...b.c) }; s.uniforms.beardK = { value: new THREE.Vector3(b.a, b.grain, b.thick > 0.001 ? 1 : 0) }; s.uniforms.buzzC = { value: new THREE.Vector3(...(b.buzz || [0, 0, 0])) };
  s.vertexShader = `attribute vec2 hairs; varying vec2 vHairs; varying vec3 at3;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHairs=hairs; at3=position;');
  s.fragmentShader = `uniform vec3 beardC, beardK, buzzC; varying vec2 vHairs; varying vec3 at3; float beardN;
    float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
    float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void grow(inout vec3 skin, float area, vec3 c, vec3 k, float fine, float mid, float wide){ if(area<.01) return; float w=area+((mid-.5)*.34+(wide-.5)*.16)*(1.-area); float edge=smoothstep(.22,mix(.95,.52,k.z),w); float dots=mix(1.,smoothstep(.30,.72,fine*.6+mid*.4),k.y); skin=mix(skin,c*(.70+.75*mid*mid+.45*fine*k.z),clamp(k.x*edge*dots,0.,.97)); beardN=max(beardN,edge*k.z); }\n${s.fragmentShader}`.replace('float bare=vOn', `beardN=0.; if(max(vHairs.x,vHairs.y)>.01){ vec3 q=at3*vec3(1.,.42,1.); float fine=vn(q*2300.), mid=vn(q*760.), wide=vn(at3*90.); grow(diffuseColor.rgb,vHairs.x,beardC,beardK,fine,mid,wide); grow(diffuseColor.rgb,vHairs.y,buzzC,vec3(.96,.10,.8),fine,mid,wide); }
      float bare=vOn`).replace('roughnessFactor=min(1.,', 'roughnessFactor=mix(roughnessFactor,.86,beardN); roughnessFactor=min(1.,').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if(beardN>.02){ vec3 q=at3*vec3(1.,.42,1.)*760.; float e=.35; float a=vn(q); vec3 gN=vec3(vn(q+vec3(e,0,0))-a,vn(q+vec3(0,e,0))-a,vn(q+vec3(0,0,e))-a); normal=normalize(normal-gN*1.1*beardN); }');
}

/** hair colour: the picture only holds light and dark, `ref` is neither (hair_color.py) */
function dyed(mat, dye, ref) {
  const u = { dye: { value: new THREE.Vector3(...dye.c) }, keep: { value: new THREE.Vector2(dye.k, ref) } }; mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.fragmentShader = `uniform vec3 dye; uniform vec2 keep;\n${s.fragmentShader}`.replace('#include <map_fragment>', `
      { float f=clamp(1.+(texture2D(map,vMapUv).r/keep.y-1.)*keep.x,.28,2.4), top=max(.96/max(dye.r,max(dye.g,dye.b))-1.,.001); if(f>1.) f=min(f,1.+top*(1.-exp(-(f-1.)/top))); diffuseColor.rgb=pow((dye*f+.055)/1.055,vec3(2.4)); }`); }; return mat;
}

/** deep skin: a little brighter and less saturated, as its missing sheen also carried light (app_look.py) */
const lift = (c, deep) => { const V = Math.max(c.r, c.g, c.b); const q = (x) => (V - (V - x) * (1 - 0.08 * deep)) * (1 + 0.38 * deep); return new THREE.Color(q(c.r), q(c.g), q(c.b)); };

/** the eyelids: only what lies above the upper line and below the lower one is seen; `shut` moves the upper line down, `low` the lower one up */
const around = (tone, B, usual) => { // the skin right above and right below the eyes, from the picture of this tone: one colour for the whole skin would make orange lids in a pale face
  if (tone.around) return tone.around; try {
    const im = tone.tex.map.image; const S = 512; const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, S, S); const d = x.getImageData(0, 0, S, S).data; const lin = (v) => ((v / 255) <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const mean = (lo, hi) => { const L = []; for (let i = 0; i < B.E.length / 2; i++) { const a = (B.E[i * 2] * 3) / 32767; const b = (B.E[i * 2 + 1] * 3) / 32767; if (Math.abs(a) > 0.6 || b < lo || b > hi) continue; const k = (Math.min(S - 1, Math.floor((B.U[i * 2 + 1] / 65535) * S)) * S + Math.min(S - 1, Math.floor((B.U[i * 2] / 65535) * S))) * 4; L.push([d[k], d[k + 1], d[k + 2]]); } if (L.length < 6) return null; L.sort((p, q) => q[0] + q[1] + q[2] - p[0] - p[1] - p[2]); const half = L.slice(Math.floor(L.length * 0.1), Math.ceil(L.length * 0.55)); return new THREE.Color(...[0, 1, 2].map((q) => lin(half.reduce((m, v) => m + v[q], 0) / half.length))); }; // the lighter half: neither lashes nor brows
    return (tone.around = [mean(1.5, 2.15) || usual, mean(-1.68, -1.3) || usual]);
  } catch { return [usual, usual]; }
};
function lidMaterial(skin, under) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.62, specularIntensity: 0.5, transparent: true, side: THREE.FrontSide, /* its back, seen in the crease under the eye, would be a dark line */ polygonOffset: true, polygonOffsetFactor: -2 }); m.uniforms = { shut: { value: 0 }, low: { value: 0 }, tone: { value: skin }, under: { value: under } }; m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, m.uniforms); s.fragmentShader = `uniform float shut, low; uniform vec3 tone, under;\n${s.fragmentShader}`.replace('#include <map_fragment>', `
      float ea=vUv.x, eb=vUv.y, e2=ea*ea, px=min(fwidth(vUv.y),.3); float round_=sqrt(max(0.,1.-e2)), rise_=-(1.06-.60*low)*round_; float ln=max(mix(1.45-.55*e2, -1.15+.20*ea+.42*e2, shut), rise_-9.*step(low,.02)-.10), upv=eb-ln, over=e2/1.55+pow(abs(eb)/1.75,2.);
      float in_=1.-smoothstep(.86,1.05,over), al=smoothstep(-.02-.5*px,.03+.5*px,upv)*in_; float dn=rise_-eb, bl=smoothstep(-.02-.5*px,.03+.5*px,dn)*(1.-smoothstep(1.60,2.20,e2+eb*eb))*(1.-smoothstep(1.02,1.40,e2))*smoothstep(.0,.06,low); /* the lower lid: pushed up by the cheek of a smile, a little by every blink */ if(max(al,bl)<.01) discard; float wide=max(.17,1.1*px), lash=1.-smoothstep(wide,wide+max(.08,.6*px),upv), fold=.16*(1.-smoothstep(.2,.9,upv));
      diffuseColor=vec4(mix(mix(tone,tone*vec3(.45,.30,.28),fold),vec3(.020,.012,.010),lash),al); if(bl>.005) { float rim=(1.-smoothstep(.0,.13+px,dn))*smoothstep(.0,.35,round_)*(1.-shut); vec3 low_=under*mix(vec3(1.),vec3(.78,.66,.62),rim); float a_=al+bl*(1.-al); diffuseColor=vec4(mix(low_,diffuseColor.rgb,al/a_),a_); /* the upper lid lies on the lower one */ }`); };
  return m;
}

/** a thin stem from the left cup of the headphones to the corner of the mouth, with a foam ball. In the space of the resting head, so it follows every face and every cut that the headphones follow */
function micOf(T, rig, grid) {
  const P = T.AP; let lo = 9; let hi = -9; const cup = new THREE.Vector3(); let n = 0; for (let i = 0; i < P.length; i += 3) { const x = (P[i] / 32767) * 2; const y = (P[i + 1] / 32767) * 2; if (x > 0.05 && y < (rig.json.headChin ?? rig.json.chin) + 0.16) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } for (let i = 0; i < P.length; i += 3) { const x = (P[i] / 32767) * 2; const y = (P[i + 1] / 32767) * 2; if (x > 0.05 && y < lo + 0.07) { cup.add(new THREE.Vector3(x, y, (P[i + 2] / 32767) * 2)); n++; } } cup.divideScalar(n); let wide = 0; for (let i = 0; i < P.length; i += 3) if ((P[i + 1] / 32767) * 2 < lo + 0.07) wide = Math.max(wide, (P[i] / 32767) * 2);
  const mouth = rig.json.body.startsWith('kiz') ? [0, 1.2381, 0.1528] : [0, 1.3358, 0.1079]; const a = new THREE.Vector3(wide - 0.006, lo + 0.022, cup.z + 0.012); const b = new THREE.Vector3(mouth[0] + 0.040, mouth[1] - 0.010, mouth[2] - 0.002); const way = new THREE.CatmullRomCurve3([a.clone().add(new THREE.Vector3(-0.004, 0.018, -0.010)), a, new THREE.Vector3(a.x * 0.96 + 0.004, a.y - 0.026, a.z + 0.034), new THREE.Vector3(b.x + 0.042, b.y - 0.010, b.z - 0.034), new THREE.Vector3(b.x + 0.012, b.y - 0.003, b.z - 0.004), b]);
  const parts = [[new THREE.TubeGeometry(way, 40, 0.0030, 8), 0.028], [new THREE.CylinderGeometry(0.0125, 0.0125, 0.008, 20).rotateZ(Math.PI / 2).translate(a.x + 0.002, a.y + 0.006, a.z - 0.004), 0.05], [new THREE.SphereGeometry(0.0095, 18, 14).scale(1.25, 1, 1).translate(b.x, b.y, b.z), 0.016]]; const pos = []; const nor = []; const col = []; const ix = [];
  for (const [g, c] of parts) { const k = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); ix.push(...Array.from(g.index.array, (i) => i + k)); for (let i = 0; i < g.attributes.position.count; i++) col.push(c, c, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos, (x) => x / 2), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); const m = pos.length / 3; g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(m * 4).fill(rig.at.head), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from({ length: m * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4)); g.setIndex(ix); lattice(g, grid); return g;
}

/** the face type moves the space around the head: hair and hats follow the head they sit on */
/** light must know that a cheek has come forward: how much every shape turns the skin. Points that lie on each other (the seams of the texture) turn together */
function lit(o) {
  const P = o.attributes.position; const I = o.index.array; const n = P.count; const key = new Map(); const one = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 32767)},${Math.round(P.getY(i) * 32767)},${Math.round(P.getZ(i) * 32767)}`; const h = key.get(k); if (h === undefined) key.set(k, i); one[i] = h ?? i; }
  const turns = (D) => { const N = new Float32Array(n * 3); const x = (i, c) => P.array[i * 3 + c] + (D ? D[i * 3 + c] : 0); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; const u = [0, 1, 2].map((q) => x(b, q) - x(a, q)); const v = [0, 1, 2].map((q) => x(c, q) - x(a, q)); const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let q = 0; q < 3; q++) N[one[i] * 3 + q] += f[q]; } for (let i = 0; i < n; i++) if (one[i] === i) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let q = 0; q < 3; q++) N[i * 3 + q] /= l; } return N; };
  const flat = turns(null); o.morphAttributes.normal = o.morphAttributes.position.map((m) => { const T = turns(m.array); const A = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) A[i * 3 + q] = T[one[i] * 3 + q] - flat[one[i] * 3 + q]; return new THREE.BufferAttribute(A, 3); });
}

/** Only a face moves its skin, so only the face pays for it: the shape of this face is worked in for good, the points an expression moves become a mesh of their own, the rest of the body knows nothing of expressions. */
function faceOf(g, list) {
  const n = g.attributes.position.count; const moves = new Uint8Array(n); for (const [, d] of list) for (let i = 0; i < n; i++) if (d[i * 3] || d[i * 3 + 1] || d[i * 3 + 2]) moves[i] = 1;
  const I = g.index.array; const face = []; const rest = []; for (let t = 0; t < I.length; t += 3) (moves[I[t]] || moves[I[t + 1]] || moves[I[t + 2]] ? face : rest).push(I[t], I[t + 1], I[t + 2]);
  const make = (index, morph) => { const to = new Map(); const from = []; const ix = index.map((i) => { let k = to.get(i); if (k === undefined) { k = from.length; to.set(i, k); from.push(i); } return k; }); const o = new THREE.BufferGeometry(); const take = (a) => { const s = a.itemSize; const A = new a.array.constructor(from.length * s); from.forEach((i, k) => { for (let c = 0; c < s; c++) A[k * s + c] = a.isInterleavedBufferAttribute ? a.data.array[i * a.data.stride + a.offset + c] : a.array[i * s + c]; }); return new THREE.BufferAttribute(A, s, a.normalized); }; for (const [k, a] of Object.entries(g.attributes)) o.setAttribute(k, take(a)); o.setIndex(ix); if (morph) { o.morphTargetsRelative = true; o.morphAttributes.position = list.map(([, d]) => { const A = new Float32Array(from.length * 3); from.forEach((i, k) => { for (let c = 0; c < 3; c++) A[k * 3 + c] = d[i * 3 + c] / 32767; }); return new THREE.BufferAttribute(A, 3); }); lit(o); } return o; };
  return { rest: rest.length ? make(rest, false) : null, face: face.length ? make(face, true) : null, names: Object.fromEntries(list.map(([k], i) => [k, i])) };
}

/** the way out of a thin part, for each point. One half of a pair of glasses is the mirror image of the other and its normals look inward, so they are asked against the volume of the piece they belong to */
function outward(g) {
  const P = g.attributes.position; const N = g.attributes.normal; const I = g.index.array; const n = P.count; const up = Int32Array.from({ length: n }, (_, i) => i); const root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }; const seat = new Map(); for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`; if (seat.has(k)) up[root(i)] = root(seat.get(k)); else seat.set(k, i); }
  for (let t = 0; t < I.length; t += 3) { up[root(I[t])] = root(I[t + 1]); up[root(I[t + 1])] = root(I[t + 2]); } const V = new Float64Array(n); const side = new Float64Array(n); const [a, b, c, d, e, m] = Array.from({ length: 6 }, () => new THREE.Vector3());
  for (let t = 0; t < I.length; t += 3) { const r = root(I[t]); a.fromBufferAttribute(P, I[t]); b.fromBufferAttribute(P, I[t + 1]); c.fromBufferAttribute(P, I[t + 2]); d.fromBufferAttribute(P, r); a.sub(d); b.sub(d); c.sub(d); V[r] += a.dot(e.copy(b).cross(c)); e.copy(b).sub(a).cross(c.sub(a)); for (let k = 0; k < 3; k++) side[I[t + k]] += Math.sign(e.dot(m.fromBufferAttribute(N, I[t + k]))); }
  const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const w = (side[i] < 0 ? -1 : 1) * (V[root(i)] < 0 ? -1 : 1); o.set([N.getX(i) * w, N.getY(i) * w, N.getZ(i) * w], i * 3); } g.setAttribute('away', new THREE.BufferAttribute(o, 3));
}

/** A soft shadow does not show small folds: it is cast by a coarse copy of the same points, kept behind the real triangles in the same list (`cut`: where it begins) */
function shadowOf(g, cell = 0.009) {
  const p = g.attributes.position; const I = g.index.array; const home = new Map(); const to = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) { const k = `${Math.floor(p.getX(i) / cell)},${Math.floor(p.getY(i) / cell)},${Math.floor(p.getZ(i) / cell)}`; let h = home.get(k); if (h === undefined) { h = i; home.set(k, i); } to[i] = h; }
  const out = []; const seen = new Set(); for (let t = 0; t < I.length; t += 3) { const a = to[I[t]]; const b = to[I[t + 1]]; const c = to[I[t + 2]]; if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); out.push(a, b, c); }
  if (out.length > I.length * 0.7) return; const all = new (p.count > 65535 ? Uint32Array : Uint16Array)(I.length + out.length); all.set(I); all.set(out, I.length); g.setIndex(new THREE.BufferAttribute(all, 1)); g.cut = I.length; g.setDrawRange(0, I.length);
}

function lattice(g, L) {
  const p = g.getAttribute('position'); const [nx, ny, nz] = L.size; const out = new Float32Array(p.count * 3); const D = (i, j, k, c) => L.f[((i * ny + j) * nz + k) * 3 + c] * L.unit;
  for (let v = 0; v < p.count; v++) {
    const x = p.getX(v) * 2; const y = -p.getZ(v) * 2; const z = p.getY(v) * 2; const u = [x, y, z].map((q, a) => Math.min(0.9999, Math.max(0, (q - L.lo[a]) / (L.hi[a] - L.lo[a]))) * (L.size[a] - 1)); const i = u.map(Math.floor); const f = u.map((q, a) => q - i[a]); const d = [0, 0, 0];
    for (let c = 0; c < 8; c++) { const a = c & 1; const b = (c >> 1) & 1; const e = c >> 2; const w = (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (e ? f[2] : 1 - f[2]); if (w) for (let k = 0; k < 3; k++) d[k] += w * D(i[0] + a, i[1] + b, i[2] + e, k); }
    out[v * 3] = (x + d[0]) / 2; out[v * 3 + 1] = (z + d[2]) / 2; out[v * 3 + 2] = -(y + d[1]) / 2;
  }
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
}

/** only the skin that the garment leaves open is drawn, so nothing can poke through the cloth; which triangles these are is written in the garment's file */
function cover(g, on) { const I = g.index.array; if (on.length !== I.length / 3) throw new Error('garment made for another body'); const out = []; for (let t = 0; t < on.length; t++) if (on[t]) out.push(I[t * 3], I[t * 3 + 1], I[t * 3 + 2]); g.setIndex(out); }
