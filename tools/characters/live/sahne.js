// people.html: one page with living people for the app: a person, the podium, the broadcast desk. Everything by message, see ../README.md
import * as THREE from 'three';
import { CAST, makePerson } from './people.js';
import FONT from 'yazi:123PITWAL';

const PIXELS = 1.5e6; const RATIO = 2.5; const BRAND = { primary: '#7E1226', secondary: '#F3D9C9', accent: '#FFD23F' };
const WEAR = [{ primary: '#24365C', secondary: '#E9E4DA', accent: '#FFD23F' }, { primary: '#3B414D', secondary: '#E9E4DA', accent: '#FFD23F' }]; // the two presenters, so that they stand out from any desk
const MOODS = { neutral: { smile: 0, brow: 0, tilt: 0 }, excited: { smile: 0.034, brow: 0.016, tilt: 0 }, serious: { smile: -0.036, brow: -0.006, tilt: 5 } };
const V = (...a) => new THREE.Vector3(...a); const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...more }); const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function room(renderer) { const s = new THREE.Scene(); const box = (w, h, d, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); }; box(12, 6, 12, 0, 3, 0, '#9097a3', 0.5); box(12, 0.1, 12, 0, 0, 0, '#85807a', 0.42); for (const x of [-2.6, 0, 2.6]) box(0.7, 0.05, 6, x, 5.6, 0.6, '#fffaf2', 8.5); box(0.1, 3, 3, -5.6, 2.6, 2, '#dfe8ff', 2.4); const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromScene(s, 0.03).texture; pm.dispose(); return t; }
/** a soft dark spot under shoes */
function spot() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.55, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
/** letters as a picture on a clear ground */
function letters(text, color, w, h, size) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = color; x.font = `${size}px PW, "Arial Black", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const m = x.measureText(text); x.fillText(text, w / 2, h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const light = (hex) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };

class Page {
  constructor() {
    const cv = (this.canvas = document.getElementById('c')); const r = (this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false })); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.scene.environment = room(r); this.cam = new THREE.PerspectiveCamera(22, 1, 0.1, 40); const key = (this.key = new THREE.DirectionalLight('#fffaf2', 2.3)); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; const rim = new THREE.DirectionalLight('#dfe8ff', 1.5); rim.position.set(4.5, 3.6, -4); const fill = new THREE.DirectionalLight('#fff1e4', 0.35); fill.position.set(3, 1.6, 5); this.scene.add(key, key.target, rim, fill); this.stage = new THREE.Group(); this.scene.add(this.stage); this.spot = spot();
    this.parts = new Map(); this.asked = []; this.people = new Map(); this.cast = []; this.paused = false; this.hidden = document.hidden; this.last = 0; this.q = 1; this.slow = { n: 0, sum: 0 }; this.order = 0; this.say = null; this.listen(); this.resize(); new ResizeObserver(() => this.resize()).observe(document.documentElement);
  }
  post(m) { const s = JSON.stringify(m); try { window.ReactNativeWebView?.postMessage(s); } catch { /* no app around */ } try { if (window.parent && window.parent !== window) window.parent.postMessage(s, '*'); } catch { /* alone */ } this.onpost?.(m); }
  async start() { try { const f = new FontFace('PW', `url(data:font/ttf;base64,${FONT})`); document.fonts.add(await f.load()); } catch { /* the letters of the system */ } const q = this.queue; this.queue = null; this.frame = this.frame.bind(this); requestAnimationFrame(this.frame); this.post({ type: 'ready', scenes: ['person', 'podium', 'desk'] }); const first = (window.PITWALL_PEOPLE || {}).scene; if (first) this.handle(first); q.forEach((m) => this.handle(m)); }
  listen() {
    this.queue = []; const on = (e) => { let m = e.data; if (typeof m === 'string') { if (m[0] !== '{') return; try { m = JSON.parse(m); } catch { return; } } if (!m || typeof m.type !== 'string') return; if (m.type === 'part') this.got(m); else if (this.queue) this.queue.push(m); else this.handle(m); }; window.addEventListener('message', on); document.addEventListener('message', on);
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; this.last = 0; this.still = true; }); this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.scene.environment = room(this.renderer); this.still = true; });
  }

  // ---- files: asked for together, given one by one
  part(name) { let p = this.parts.get(name); if (!p) { p = {}; p.is = new Promise((ok, no) => { p.ok = ok; p.no = no; }); this.parts.set(name, p); if (!this.asked.length) setTimeout(() => { const names = this.asked; this.asked = []; this.post({ type: 'need', names }); }, 0); this.asked.push(name); } return p.is; }
  got(m) { const n = /\.bin$/.test(m.name) ? m.name : `${m.name}.bin`; const p = this.parts.get(n); if (!p) return; this.parts.delete(n); if (!m.data) { p.no(new Error(`no ${n}`)); return; } const s = atob(m.data); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); p.ok(b.buffer); }
  async person(id) { let p = this.people.get(id); if (!p) { const spec = CAST.find((x) => x.id === id); if (!spec) throw new Error(`nobody called ${id}`); p = makePerson(spec, (n) => this.part(n)); this.people.set(id, p); p.catch(() => this.people.delete(id)); } return p; }

  handle(m) {
    switch (m.type) {
      case 'scene': this.show(m).catch((e) => this.post({ type: 'error', message: String((e && e.message) || e) })); break;
      case 'speaker': this.say = m.who || null; this.talkers?.(); break;
      case 'mood': this.mood = m.mood; this.feel(); break;
      case 'clip': { const p = this.cast.find((x) => !m.id || x.id === m.id); if (p) { p.play(m.clip, { loop: m.loop !== false, fade: m.fade ?? 0.35 }); } break; }
      case 'confetti': this.throwPaper(); break;
      case 'pause': this.paused = true; break;
      case 'play': this.paused = false; this.last = 0; this.still = true; break;
      case 'perf': this.meter = m.on === false ? null : { t: performance.now(), n: 0, js: 0 }; break;
      default: break;
    }
  }

  /** builds a scene; the old one stays in view until everybody of the new one is there */
  async show(m) {
    const turn = ++this.order; const ids = m.scene === 'desk' ? m.ids || ['p1', 'p2'] : m.scene === 'podium' ? (m.drivers || []).slice(0, 3).map((d) => d.id) : [m.id]; const same = this.what === `${m.scene} ${ids}`; const cast = await Promise.all(ids.map((id) => this.person(id))); if (turn !== this.order) return;
    if (!same) { this.clear(); this.what = `${m.scene} ${ids}`; this.cast = cast; for (const p of cast) this.stage.add(p.object); for (const [id, p] of this.people) if (!ids.includes(id)) { this.people.delete(id); p.then((x) => x.dispose()).catch(() => {}); } } this.name = m.scene; this.told = m; this.anchor = m.anchor || 'bottom'; this.mood = m.mood || 'neutral'; this[`make_${m.scene}`](m, cast, same); this.feel(); this.resize(true); this.still = true; this.hot = 2; if (!same) this.fresh = true;
  }
  clear() { for (const p of this.cast) p.object.removeFromParent(); this.cast = []; this.director = null; this.talkers = null; this.paper = null; this.stage.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const x of [].concat(o.material)) { if (x.map && x.map !== this.spot) x.map.dispose(); x.dispose(); } } }); this.stage.clear(); }
  feel() { for (const p of this.cast) p.mood(MOODS[this.mood] || MOODS.neutral); }
  put(geometry, material, x = 0, y = 0, z = 0, shade = true) { const o = new THREE.Mesh(geometry, material); o.position.set(x, y, z); o.castShadow = o.receiveShadow = shade; this.stage.add(o); return o; }
  under(p, y = 0) { const o = this.put(new THREE.PlaneGeometry(0.74, 0.52).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.spot, transparent: true, depthWrite: false, toneMapped: false }), p.object.position.x, y + 0.004, p.object.position.z + 0.02, false); o.renderOrder = 1; return o; }
  floor(y = 0) { const o = this.put(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.22 }), 0, y, 0, false); o.receiveShadow = true; return o; }

  make_person(m, [p], same) {
    p.dress(m.colors || BRAND); if (!same || m.clip) p.play(p.clips.includes(m.clip) ? m.clip : 'idle_a', { fade: same ? 0.35 : 0 }); if (!same) { this.floor(); this.under(p); } const h = p.spec.height; const f = m.frame || 'full'; this.box = f === 'bust' ? { y0: h * 0.72, y1: h * 1.10, w: 0.62, side: 0.10 } : f === 'half' ? { y0: h * 0.44, y1: h * 1.10, w: 0.86, side: 0.12 } : { y0: -0.05, y1: h * 1.09, w: 0.95, side: 0.16 }; this.eye = f === 'full' ? 0.62 : f === 'half' ? 0.86 : 0.93; this.eye *= h; this.lightBox(1.1, h * 0.5); this.gazeAt = m.look === false ? null : 'camera'; if (/tablet|kneel|arms|worry|walk/.test(m.clip || '')) this.gazeAt = null;
  }

  make_podium(m, cast, same) {
    const steps = [{ x: 0, h: 0.56 }, { x: -0.98, h: 0.38 }, { x: 0.98, h: 0.25 }]; cast.forEach((p, i) => { const c = { ...BRAND, ...(m.drivers[i].colors || {}) }; p.dress(c); if (same) return; const s = steps[i]; p.object.position.set(s.x, s.h, -0.05); p.object.rotation.y = -s.x * 0.16; const dark = new THREE.Color(c.primary).lerp(new THREE.Color('#101116'), 0.30); this.put(new THREE.BoxGeometry(0.94, s.h - 0.03, 0.92), mat(dark, { roughness: 0.5 }), s.x, (s.h - 0.03) / 2, 0); this.put(new THREE.BoxGeometry(0.965, 0.03, 0.945), mat('#F0EFEA', { roughness: 0.7 }), s.x, s.h - 0.015, 0); const n = this.put(new THREE.PlaneGeometry(s.h * 0.86, s.h * 0.86), new THREE.MeshStandardMaterial({ map: letters(`${i + 1}`, light(`#${dark.getHexString()}`) > 0.24 ? '#17181A' : '#FFFFFF', 256, 256, 210), transparent: true, roughness: 0.6 }), s.x, (s.h - 0.03) / 2, 0.462, false); n.receiveShadow = true; this.under(p, s.h); });
    if (!same) { this.floor(); this.colors = m.drivers.flatMap((d) => [d.colors?.primary || BRAND.primary, d.colors?.secondary || BRAND.secondary]).concat('#FFD23F'); const plan = [['cheer_1', 'cheer_1', 'cheer_2', 'wave', 'cheer_1', 'cheer_3'], ['cheer_2', 'cheer_3', 'wave', 'cheer_2', 'idle_b'], ['cheer_3', 'wave', 'cheer_2', 'idle_a', 'cheer_3']]; const wait = [0.05, 0.75, 1.5]; const at = [-1, -1, -1]; cast.forEach((p, i) => p.play('idle_a', { fade: 0, at: i * 2.3 })); let T = 0; this.director = (dt) => { T += dt; cast.forEach((p, i) => { if (at[i] < 0 ? T > wait[i] : p.cur.t > p.cur.c.s - 0.4) { at[i] = (at[i] + 1) % plan[i].length; p.play(plan[i][at[i]], { fade: 0.4 }); } }); }; if (!m.calm) this.throwPaper(); }
    this.box = { y0: -0.06, y1: 2.62, w: 3.02, side: 0.5 }; this.eye = 1.25; this.lightBox(2.3, 1.1); this.gazeAt = null;
  }

  make_desk(m, [a, b], same) {
    const c = { ...BRAND, ...(m.colors || {}) }; const TOP = 0.76; const SIT = { kiz: 0.700, erkek: 0.745 }; [a, b].forEach((p, i) => { p.dress(m.clothes?.[p.id] || WEAR[i]); if (same || !p) return; const k = i ? 1 : -1; p.object.position.set(k * 0.40, TOP - SIT[p.spec.look.body] * p.size, -0.34); p.object.rotation.y = -k * 0.20; });
    if (!same) {
      const plan = (w, d, bow) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0.13); s.lineTo(w / 2, 0.13); s.lineTo(w / 2, -d); s.quadraticCurveTo(0, -d - bow, -w / 2, -d); s.closePath(); return s; }; const slab = (w, d, bow, h) => new THREE.ExtrudeGeometry(plan(w, d, bow), { depth: h, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.010, bevelSegments: 2, curveSegments: 28 }).rotateX(-Math.PI / 2); const dark = new THREE.Color(c.primary).lerp(new THREE.Color('#0B0B0D'), 0.35); // the plan's y runs away from the viewer
      this.put(slab(2.36, 0.34, 0.16, 0.030), mat('#F3F3F0', { roughness: 0.38 }), 0, TOP - 0.052, 0); this.put(slab(2.24, 0.27, 0.16, 0.62), mat(dark, { roughness: 0.5 }), 0, 0.075, 0); this.put(slab(2.27, 0.285, 0.16, 0.010), new THREE.MeshBasicMaterial({ color: new THREE.Color(c.accent), toneMapped: false }), 0, TOP - 0.092, 0, false); this.put(slab(2.10, 0.20, 0.16, 0.07), mat('#17181A'), 0, 0, 0);
      const sign = new THREE.PlaneGeometry(1.02, 0.17, 24, 1); { const q = sign.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i); const t = x / 1.12; q.setZ(i, 0.27 + 0.012 + 0.08 * (1 - t * t) + 0.004); } sign.computeVertexNormals(); } this.put(sign, new THREE.MeshStandardMaterial({ map: letters('PIT WALL', light(`#${dark.getHexString()}`) > 0.24 ? '#17181A' : c.secondary, 1024, 170, 138), transparent: true, roughness: 0.55 }), 0, 0.515, 0, false);
      const sheet = (x, z, r) => { const o = this.put(new THREE.BoxGeometry(0.15, 0.0022, 0.21), mat('#ffffff', { roughness: 0.9 }), x, TOP + 0.0005, z, true); o.rotation.y = r; }; sheet(-0.20, 0.17, 0.24); sheet(-0.18, 0.16, 0.10); sheet(0.24, 0.17, -0.18); const cup = this.put(new THREE.CylinderGeometry(0.036, 0.030, 0.088, 20), mat(c.primary, { roughness: 0.32 }), 0.02, TOP + 0.034, 0.02); cup.castShadow = true; this.floor();
    }
    this.talkers = () => { const speaks = (p) => this.say === p.id; const tune = this.mood === 'excited' ? 1.08 : this.mood === 'serious' ? 0.94 : 1; [[a, 'desk_talk_l'], [b, 'desk_talk_r']].forEach(([p, talk]) => { const want = speaks(p) ? talk : 'desk_listen'; if (p.wanted !== want) p.play(want, { fade: 0.55, at: want === 'desk_listen' ? p.rnd() * 8 : 0, speed: tune }); }); };
    if (!same) [a, b].forEach((p, i) => p.play('desk_listen', { fade: 0, at: i * 5.1 })); this.talkers(); const eyes = (p, out) => { const W = p.frame.W; const h = p.frame.at.head * 12; return p.inner.localToWorld(out.set(W[h + 3] + W[h + 1] * 0.09, W[h + 7] + W[h + 5] * 0.09, W[h + 11] + W[h + 9] * 0.09)); }; const E = [V(), V()]; let T = 0; let to = [0, 0];
    this.director = (dt) => { T += dt; [a, b].forEach((p, i) => { const other = i ? a : b; if (this.say === p.id) { p.look(null); return; } if (this.say && T > to[i]) { p.away = !p.away; to[i] = T + (p.away ? 1.2 + p.rnd() * 1.4 : 3.5 + p.rnd() * 4); } p.look(this.say === other.id && !p.away ? eyes(other, E[i]) : this.cam.position); }); };
    this.box = { y0: 0.40, y1: 1.52, w: 1.42, side: 0.2 }; this.eye = 1.20; this.lightBox(1.7, 0.9); this.gazeAt = null;
  }

  /** paper in the colours of the three: falls once, then it is gone */
  throwPaper() { if (this.name !== 'podium' && !this.colors) return; if (this.paper) { this.paper.mesh.geometry.dispose(); this.paper.mesh.material.dispose(); this.paper.mesh.removeFromParent(); } const N = 110; const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.036, 0.022), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), N); mesh.frustumCulled = false; const c = new THREE.Color(); const bits = Array.from({ length: N }, (_, i) => { mesh.setColorAt(i, c.set(this.colors[i % this.colors.length])); return { x: (Math.random() - 0.5) * 3.6, y: 2.7 + Math.random() * 2.6, z: (Math.random() - 0.35) * 1.5, v: 0.55 + Math.random() * 0.45, a: Math.random() * 6, s: 1.5 + Math.random() * 3, w: Math.random() * 6 }; }); this.stage.add(mesh); this.paper = { mesh, bits, t: 0 }; }
  fall(dt) { const P = this.paper; if (!P) return; P.t += dt; const m = new THREE.Matrix4(); const e = new THREE.Euler(); const q = new THREE.Quaternion(); const at = V(); const one = V(1, 1, 1); let live = 0; P.bits.forEach((b, i) => { b.y -= b.v * dt; if (b.y > 0.01) live++; const y = Math.max(b.y, 0.006); const down = b.y <= 0.01; at.set(b.x + (down ? 0 : 0.10 * Math.sin(P.t * b.s * 0.7 + b.w)), y, b.z); e.set(down ? Math.PI / 2 : b.a + P.t * b.s, down ? 0 : P.t * b.s * 0.6, b.w); m.compose(at, q.setFromEuler(e), one); P.mesh.setMatrixAt(i, m); }); P.mesh.instanceMatrix.needsUpdate = true; if (!live && P.t > 12) { P.mesh.geometry.dispose(); P.mesh.material.dispose(); P.mesh.removeFromParent(); this.paper = null; } }

  lightBox(r, y) { const k = this.key; k.position.set(-2.4, y + 4.2, 4.2); k.target.position.set(0, y, 0); Object.assign(k.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 11 }); k.shadow.camera.updateProjectionMatrix(); }
  /** the box of the scene fills the page, tall or wide; what is over goes above (anchor bottom) or to both sides (center) */
  resize(force) {
    const w = Math.max(1, innerWidth); const h = Math.max(1, innerHeight); if (!force && w === this.w && h === this.h && this.dpr === devicePixelRatio) return; this.w = w; this.h = h; this.dpr = devicePixelRatio; const r = this.renderer; r.setPixelRatio(Math.min(devicePixelRatio || 1, RATIO, Math.sqrt(PIXELS / (w * h))) * this.q); r.setSize(w, h, false); const c = this.cam; c.aspect = w / h; const B = this.box; if (B) {
      const t = Math.tan((c.fov / 2) * (Math.PI / 180)); const H = (B.y1 - B.y0) / 2; const d = Math.max(H / t, B.w / 2 / (t * c.aspect)) + 0.25; const see = (d - 0.25) * t; const mid = this.anchor === 'center' ? (B.y0 + B.y1) / 2 : B.y0 + see; const rise = this.eye - mid; const a = clamp(rise / d, -0.24, 0.24); c.position.set(B.side * d * 0.35, mid + a * d, d); c.lookAt(0, mid, 0); } c.updateProjectionMatrix(); c.updateMatrixWorld(); this.still = true;
  }
  step(dt) { this.director?.(dt); for (const p of this.cast) { if (this.gazeAt === 'camera') p.look(this.cam.position); else if (this.name === 'person') p.look(null); p.update(dt); } this.fall(dt); }
  frame(t) {
    requestAnimationFrame(this.frame); if (this.hidden || this.lost || !this.cast.length) { this.last = 0; return; } if (this.paused && !this.still) { this.last = 0; return; } const raw = this.last ? t - this.last : 0; const dt = this.paused ? 0.0001 : raw ? Math.min(0.05, raw / 1000) : 1 / 60; this.last = this.paused ? 0 : t; this.still = false; this.pace(raw); const a = performance.now(); this.step(dt); this.renderer.render(this.scene, this.cam); if (this.fresh) { this.fresh = false; this.post({ type: 'shown', scene: this.name, ids: this.cast.map((p) => p.id) }); }
    const g = this.meter; if (g) { g.n++; g.js += performance.now() - a; const n = performance.now(); if (n - g.t > 1000) { this.post({ type: 'perf', fps: +((g.n * 1000) / (n - g.t)).toFixed(1), js: +(g.js / g.n).toFixed(2), people: +this.cast.reduce((q, p) => q + p.stats.ms, 0).toFixed(3), calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles, q: +this.renderer.getPixelRatio().toFixed(2) }); g.t = n; g.n = 0; g.js = 0; } }
  }
  /** too slow for a while: fewer dots, never more again */
  pace(raw) { const s = this.slow; if (raw <= 0 || raw > 120) return; s.n++; s.sum += raw; if (s.n < 60) return; const avg = s.sum / s.n; s.n = 0; s.sum = 0; if (avg > 20 && this.q > 0.56) { this.q = Math.max(0.55, this.q - (avg > 27 ? 0.25 : 0.15)); this.resize(true); } }
}
const page = (window.__people = new Page()); page.start();
