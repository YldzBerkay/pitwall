// Pit Wall sahnesi: tek sayfa, mesajla yonetilir. Protokol: tools/car/README.md
import * as THREE from 'three';
import { loadCar, PARTS } from './car.js';
import { PATTERNS } from './materials.js';
import { clamp } from './kit.js';
import { SCENES } from './scenes.js';
import { Folk } from './folk.js';
import { Pointer } from './pointer.js';
import CAR from 'pitwall:car';

const RATIO = 2.5, PIXELS = 1.6e6;      // en cok nokta yogunlugu ve toplam piksel

class Stage {
  constructor() {
    const cv = this.canvas = document.getElementById('c'), q = new URLSearchParams(location.search || ''), cfg = window.PITWALL_STAGE || {}; this.transparent = cfg.transparent ?? q.get('bg') === 'transparent';
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0); r.info.autoReset = false; r.debug.checkShaderErrors = !!window.__PW_DEBUG;      // hata sorgusu GPU'yu bekletir; yalniz denemede acik
   
    this.scenes = {}; this.name = null; this.paused = false; this.hidden = document.hidden; this.awake = 2; this.last = 0; this.queue = []; this.q = this._saved(); this.slow = { n: 0, sum: 0 }; this.frames = 0; this.folk = new Folk(this); this.line = new Pointer(this); this._listen(); this._input();
  }
  _saved() { try { const [q, t] = (localStorage.getItem('pw-q') || '').split('|').map(Number); return q && Date.now() - t < 2592e5 ? clamp(q, .55, 1) : 1; } catch { return 1; } }      // 3 gun gecerli
  post(m) { const s = JSON.stringify(m); try { window.ReactNativeWebView?.postMessage(s); } catch {} try { if (window.parent && window.parent !== window) window.parent.postMessage(s, '*'); } catch {} if (this.onpost) this.onpost(m); }
  async start() {
    const T = performance.now(); try { this.car = await loadCar(CAR, this.renderer); } catch (e) { this.post({ type: 'error', message: String(e && e.message || e) }); throw e; }
    this.resize(); new ResizeObserver(() => this.resize()).observe(this.canvas); const first = (window.PITWALL_STAGE || {}).scene || 'garage'; this.setScene({ ...(window.PITWALL_STAGE || {}), scene: first }); if (this.cur.loading) await this.cur.loading;
    // 'ready' oncesi shader'lar arka planda derlenir; ilk kare hazir olunca haber verilir
    try { await Promise.race([this.renderer.compileAsync(this.cur.scene, this.cur.cam), new Promise((r) => setTimeout(r, 12000))]); } catch {} this.step(0); this.cur.render(); this.t0 = Math.round(performance.now() - T);
    const q = this.queue; this.queue = null; q.forEach((m) => this.handle(m)); this._frame = this._frame.bind(this); requestAnimationFrame(this._frame); this.post({ type: 'ready', patterns: PATTERNS, parts: PARTS, scenes: Object.keys(SCENES), ms: this.t0 });
  }
  _listen() {
    const on = (e) => { let m = e.data; if (typeof m === 'string') { if (m[0] !== '{') return; try { m = JSON.parse(m); } catch { return; } } if (!m || typeof m !== 'object' || typeof m.type !== 'string') return; this.queue ? this.queue.push(m) : this.handle(m); }; window.addEventListener('message', on); document.addEventListener('message', on);
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; this.last = 0; this.wake(); }); this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; if (this.cur) this.cur.dirtyShadow = this.cur.dirtyShade = true; this.wake(3); });
  }
  // --- parmaklar: bir parmak dondurur, iki parmak yaklastirir, cift dokunus eve doner
  _input() {
    const c = this.canvas, P = new Map(), S = () => this.cur, X = (e) => e.clientX / this.w * 2 - 1, Y = (e) => 1 - e.clientY / this.h * 2, two = () => { const [a, b] = [...P.values()], k = this.h / this.w; return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(a.x - b.x, (a.y - b.y) * k) || .01]; }; let far = 0, tap = null, multi = false; this.touches = P;
    c.addEventListener('pointerdown', (e) => { if (P.size >= 2) return; P.set(e.pointerId, { x: X(e), y: Y(e), cx: e.clientX, cy: e.clientY }); try { c.setPointerCapture(e.pointerId); } catch {} if (P.size === 1) { far = 0; multi = false; S().grab?.(X(e), Y(e), e.timeStamp); } else { multi = true; S().pinchStart?.(...two()); } this.wake(); });
    c.addEventListener('pointermove', (e) => { const o = P.get(e.pointerId); if (!o) return; const L = e.getCoalescedEvents?.(), q = L && L.length ? L[L.length - 1] : e; far += Math.abs(q.clientX - o.cx) + Math.abs(q.clientY - o.cy); o.cx = q.clientX; o.cy = q.clientY; o.x = X(q); o.y = Y(q); if (P.size === 1) { if (far > 3) S().move?.(o.x, o.y, e.timeStamp); } else S().pinch?.(...two()); });
    const up = (e) => {
      if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (P.size) { S().pinchEnd?.(); const o = [...P.values()][0]; S().grab?.(o.x, o.y, e.timeStamp); return; } if (multi) S().pinchEnd?.(); S().release?.(e.timeStamp);
      if (far < 8 && !multi && e.type === 'pointerup' && S().tap?.(X(e), Y(e))) return; if (far < 8 && !multi && e.type === 'pointerup') { if (tap && e.timeStamp - tap.t < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 40) { tap = null; S().home?.(); return; } tap = { t: e.timeStamp, x: e.clientX, y: e.clientY }; this.post({ type: 'tap', scene: this.name, x: e.clientX / this.w, y: e.clientY / this.h }); }
    }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', (e) => { e.preventDefault(); S().wheel?.(X(e), Y(e), Math.exp(-e.deltaY * .0016)); }, { passive: false });
  }
  // olcu tuvalin kendisinden: telefonda innerHeight sayfadan sonra yenilenebiliyor, resim o arada basik kaliyordu
  resize() { const w = Math.max(1, this.canvas.clientWidth || innerWidth), h = Math.max(1, this.canvas.clientHeight || innerHeight); if (w === this.w && h === this.h && this.dpr === devicePixelRatio) return; this.w = w; this.h = h; this.dpr = devicePixelRatio; this._ratio(); this.cur?.resize(w, h); this.wake(); }
  _ratio() { const p = Math.min(devicePixelRatio || 1, RATIO, Math.sqrt(PIXELS / (this.w * this.h))) * this.q; this.renderer.setPixelRatio(p); this.renderer.setSize(this.w, this.h, false); }
  // Kareler yavassa cozunurluk bir basamak iner; hep hareket bitince, goz onunde degil. Hizlanma olmadiysa
  // sebep ekran degildir (dusuk guc modu, mesgul cihaz): eski netlige doner ve bir daha denemez.
  _pace(raw) {
    const s = this.slow; if (raw <= 0 || raw > 120 || this.lower) return; s.n++; s.sum += raw; if (s.n < 50) return; const avg = s.sum / s.n, T = this.trial; s.n = 0; s.sum = 0;
    if (T) { this.trial = null; if (avg > T.avg * .88) { this.lower = T.q; this.fixed = true; } else try { localStorage.setItem('pw-q', this.q.toFixed(2) + '|' + Date.now()); } catch {} return; }
    if (!this.fixed && avg > 19.5 && this.q > .56) { this.lower = Math.max(.55, this.q - (avg > 26 ? .25 : .15)); this.want = { avg, q: this.q }; }
  }
  _lower() { if (!this.lower || this.touches.size) return; this.q = this.lower; this.lower = 0; this.trial = this.want; this.want = null; this.slow.n = this.slow.sum = 0; this._ratio(); }
  wake(n = 2) { this.awake = Math.max(this.awake, n); if (this.paused) this.still = true; }
  // goruntu durulunca bir kez; degismediyse yollanmaz
  sendAnchors() { if (!this.car || !this.cur?.anchors || !this.w) return; const m = { type: 'anchors', scene: this.name, ...this.cur.anchors() }, k = JSON.stringify(m); if (k === this.lastA) return; this.lastA = k; this.post(m); }
  setScene(m) { const n = SCENES[m.scene] ? m.scene : 'studio', S = (this.scenes[n] ||= new SCENES[n](this)), same = this.cur === S; if (!same) this.cur?.leave?.(); this.cur = S; this.name = n; S.config?.(m); if (!same) S.enter(this.focus); if (S.people && this.crowd && S.crowd !== this.crowd) { S.people(this.crowd); S.crowd = this.crowd; } S.resize(this.w, this.h); S.recolor?.(); this.lastA = null; this.wake(3); }
  handle(m) {
    const S = this.cur; switch (m.type) {
      case 'scene': if (m.transparent !== undefined) this.transparent = !!m.transparent; this.setScene(m); break;
      case 'car': if (S.car_) { S.car_(m); break; } this.car.apply(m); S.recolor?.(); S.dirtyShadow = true; this.wake(3); break;
      case 'pointer': this.line.set(m); this.wake(); break;       // etiketten parcaya cizgi: {part, x, y, up} ekran payi; x yoksa cizgi kalkar
      case 'focus': this.focus = m.part || null; S.setFocus?.(this.focus); break;       // studyo disinda akilda tutulur
      case 'fit': { if (!PARTS.includes(m.part)) break; const ph = clamp(m.phase | 0, 1, 5); if (S.fit) S.fit(m.part, ph); else { this.car.setPart(m.part, ph); S.dirtyShadow = true; this.wake(3); this.post({ type: 'fitted', part: m.part, phase: ph }); } break; }
      case 'people': this.crowd = { ...this.crowd, ...m }; if (S.people) { S.people(m); S.crowd = this.crowd; } break;       // garaj disindayken akilda tutulur
      case 'title': (S.title ? S : (this.scenes.title ||= new SCENES.title(this))).title(m); break;
      case 'pit': (S.pit ? S : (this.scenes.pit ||= new SCENES.pit(this))).pit(m); break;       // lobi: garajlar ve hangisinin onunde durulacagi
      case 'part': this.folk.part(m); break;
      case 'aero': this.aeroTo = m.mode === 'straight' ? 1 : 0; this.wake(); break;
      case 'explode': S.explodeTo?.(m.on === false ? 0 : 1); break;
      case 'pause': this.paused = true; this.still = true; break;
      case 'play': this.paused = false; this.last = 0; this.wake(3); break;
      case 'perf': this.meter = m.on === false ? null : { t: performance.now(), n: 0, js: 0, calls: 0, tris: 0 }; this.wake(); break;
      case 'snapshot': this.post({ type: 'snapshot', id: m.id, dataUrl: this.snapshot(m) }); break;
      case 'camera': S.debugCam = m.off ? null : m; this.wake(3); break;       // yalniz gelistirme
      default: break;
    }
  }
  step(dt) {
    const S = this.cur, c = this.car; let live = false; if (this.aeroTo !== undefined && Math.abs(c.aero - this.aeroTo) > .001) { const d = this.aeroTo - c.aero; c.setAero(Math.abs(d) < .01 ? this.aeroTo : c.aero + d * (1 - Math.exp(-dt * 9))); live = true; }
    if (S.update(dt)) live = true; if (c.bones() && !S.endless) S.dirtyShadow = true; const q = S.debugCam; if (q) { const k = S.cam; k.position.set(...q.pos); k.up.set(...(q.up || [0, 1, 0])); if (q.fov) k.fov = q.fov; k.updateProjectionMatrix(); k.lookAt(...q.target); k.updateMatrixWorld(); } return live;
  }
  _frame(t) {
    requestAnimationFrame(this._frame); if (this.hidden || this.lost) { this.last = 0; return; } if (this.canvas.clientWidth !== this.w || this.canvas.clientHeight !== this.h) this.resize();
    if (this.paused) { this.last = 0; if (this.still) { this.still = false; for (let i = 0; i < 40 && this.step(.2) && !this.cur.endless; i++); this.cur.render(); this.frames++; this.line.draw(9); this.sendAnchors(); } return; }
    const idle = this.awake <= 0 && !this.touches.size; if (idle && !this.cur.alive) { this.last = 0; if (this.meter) this._report(); return; } if (idle && this.last && t - this.last < 27) return;       // yalniz insanlar kipirdiyorsa 30 kare yeter
    const raw = this.last ? t - this.last : 0, dt = raw ? Math.min(.05, raw / 1000) : 1 / 60; this.last = t; if (!idle) this._pace(raw);
    if (this.lower && (this.cur.endless ? !this.cur.busy : this.awake === 1)) this._lower(); const a = performance.now(), info = this.renderer.info; info.reset(); const live = this.step(dt); this.cur.render(); this.frames++; if (this.line.draw(dt)) this.wake(); const was = this.awake; this.awake = live || this.touches.size ? 2 : Math.max(0, was - 1); const g = this.meter; if (g) { g.n++; g.js += performance.now() - a; g.calls = info.render.calls; g.tris = info.render.triangles; this._report(); } if (this.awake <= 0 && (was > 0 || !this.lastA)) this.sendAnchors();
  }
  // {type:'perf', on:true}: saniyede bir gercek kare hizi ve maliyet
  _report() { const g = this.meter, n = performance.now(); if (n - g.t < 1000) return; const f = g.n * 1000 / (n - g.t); this.post({ type: 'perf', scene: this.name, fps: +f.toFixed(1), js: +(g.js / Math.max(1, g.n)).toFixed(2), calls: g.calls, tris: g.tris, q: +(this.renderer.getPixelRatio()).toFixed(2) }); g.t = n; g.n = 0; g.js = 0; }

  // camera: {pos,target,up?,fov} ya da {az,el,fov,top?}; only: tek parca; shadow: yer golgesi; carHidden: bos sahne
  snapshot({ width = 900, height = 600, transparent, mime = 'image/png', quality = .9, camera, only, shadow = true, carHidden, clip }) {
    const r = this.renderer, S = this.cur, car = this.car, ot = this.transparent, w0 = this.w, h0 = this.h, back = [], hide = (o) => { if (o && o.visible) { o.visible = false; back.push(o); } }; if (transparent !== undefined) { this.transparent = transparent; S.recolor?.(); }
    this.w = width; this.h = height; r.setPixelRatio(1); r.setSize(width, height, false); S.resize(width, height); this.step(0); if (only) { car.only = only; car.compose(); } if (carHidden) [car.root, car.blob, car.ghost, S.stand, S.standC].forEach(hide); car.R.uLift.value = only ? .8 : 0; if (clip) r.clippingPlanes = clip.map((c) => new THREE.Plane(new THREE.Vector3(c[0], c[1], c[2]), c[3])); if (!shadow) hide(S.floor); S.dirtyShadow = true;
    if (camera) {
      const c = S.cam; c.fov = camera.fov || c.fov; if (camera.pos) { c.position.set(...camera.pos); c.up.set(...(camera.up || [0, 1, 0])); c.lookAt(...camera.target); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
      else { const P = car.points(9, clip), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of P) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } const v = S.view, t = v.t.toArray(); v.t.set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2); v.lens(c.fov, width / height); c.updateProjectionMatrix(); v.az = camera.top ? 90 : camera.az; v.el = camera.top ? 89.9 : camera.el; const f = v.frame(P, camera.box || [-.97, .97, -.96, .96], v.az, v.el); v.D = f[0]; v.sx = f[1]; v.sy = f[2]; v.apply(c); v.t.fromArray(t); }
    }
    S.render(); const url = this.canvas.toDataURL(mime, quality); car.R.uLift.value = 0; r.clippingPlanes = []; back.forEach((o) => (o.visible = true)); if (only) { car.only = null; car.compose(); } if (camera) S.cam.up.set(0, 1, 0); this.transparent = ot; S.recolor?.(); this.w = w0; this.h = h0; this._ratio(); S.w = 0; S.resize(w0, h0); S.dirtyShadow = true; this.wake(3); return url;
  }
}
const st = window.__stage = new Stage(); st.start();
