// Parmakla dondurme. Dokunulan nokta parmagin altinda kalir; birakinca ivmesiyle suzulur; sinirlar yumusaktir.
// Zamanla calisir, kare hizina bagli degildir.
import { clamp, ease, mix } from './kit.js';
import { XS } from './dims.js';

// arabanin kaba kutulari (x0,x1,y0,y1,z0,z1): parmagin hangi yuzeye degdigini bulmak icin
const BOXES = [[-2.1, 2.6, .05, .62, -.36, .36], [-1.3, .8, .05, .66, -.74, .74], [-1.7, .1, .5, 1.04, -.26, .26], [1.19, 1.96, 0, .77, -.95, -.64], [1.19, 1.96, 0, .77, .64, .95], [-1.96, -1.19, 0, .77, -.95, -.56], [-1.96, -1.19, 0, .77, .56, .95], [2.0, 2.64, .03, .30, -.93, .93], [-2.25, -1.68, .3, .97, -.56, .56], [-2, 2, 0, .06, -.95, .95]].map((b) => [b[0] * XS, b[1] * XS, ...b.slice(2)]);
const HALF = .42, ZMAX = 2.8, TILT = 30;      // TILT: yarim ekran boyu kaydirmada derece

export class Orbit {
  // view: kit.View; full(az): serbest bakista [D,sx,sy]; opt: {el:[alt,ust], az:[alt,ust]|null, home:()=>[az,el], spring:bool}
  constructor(view, full, opt) { this.v = view; this.full = full; this.o = opt; this.az = view.az; this.el = view.el; this.zoom = 1; this.px = 0; this.py = 0; this.vaz = this.vel = 0; this.held = 0; this.P = [0, 0, 0]; this.O = [0, 0, 0]; this.d = [0, 0, 0]; this.S = new Float64Array(3 * 16); this.sn = 0; this.goal = null; this.yaw = 0; }
  // acidan gorunume
  put(az, el) { const f = this.full(az), v = this.v; v.az = az; v.el = el; v.D = f[0] / this.zoom; v.sx = f[1] + this.px; v.sy = f[2] + this.py; }
  _soft(x, a, b, r) { return x < a ? a - r * (1 - 1 / (1 + (a - x) / r)) : x > b ? b + r * (1 - 1 / (1 + (x - b) / r)) : x; }
  _hard(s, a, b, r) { const f = (d) => { const q = Math.min(.98, d / r); return r * q / (1 - q); }; return s < a ? a - f(a - s) : s > b ? b + f(s - b) : s; }       // _soft'un tersi
  elS(e = this.el) { const [a, b] = this.o.el; return this._soft(e, a, b, 7); }
  azS(a = this.az) { return this.o.az ? this._soft(a, this.o.az[0], this.o.az[1], 7) : a; }
  sync() { this.put(this.azS(), this.elS()); }

