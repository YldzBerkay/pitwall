// Etiketten parcaya beyaz cizgi. Sayfanin icinde cizilir: kamera donerken ucu her karede parcanin ustundedir.
import { partPoints } from './anchors.js';
import { clamp } from './kit.js';

const NS = 'http://www.w3.org/2000/svg', make = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
export class Pointer {
  constructor(st) {
    this.st = st; this.at = null; this.t = 0; const s = this.svg = make('svg', { style: 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none' });
    this.path = make('path', { fill: 'none', stroke: '#fff', 'stroke-width': 2.5, 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': '1 1' }); this.dot = make('circle', { r: 5, fill: '#fff' }); s.append(this.path, this.dot); document.body.append(s);
  }
  set(m) { if (m.part !== this.at?.part) this.t = 0; this.at = typeof m.x === 'number' ? m : null; if (!this.at) this.svg.style.display = 'none'; }
  // true: cizgi hala uzuyor, bir kare daha gerekir
  draw(dt) {
    const S = this.st, on = this.at && S.name === 'studio' && S.car; this.svg.style.display = on ? 'block' : 'none'; if (!on) return false; const p = partPoints(S.car, S.cur.view)[this.at.part || S.focus]; if (!p) { this.svg.style.display = 'none'; return false; }
    this.t = Math.min(1, this.t + dt / .34); const { w, h } = S, a = this.at, x = p.x * w, y = p.y * h, e = 1 - (1 - this.t) ** 3; this.path.setAttribute('d', `M${a.x * w} ${a.y * h}V${a.up * h}L${x} ${y}`); this.path.setAttribute('stroke-dashoffset', 1 - e);
    this.dot.setAttribute('cx', x); this.dot.setAttribute('cy', y); this.dot.setAttribute('r', 5 * clamp((this.t - .8) / .2, 0, 1)); return this.t < 1;
  }
}
