// GLB -> oynatilabilir arac: parca evreleri, renkler, sponsorlar, aktif kanat, tekerlekler.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makeMaterials, miniMaterials, probeLivery, PATTERNS, TYRES, U } from './materials.js';
import { drawSponsor, drawNumber } from './decals.js';

export const PARTS = ['frontWing', 'floor', 'sidepod', 'rearWing', 'suspension', 'powerUnit'];
export const DEFAULT = {
  colors: { primary: '#0B5FD9', secondary: '#FFFFFF', accent: '#FF7A1A' }, pattern: 'sweep', number: 7,
  parts: { frontWing: 1, floor: 1, sidepod: 1, rearWing: 1, suspension: 1, powerUnit: 1 }, tyre: 'soft', sponsors: {}, helmet: null,
};
const lin = (hex) => new THREE.Color(hex);
const lum = (c) => c.r * .2126 + c.g * .7152 + c.b * .0722;

export async function loadCar(buffer, renderer) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(buffer, '');
  const car = new Car(gltf.scene, renderer); return car;
}

class Car {
  constructor(scene, renderer) {
    this.M = makeMaterials(); this.mini = miniMaterials(); this.meshes = []; this.root = new THREE.Group(); this.root.add(scene); scene.updateMatrixWorld(true);
    this.parts = {}; this.decals = {}; this.wheels = {}; this.hubs = {}; this.flaps = { front: [], rear: [] }; this.state = structuredClone(DEFAULT);
    this.aero = 0; this.renderer = renderer;
    const inv = scene.matrixWorld.clone().invert(), m4 = new THREE.Matrix4(), v = new THREE.Vector3();
    scene.traverse((o) => {
      const mm = o.name.match(/^(frontWing|floor|sidepod|rearWing|suspension|powerUnit)_(\d)$/);
      if (mm) (this.parts[mm[1]] ||= {})[mm[2]] = [o];
      if (/^wheel_/.test(o.name)) this.wheels[o.name.slice(6)] = o;
      if (/^hub_/.test(o.name)) this.hubs[o.name.slice(4)] = o;
      if (/^flapFront_\d$/.test(o.name)) this.flaps.front.push(o);
      if (/^flapRear_\d$/.test(o.name)) this.flaps.rear.push(o);
    });
    scene.traverse((o) => { const mm = o.name.match(/^(brake|cover)_(\d)_(FL|FR|RL|RR)$/); if (mm) (this.parts.suspension ||= {})[mm[2]]?.push(o); });
    const seen = new Map();
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const mat = o.material.name; let host = o; while (host.parent && !host.name.match(/_/)) host = host.parent;
      let up = o, ud = null; while (up) { if (up.userData && up.userData.decal) { ud = up.userData; break; } up = up.parent; }
      o.frustumCulled = false; if (!ud) o.onBeforeRender = (r, sc, cam, geo, mt) => { if (mt === this.mini.flat) { mt.uniforms.col.value.copy(o.userData.m.color).multiplyScalar(o.userData.m.emissiveIntensity > 1 ? 4 : 1); mt.uniformsNeedUpdate = true; } };
      if (ud) { this._decal(o, ud); return; }
      const g = o.geometry; const local = this._in(o, /^(wheel|hub|brake|cover)_/);
      if (!g.attributes.aRest) {
        const pos = g.attributes.position, n = pos.count, R = new Float32Array(n * 3);
        // tekerlek uzerindekiler icin yerel (mil merkezli) konum, digerleri icin arac konumu
        if (local) m4.copy(local.matrixWorld).invert().multiply(o.matrixWorld); else m4.multiplyMatrices(inv, o.matrixWorld);
        for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m4); R[i * 3] = v.x; R[i * 3 + 1] = v.y; R[i * 3 + 2] = v.z; }
        g.setAttribute('aRest', new THREE.BufferAttribute(R, 3));
        const c = g.attributes.color; const B = new Uint8Array(n * 4);
        for (let i = 0; i < n; i++) { B[i * 4] = c ? c.getX(i) * 255 : 255; B[i * 4 + 1] = c ? c.getY(i) * 255 : 0; B[i * 4 + 2] = c ? c.getZ(i) * 255 : 0; }
        g.setAttribute('aBake', new THREE.BufferAttribute(B, 4, true)); g.deleteAttribute('color');
      }
      const nm = this._name(o);
      let M = this.M[mat] || this.M.Dark;
      if (mat === 'TyreBand') M = /^tyre/.test(nm) ? this.M.TyreBand : this.M.Accent;
      if (mat === 'Light' && /cockpit/.test(nm)) M = this.M.Screen;
      if (mat === 'Suit' && /cockpit/.test(nm)) M = this.M.Headrest;
      o.material = M; o.castShadow = true; o.receiveShadow = true; this.meshes.push(o);
    });
    this.scene = scene; this.apply({});
  }
  _name(o) { while (o && !/_/.test(o.name)) o = o.parent; return o ? o.name : ''; }
  _in(o, re) { while (o) { if (re.test(o.name)) return o; o = o.parent; } return null; }
  _decal(o, ud) {
    const cv = document.createElement('canvas'); const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
    const key = ud.zone_name; const d = (this.decals[key] ||= { list: [], aspect: ud.aspect });
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .30, envMapIntensity: .75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
    this._probe(o, key); o.material = m; o.renderOrder = 2; o.receiveShadow = true; o.castShadow = false; d.list.push({ mesh: o, cv, t, aspect: ud.aspect });
  }

  // yamanin 5 noktasi: altindaki boya rengini ogrenmek icin
  _probe(o, key) {
    const z = { noseTop: 0, numberNose: 0, frontWingFlap: 3.5, sidepodL: 2, sidepodR: 2, engineCoverL: 5, engineCoverR: 5, numberCoverL: 5, numberCoverR: 5, rearWingMain: 4.5, rearWingEndplateL: 4, rearWingEndplateR: 4, halo: 8, mirrors: 9 }[key] ?? 0;
    const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), out = [];
    for (let k = 0; k < 9; k++) { const i = Math.floor((k + .5) / 9 * p.count); v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); w.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); out.push({ p: [v.x, v.y, v.z], n: [w.x, w.y, w.z], zone: z }); } o.userData.probe = out;
  }

  part(name, phase) { return this.parts[name]?.[phase] || []; }
  showPart(name, phase) { for (let n = 1; n <= 5; n++) for (const o of this.part(name, n)) o.visible = n === phase; if (name === 'suspension') this._rims(phase); }
  _rims(phase) { for (const k in this.wheels) this.wheels[k].traverse((o) => { if (/^spokes/.test(o.name)) o.visible = phase <= 1; }); }

  apply(cfg) {
    const s = this.state;
    if (cfg.colors) Object.assign(s.colors, cfg.colors);
    if (cfg.parts) Object.assign(s.parts, cfg.parts);
    for (const k of ['pattern', 'number', 'tyre', 'helmet']) if (cfg[k] !== undefined && cfg[k] !== null) s[k] = cfg[k];
    if (cfg.sponsors) Object.assign(s.sponsors, cfg.sponsors);
    U.uP.value.copy(lin(s.colors.primary)); U.uS.value.copy(lin(s.colors.secondary)); U.uA.value.copy(lin(s.colors.accent));
    // cok koyu/acik renkler isik altinda okunabilsin
    for (const u of [U.uP, U.uS, U.uA]) { const c = u.value; const k = .92; c.r = Math.min(k, Math.max(.012, c.r)); c.g = Math.min(k, Math.max(.012, c.g)); c.b = Math.min(k, Math.max(.013, c.b)); }
    const pi = typeof s.pattern === 'number' ? s.pattern : PATTERNS.indexOf(s.pattern); const pt = Math.max(0, pi) % PATTERNS.length; if (U.uPattern.value !== pt || this.M.Paint.defines.PAT !== pt) { U.uPattern.value = pt; for (const m of [this.M.Paint, this.mini.paint]) { m.defines.PAT = pt; m.needsUpdate = true; } }
    const h = s.helmet || { base: s.colors.secondary, accent: s.colors.accent }; U.uHB.value.copy(lin(h.base)); U.uHA.value.copy(lin(h.accent));
    this.M.TyreBand.color.copy(lin(TYRES[s.tyre] || TYRES.soft)); this.M.Accent.color.copy(lin(s.colors.accent)); U.uTread.value = s.tyre === 'inter' ? 1 : s.tyre === 'wet' ? 2 : 0;
    for (const p of PARTS) this.showPart(p, s.parts[p]);
    this._paintDecals();
  }
  // desenin o bolgede verdigi zemin rengine gore murekkep
  _paintDecals() {
    const s = this.state, c = s.colors, jobs = [], pts = [];
    for (const zone in this.decals) {
      const num = /^number/.test(zone); const sp = s.sponsors[zone] ?? (/(L|R)$/.test(zone) ? s.sponsors[zone.slice(0, -1)] : undefined);
      for (const d of this.decals[zone].list) {
        let vis = true; for (let q = d.mesh; q; q = q.parent) if (/_\d$/.test(q.name) && this.parts[q.name.slice(0, -2)] && !q.visible) vis = false;
        const on = num ? s.number !== '' && s.number != null : !!sp; d.mesh.visible = on; if (!on || !vis) continue; jobs.push([d, num, sp, pts.length]); pts.push(...d.mesh.userData.probe);
      }
    }
    if (!jobs.length) return; const px = probeLivery(this.renderer, pts);
    for (const [d, num, sp, i0] of jobs) {
      const H = num ? 256 : 160, W = Math.max(8, Math.min(1024, Math.round(H * d.aspect))); if (d.cv.width !== W) d.cv.width = W; if (d.cv.height !== H) d.cv.height = H;
      const L = []; for (let k = 0; k < 9; k++) { const q = (i0 + k) * 4; L.push((.2126 * px[q] + .7152 * px[q + 1] + .0722 * px[q + 2]) / 255); }
      if (num) drawNumber(d.cv, String(s.number), c); else drawSponsor(d.cv, sp, c, L);
      d.t.dispose(); d.t.needsUpdate = true;
    }
  }
  // yansima cizilirken malzemeleri ucuzlariyla degistirir
  swap(on) { for (const o of this.meshes) { if (on) { o.userData.m = o.material; if (o.material === this.M.Paint) o.material = this.mini.paint; else { o.material = this.mini.flat; } } else if (o.userData.m) { o.material = o.userData.m; } } }
  setAero(k) {          // 0 viraj, 1 duzluk
    this.aero = k; for (const f of this.flaps.front) f.rotation.z = .30 * k; for (const f of this.flaps.rear) f.rotation.z = .50 * k;
  }
  spin(da) { for (const k in this.wheels) this.wheels[k].rotation.z = (this.wheels[k].rotation.z + (k[1] === 'L' ? -1 : 1) * da) % (Math.PI * 2); }
  steer(a) { this._sq ||= new THREE.Quaternion(); this._ax ||= new THREE.Vector3(0, 1, 0); for (const k of ['FL', 'FR']) { const h = this.hubs[k]; if (!h) continue; h.userData.q0 ||= h.quaternion.clone(); h.quaternion.copy(this._sq.setFromAxisAngle(this._ax, a)).multiply(h.userData.q0); } }
  triangles() { let n = 0; this.root.traverseVisible((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return Math.round(n); }
}
export { lum };
