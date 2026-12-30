// Pit Wall sahnesi: tek sayfa, mesajla yonetilir. Protokol: tools/car/README.md
import * as THREE from 'three';
import { loadCar, PARTS } from './car.js';
import { U, PATTERNS } from './materials.js';
import { frame, shift2 } from './kit.js';
import { SCENES } from './scenes.js';
import GLB from 'pitwall:car';

const b64 = (s) => { const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a.buffer; };

class Stage {
  constructor() {
    this.U = U; const cv = document.getElementById('c'); this.canvas = cv; const q = new URLSearchParams(location.search || ''); const cfg = window.PITWALL_STAGE || {};
    this.transparent = cfg.transparent ?? q.get('bg') === 'transparent';
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0);
    this.scenes = {}; this.name = null; this.paused = false; this.hidden = document.hidden; this.awake = 2; this.last = 0; this.queue = []; this.q = 1; this.cnt = 0;
    this._listen(); this._input();
  }
  post(m) { const s = JSON.stringify(m); try { window.ReactNativeWebView?.postMessage(s); } catch {} try { if (window.parent && window.parent !== window) window.parent.postMessage(s, '*'); } catch {} if (this.onpost) this.onpost(m); }
  async start() {
    const T = performance.now(); try { this.car = await loadCar(b64(GLB), this.renderer); } catch (e) { this.post({ type: 'error', message: String(e && e.message || e) }); throw e; }
    this.resize(); new ResizeObserver(() => this.resize()).observe(document.documentElement);
    // 'ready' oncesi: hem studyo hem garaj shader'lari (ayni isik duzeni) arka planda derlenir; ilk kare hazir olunca haber verilir
    const first = (window.PITWALL_STAGE || {}).scene || 'garage'; this.setScene({ scene: first }); if (this.cur.loading) await this.cur.loading; try { await Promise.race([this.renderer.compileAsync(this.cur.scene, this.cur.cam), new Promise((r) => setTimeout(r, 12000))]); } catch {}
    this.step(0); this.cur.render(); this.t0 = Math.round(performance.now() - T);
    const q = this.queue; this.queue = null; q.forEach((m) => this.handle(m)); this._frame = this._frame.bind(this); requestAnimationFrame(this._frame); this.post({ type: 'ready', patterns: PATTERNS, parts: PARTS, ms: this.t0 });
  }
  _listen() {
    const on = (e) => { let m = e.data; if (typeof m === 'string') { if (m[0] !== '{') return; try { m = JSON.parse(m); } catch { return; } } if (!m || typeof m !== 'object' || typeof m.type !== 'string') return; this.queue ? this.queue.push(m) : this.handle(m); };
    window.addEventListener('message', on); document.addEventListener('message', on);
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; this.last = 0; this.wake(); });
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.cur && (this.cur.dirtyShadow = true); this.wake(); });
  }
  _input() {
    const c = this.canvas, P = new Map(); let pd = 0; const S = () => this.cur;
    c.addEventListener('pointerdown', (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); try { c.setPointerCapture(e.pointerId); } catch {} pd = 0; this.moved = 0; });
    c.addEventListener('pointermove', (e) => { const o = P.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]); this.moved = (this.moved || 0) + Math.abs(dx) + Math.abs(dy);
      if (P.size === 1) S().drag?.(dx * 390 / Math.min(innerWidth, 700), dy); else if (P.size === 2) { const [a, b] = [...P.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) S().pinch?.(pd / d); pd = d; } });
    const up = (e) => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); pd = 0; S().release?.(); if ((this.moved || 0) < 6 && e.type === 'pointerup') this.post({ type: 'tap', scene: this.name, x: e.clientX / innerWidth, y: e.clientY / innerHeight }); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); S().pinch?.(Math.exp(e.deltaY * .001)); }, { passive: false });
  }
  resize() { const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight); this.w = w; this.h = h; this._ratio(); this.cur?.resize(w, h); this.wake(); }
  _ratio() { this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1) * this.q); this.renderer.setSize(this.w, this.h, false); }
  wake(n = 2) { this.awake = Math.max(this.awake, n); if (this.paused) this.still = true; }
  requestDecals() { this.car._paintDecals(); }
  // goruntu durulunca bir kez; degismediyse yollanmaz
  sendAnchors(force) { if (!this.car || !this.cur?.anchors || !this.w) return; const m = { type: 'anchors', scene: this.name, ...this.cur.anchors() }, k = JSON.stringify(m); if (!force && k === this.lastA) return; this.lastA = k; this.post(m); }
  setScene(m) {
    const n = SCENES[m.scene] ? m.scene : 'studio'; const S = (this.scenes[n] ||= new SCENES[n](this)); const same = this.cur === S; if (!same) this.cur?.leave?.(); this.cur = S; this.name = n; S.config?.(m); if (!same) S.enter(this.focus); S.resize(this.w, this.h); S.recolor?.(); this.lastA = null; this.wake(3);
  }
  handle(m) {
    const S = this.cur; switch (m.type) {
      case 'scene': if (m.transparent !== undefined) this.transparent = !!m.transparent; this.setScene(m); break;
      case 'car': this.car.apply(m); S.recolor?.(); S.dirtyShadow = true; this.wake(3); break;
      case 'focus': this.focus = m.part || null; S.setFocus?.(this.focus); break;       // studyo disinda akilda tutulur
      case 'fit': { if (!PARTS.includes(m.part)) break; const ph = Math.min(5, Math.max(1, m.phase | 0)); if (S.fit) S.fit(m.part, ph); else { this.car.apply({ parts: { [m.part]: ph } }); S.dirtyShadow = true; this.wake(3); this.post({ type: 'fitted', part: m.part, phase: ph }); } break; }
      case 'people': (this.scenes.garage ||= new SCENES.garage(this)).people(m); break;
      case 'aero': this.aeroTo = m.mode === 'straight' ? 1 : 0; this.wake(); break;
      case 'explode': S.explodeTo?.(m.on === false ? 0 : 1); break;
      case 'pause': this.paused = true; this.still = true; break;
      case 'play': this.paused = false; this.last = 0; this.wake(3); break;
      case 'snapshot': this.post({ type: 'snapshot', id: m.id, dataUrl: this.snapshot(m) }); break;
      case 'camera': S.debugCam = m; this.wake(3); break;       // yalniz gelistirme
      default: break;
    }
  }
  step(dt) {
    let live = false; if (this.aeroTo !== undefined && Math.abs(this.car.aero - this.aeroTo) > .001) { const d = this.aeroTo - this.car.aero; this.car.setAero(Math.abs(d) < .01 ? this.aeroTo : this.car.aero + d * Math.min(1, dt * 9)); if (this.cur) this.cur.dirtyShadow = true; live = true; }
    if (this.cur.update(dt)) live = true; const dc = this.cur.debugCam; if (dc) { const c = this.cur.cam; c.position.set(...dc.pos); c.up.set(...(dc.up || [0, 1, 0])); if (dc.fov) { c.fov = dc.fov; c.updateProjectionMatrix(); } c.lookAt(...dc.target); } return live;
  }
  _frame(t) {
    requestAnimationFrame(this._frame); if (this.hidden || this.lost) { this.last = 0; return; }
    if (this.paused) { this.last = 0; if (this.still) { this.still = false; for (let i = 0; i < 40 && this.step(.2) && !this.cur.endless; i++); this.cur.render(); this.sendAnchors(); } return; }
    const dt = this.last ? Math.min(.05, (t - this.last) / 1000) : 1 / 60; if (this.awake <= 0) { this.last = 0; return; }
    // hareket surerken cihaz yetisemiyorsa cozunurluk kademeli duser; durunca tam cozunurlukte son bir kare
    const raw = this.last ? t - this.last : 0; if (raw > 0 && raw < 120) { this.avg = (this.avg || 16) * .93 + raw * .07; if (++this.cnt > 24) { if (this.avg > 20.5 && this.q > .56) { this.q = Math.max(.55, this.q - .12); this._ratio(); this.cnt = 0; } else if (this.avg < 14 && this.q < 1 && this.cnt > 240) { this.q = Math.min(1, this.q + .12); this._ratio(); this.cnt = 0; } } }
    this.last = t; const live = this.step(dt); if (!live && this.awake === 1 && this.q < 1) { const q = this.q; this.q = 1; this._ratio(); this.cur.render(); this.q = q; this.sharp = true; this.awake = 0; this.last = 0; this.sendAnchors(); return; } if (this.sharp) { this.sharp = false; this._ratio(); }
    this.cur.render(); this.frames = (this.frames || 0) + 1; this.awake = live ? 2 : this.awake - 1; if (this.awake <= 0) this.sendAnchors();
  }
  // camera: {pos,target,up?,fov} ya da {az,el,fov}; only: tek parca; shadow: yer golgesi; carHidden: bos sahne
  snapshot({ width = 900, height = 600, transparent, mime = 'image/png', quality = .9, camera, only, shadow = true, carHidden, clip }) {
    const r = this.renderer, ot = this.transparent, S = this.cur, w0 = this.w, h0 = this.h, back = []; const hide = (o) => { if (o.visible) { o.visible = false; back.push(o); } };
    if (transparent !== undefined) { this.transparent = transparent; S.recolor?.(); } r.setPixelRatio(1); r.setSize(width, height, false); S.resize(width, height); this.step(0);
    const car = this.car; if (only) { const keep = new Set(car.part(only, car.state.parts[only])); if (only === 'suspension') for (const k of ['FL', 'FR']) keep.add(car.wheels[k]); const walk = (o) => { if (keep.has(o)) return true; let any = false; for (const c of o.children) if (walk(c)) any = true; if (!any) hide(o); return any; }; walk(car.scene); if (only === 'suspension') for (const o of keep) if (/_R[LR]$/.test(o.name)) hide(o); }
    if (carHidden) hide(car.root); this.U.uLift.value = only ? .8 : 0; if (clip) r.clippingPlanes = clip.map((c) => new THREE.Plane(new THREE.Vector3(c[0], c[1], c[2]), c[3])); if (!shadow && S.floor) hide(S.floor); S.dirtyShadow = true;
    if (camera) { const c = S.cam, od = S.debugCam; if (camera.pos) { S.debugCam = camera; this.step(0); S.debugCam = od; c.fov = camera.fov || c.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); } else { const b = new THREE.Box3(); car.root.updateWorldMatrix(true, true); car.root.traverseVisible((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } }); const P = [], t = b.getCenter(new THREE.Vector3()); car.root.traverseVisible((o) => { if (!o.isMesh) return; const g = o.geometry.attributes.position; for (let i = 0; i < g.count; i += 7) { const v = new THREE.Vector3().fromBufferAttribute(g, i).applyMatrix4(o.matrixWorld); if (!clip || r.clippingPlanes.every((k) => k.distanceToPoint(v) > 0)) P.push(v); } }); if (clip) { b.setFromPoints(P); b.getCenter(t); }
        c.fov = camera.fov || 24; c.updateProjectionMatrix(); const D = Math.PI / 180, d = new THREE.Vector3(Math.cos(camera.az * D) * Math.cos(camera.el * D), Math.sin(camera.el * D), Math.sin(camera.az * D) * Math.cos(camera.el * D)); if (camera.top) { d.set(0, 1, 0); c.up.set(0, 0, -1); } const f = frame(c, t, d, P, camera.box || [-.97, .97, -.96, .96]); c.position.copy(t).addScaledVector(d, f.D); c.lookAt(t); c.updateProjectionMatrix(); shift2(c, f.sx, f.sy); c.updateMatrixWorld(); } }
    S.render(); const url = this.canvas.toDataURL(mime, quality); this.U.uLift.value = 0; r.clippingPlanes = []; back.forEach((o) => (o.visible = true)); if (camera) { S.cam.up.set(0, 1, 0); S.cam.clearViewOffset(); }
    this.transparent = ot; S.recolor?.(); this.w = w0; this.h = h0; this._ratio(); S.resize(w0, h0); S.dirtyShadow = true; this.wake(3); return url;
  }
}
const st = window.__stage = new Stage(); st.start();