  grab(nx, ny, t) { this.goal = null; this.vaz = this.vel = 0; this.held = 1; this.sync(); this._pick(nx, ny); this.sn = 0; this._note(t); }
  // parmagin altindaki yuzey noktasi (arabanin kaba kutulari; bosluksa ondeki bir silindir)
  _pick(nx, ny) {
    this.lx = nx; this.ly = ny; this.v.ray(nx, ny, this.O, this.d); let best = 1e9; const c = Math.cos(this.yaw), s = Math.sin(this.yaw), O = this.O, d = this.d, o = [O[0] * c - O[2] * s, O[1], O[0] * s + O[2] * c], e = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
    for (const b of BOXES) { let lo = 0, hi = 1e9; for (let k = 0; k < 3; k++) { const p = b[k * 2], q = b[k * 2 + 1]; if (Math.abs(e[k]) < 1e-9) { if (o[k] < p || o[k] > q) hi = -1; continue; } const u = (p - o[k]) / e[k], w = (q - o[k]) / e[k]; lo = Math.max(lo, Math.min(u, w)); hi = Math.min(hi, Math.max(u, w)); } if (hi >= lo && lo < best) best = lo; }
    if (best > 1e8) best = Math.max(1, this.v.D - 1.1); this.P[0] = O[0] + d[0] * best; this.P[1] = O[1] + d[1] * best; this.P[2] = O[2] + d[2] * best;
  }
  _x(az) { this.put(this.azS(az), this.elS()); return this.v.at(this.P[0], this.P[1], this.P[2])[0]; }
  // Yana kaydirmak yalniz dondurur: yakalanan nokta parmagin dikey cizgisinde kalir; kenara varip izlenemez olunca parmagin yolu kadar doner ve
  // altindaki yeni noktayi yakalar, hareket hic takilmaz. Yukari asagi kaydirmak yalniz bakis yuksekligini degistirir. Ikisi birbirine karismaz:
  // noktayi iki yonde birden izlemek, duz bir yatay harekette kamerayi tepeye tirmandiriyordu.
  move(nx, ny, t) {
    if (!this.held) return; const gx = this.v.fx / this.v.D * .75 * Math.PI / 180, e = .6, dx = Math.abs(nx - this.lx) * this.v.fy / this.v.fx, dy = Math.abs(ny - this.ly); let slipX = false;
    this.el -= (ny - this.ly) * TILT * (dx > dy * 2 ? .3 : 1);          // neredeyse yatay harekette elin titremesi sayilmaz
    for (let k = 0; k < 4 && !slipX; k++) { const x = this._x(this.az), j = (this._x(this.az + e) - x) / e; if (j >= gx) this.az += clamp((nx - x) / j, -14, 14); else { slipX = true; this.az += (nx - this.lx) / gx; } }
    const [a, b] = this.o.el; this.el = clamp(this.el, a - 40, b + 40); if (this.o.az) this.az = clamp(this.az, this.o.az[0] - 40, this.o.az[1] + 40); this.sync(); this.lx = nx; this.ly = ny; if (slipX) this._pick(nx, ny); this._note(t);
  }
  _note(t) { const i = (this.sn++ % 16) * 3; this.S[i] = t; this.S[i + 1] = this.az; this.S[i + 2] = this.el; }
  release(t) {      // son ~90 ms'nin hizi
    if (!this.held) return; this.held = 0; const n = Math.min(this.sn, 16); let bt = -1, ba = 0, be = 0; for (let k = 1; k <= n; k++) { const i = ((this.sn - k) % 16) * 3; if (t - this.S[i] > 90) break; bt = this.S[i]; ba = this.S[i + 1]; be = this.S[i + 2]; }
    const dt = (t - bt) / 1000; if (bt >= 0 && dt > .012) { this.vaz = clamp((this.az - ba) / dt, -620, 620); this.vel = clamp((this.el - be) / dt, -160, 160); } if (Math.abs(this.vaz) < 6) this.vaz = 0; if (Math.abs(this.vel) < 6) this.vel = 0;
  }
  // iki parmak: aralarindaki icerik parmaklarin altinda kalir
  pinchStart(mx, my, dist) { this.release(1e12); this.vaz = this.vel = 0; this.held = 2; this.goal = null; this.k0 = { d: dist, z: this.zoom, mx, my, px: this.px, py: this.py }; }
  pinch(mx, my, dist) {
    const k = this.k0; if (!k) return; let z = k.z * dist / k.d; z = z > ZMAX ? ZMAX + (z - ZMAX) / (1 + (z - ZMAX) * 1.6) : z < 1 ? 1 - (1 - z) / (1 + (1 - z) * 2.2) : z; const f = this.full(this.az), r = z / k.z; this.zoom = z; this.px = mx - (k.mx - f[1] - k.px) * r - f[1]; this.py = my - (k.my - f[2] - k.py) * r - f[2]; this.sync();
  }
  pinchEnd() { this.held = 0; this.k0 = null; }
  wheel(nx, ny, k) { this.pinchStart(nx, ny, 1); this.pinch(nx, ny, k); this.pinchEnd(); }

  // yumusak gecis: en kisa yoldan
  to(az, el, time = .75) { let d = (az - this.az) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; this.vaz = this.vel = 0; this.goal = { t: 0, T: time, a0: this.az, a1: this.az + d, e0: this.elS(), e1: el, z0: this.zoom, x0: this.px, y0: this.py }; }
  update(dt) {
    let live = false; const g = this.goal;
    if (g) { g.t = Math.min(1, g.t + dt / g.T); const e = ease.inOut(g.t); this.az = mix(g.a0, g.a1, e); this.el = mix(g.e0, g.e1, e); this.zoom = mix(g.z0, 1, e); this.px = g.x0 * (1 - e); this.py = g.y0 * (1 - e); if (g.t >= 1) { this.goal = null; this.az = ((this.az % 360) + 360) % 360; } live = true; }
    else if (!this.held) {
      const k = Math.exp(-dt / HALF); if (this.vaz) { this.az += this.vaz * HALF * (1 - k); this.vaz *= k; if (Math.abs(this.vaz) < 1.2) this.vaz = 0; live = true; } if (this.vel) { const q = Math.exp(-dt / .22); this.el += this.vel * .22 * (1 - q); this.vel *= q; if (Math.abs(this.vel) < 1.2) this.vel = 0; live = true; }
      // sinir disindaysa yayla geri; ev acisi olan sahnelerde tamamen eve
      const back = (x, to, r) => { const d = to - x; return Math.abs(d) < .02 ? to : x + d * (1 - Math.exp(-dt * r)); }, [a, b] = this.o.el, e = clamp(this.el, a, b), h = this.o.home; if (h) { const [ha, he] = h(); if (this.az !== ha || this.el !== he) { this.az = back(this.azS(), ha, 5); this.el = back(this.elS(), he, 5); this.vaz = this.vel = 0; live = true; } } else if (e !== this.el) { this.vel = 0; this.el = this._hard(back(this.elS(), e, 9), a, b, 7); if (Math.abs(this.el - e) < .03) this.el = e; live = true; }
      const z = clamp(this.zoom, 1, ZMAX), m = Math.max(0, z - 1) * .9, x = clamp(this.px, -m, m), y = clamp(this.py, -m, m); if (z !== this.zoom || x !== this.px || y !== this.py) { const f = 1 - Math.exp(-dt * 10); this.zoom += (z - this.zoom) * f; this.px += (x - this.px) * f; this.py += (y - this.py) * f; if (Math.abs(z - this.zoom) < .001) this.zoom = z; if (Math.abs(x - this.px) + Math.abs(y - this.py) < .002) { this.px = x; this.py = y; } live = true; }
    }
    this.sync(); return live;
  }
}
