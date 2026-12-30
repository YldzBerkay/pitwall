// Canli insanlar: karakterlerin kendisi tools/characters/live/people.js'ten gelir.
// Dosyalar sayfada degildir: {type:'need', names} ile istenir, {type:'part', name, data} ile gelir.
import * as THREE from 'three';
import { makePerson, CAST } from '../../../characters/live/people.js';
import { bytes } from './buffers.js';
export { CAST };

export class Folk {
  constructor(st) { this.st = st; this.box = new Map(); this.ask = new Set(); this.rnd = Math.random; }
  file(name) { // bir kez istenir, herkes paylasir
    let f = this.box.get(name); if (f) return f.p; f = {}; f.p = new Promise((ok) => { f.ok = ok; }); this.box.set(name, f); this.ask.add(name); if (!this.timer) this.timer = setTimeout(() => this._send(), 0); return f.p;
  }
  _send() { this.timer = 0; const n = [...this.ask]; this.ask.clear(); if (!n.length) return; this.st.post({ type: 'need', names: n }); setTimeout(() => { const late = n.filter((k) => !this.box.get(k).done && !this.box.get(k).again); if (late.length) { late.forEach((k) => (this.box.get(k).again = true)); this.st.post({ type: 'need', names: late }); } }, 6000); }
  part(m) { let f = this.box.get(m.name); if (!f) { f = {}; f.p = new Promise((ok) => { f.ok = ok; }); this.box.set(m.name, f); } if (f.done || !m.data) return; f.done = true; const b = bytes(String(m.data).replace(/^data:[^,]*,/, '')); f.ok(b.byteOffset || b.byteLength !== b.buffer.byteLength ? b.slice().buffer : b.buffer); }
  async make(id) { const spec = CAST.find((p) => p.id === id); if (!spec) return null; const p = await makePerson(spec, (n) => this.file(n)); p.object.traverse((o) => { o.castShadow = false; o.receiveShadow = false; }); return p; }
}

// Bir yerde duran ya da is yapan kisi. where: {x, y, z, yaw}; job: 'stand' | 'kneel' | 'walk'
export class Actor {
  constructor(person, job, where) { this.p = person; this.job = job; this.t = 0; this.next = 1 + Math.random() * 2; this.eye = new THREE.Vector3(); this.put(where); }
  put(w) { this.w = w; const o = this.p.object; o.position.set(w.x, w.y || 0, w.z); o.rotation.y = w.yaw || 0; if (this.job === 'walk') this.leg = null; }
  head(v) { return v.set(this.w.x, (this.w.y || 0) + this.p.spec.height * .92, this.w.z); }
  // bakislar: arabaya, yanindakine, bazen kameraya
  glance(car, cam, others) {
    const r = Math.random(), v = this.eye; if (r < .42) v.copy(car).add(tmp.set((Math.random() - .5) * 2.4, (Math.random() - .3) * .4, (Math.random() - .5) * .6)); else if (r < .64 && others.length) { const o = others[Math.floor(Math.random() * others.length)]; o.head(v); } else if (r < .80) v.copy(cam); else { this.p.look(null); this.next = 1.6 + Math.random() * 2.6; return; } this.p.look(v); this.next = 1.8 + Math.random() * 3.6;
  }
  update(dt, car, cam, all) {
    this.t += dt; if (this.job === 'walk') this._walk(dt); else if (this.job === 'work') { const c = this.p.cur, at = c ? c.t % c.c.s : 0; if (this.was < 1 && at >= 1) this.hit?.(1.1); else if (this.was < 2.8 && at >= 2.8) this.hit?.(.5); this.was = at; } else if ((this.job === 'stand' || this.job === 'sit') && (this.next -= dt) <= 0) this.glance(car, cam, all.filter((a) => a !== this && a.job === 'stand')); return this.p.update(dt);
  }
  // arkada iki uc arasinda gider gelir, uclarda durup bakinir
  _walk(dt) {
    const w = this.w, o = this.p.object; if (!this.leg) { this.leg = { d: 1, s: 0, wait: 1.2 + Math.random() }; o.position.set(w.x, 0, w.z); this.p.play('idle_a', { fade: 0 }); } const L = this.leg, len = Math.abs(w.x2 - w.x), dir = Math.sign(w.x2 - w.x) * L.d, turn = (to) => { let d = to - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * (1 - Math.exp(-dt * 6)); };
    if (L.wait > 0) { L.wait -= dt; turn((w.yaw || 0)); if (L.wait <= 0) this.p.play('walk', { fade: .3 }); return; } turn(dir > 0 ? Math.PI / 2 : -Math.PI / 2); const v = this.p.stride / this.p.moves.walk.s; L.s += v * dt; const s = Math.min(1, L.s / len); o.position.x = L.d > 0 ? w.x + (w.x2 - w.x) * s : w.x2 + (w.x - w.x2) * s;
    if (s >= 1) { L.s = 0; L.d *= -1; L.wait = 2.5 + Math.random() * 4; this.p.play('idle_a', { fade: .35 }); }
  }
}
const tmp = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), S0 = new THREE.Vector3();

// Ayak golgeleri: iki ayak + govdenin yumusak golgesi, tek cizim
export class Feet {
  constructor(max = 6) {
    this.max = max; this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main(){ float r = dot(u, u); gl_FragColor = vec4(0., 0., 0., .58 * pow(max(0., 1. - r), 1.6)); }' }), max * 3); this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  update(actors) {
    let n = 0; const put = (x, y, z, sx, sz) => { M4.compose(tmp.set(x, y, z), Q0, S0.set(sx, 1, sz)); this.mesh.setMatrixAt(n++, M4); };
    for (const a of actors) { if (n / 3 >= this.max) break; const F = a.p.frame, inner = a.p.inner; let mx = 0, mz = 0; const y = a.p.object.position.y + .006; for (const b of ['leftFoot', 'rightFoot']) { const i = F.at[b] * 12; tmp.set(F.W[i + 3], F.W[i + 7], F.W[i + 11]); inner.localToWorld(tmp); const x = tmp.x, z = tmp.z, h = Math.max(0, tmp.y - y - .09), k = 1 + h * 2; mx += x / 2; mz += z / 2; put(x, y, z + .03, .27 * k, .36 * k); } put(mx + .05, y, mz, a.job === 'kneel' ? 1.0 : .82, a.job === 'kneel' ? .9 : .66); }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = n > 0;
  }
}

// Sahnenin insanlari: kim, nerede, ne yapiyor. Gec gelen eski istek yenisini ezmez.
export class Cast {
  constructor(st, scene, car) { this.st = st; this.scene = scene; this.car = car; this.at = {}; this.tok = {}; this.feet = new Feet(8); this.feet.mesh.renderOrder = -2; scene.add(this.feet.mesh); this.colors = null; }
  get list() { return Object.values(this.at); }
  async set(slot, want, job, where) {
    const t = (this.tok[slot] = (this.tok[slot] || 0) + 1), old = this.at[slot]; if (!want) { this._drop(slot); return; }
    if (old && old.p.id === want.id) { old.job = job; old.put(where); if (want.clip && old.clip !== want.clip) { old.clip = want.clip; old.p.play(want.clip); } return; }
    let p; try { p = await this.st.folk.make(want.id); } catch (e) { this.st.post({ type: 'error', message: 'insan: ' + (e && e.message || e) }); return; } if (!p) { this.st.post({ type: 'error', message: 'insan yok: ' + want.id }); return; } if (this.tok[slot] !== t) { p.dispose(); return; }
    if (this.colors) p.dress(this.colors); const clip = want.clip && p.clips.includes(want.clip) ? want.clip : job === 'kneel' && p.clips.includes('kneel_work') ? 'kneel_work' : 'idle_a'; p.play(clip, { fade: 0, at: slot.length * .7 }); const a = new Actor(p, job, where); a.clip = want.clip; a.hit = (s) => this.st.post({ type: 'work', seconds: s }); p.update(.016);
    try { await this.st.renderer.compileAsync(p.object, this.st.cur.cam, this.scene); } catch {} if (this.tok[slot] !== t) { p.dispose(); return; } this._drop(slot); this.at[slot] = a; this.scene.add(p.object); this.st.wake(3); this.onset?.();
  }
  _drop(slot) { const a = this.at[slot]; if (!a) return; delete this.at[slot]; this.scene.remove(a.p.object); a.p.dispose(); this.st.wake(3); }
  dress(c) { this.colors = { primary: c.primary, secondary: c.secondary, accent: c.accent }; for (const a of this.list) a.p.dress(this.colors); }
  update(dt, cam) { const L = this.list; if (!L.length) { this.feet.mesh.visible = false; return false; } for (const a of L) a.update(dt || .001, this.car, cam.position, L); this.feet.update(L); return true; }
}
