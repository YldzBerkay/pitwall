// Boyali fon: duvar takimin gercek birincil rengi, zemin ayni rengin koyusu, numara duvarin acigi.
// Renkler uygulamanin kagit rengiyle birebir ayni olsun diye ton eslemesinden gecmez.
import * as THREE from 'three';
import WIDE from './fonts/wide.ttf';
import TIGHT from './fonts/tight.ttf';
import STENCIL from './fonts/stencil.ttf';

const lum = (c) => .2126 * c.r + .7152 * c.g + .0722 * c.b;
const srgbMul = (c, k) => { const o = c.clone().convertLinearToSRGB().multiplyScalar(k); return o.convertSRGBToLinear(); };
const srgbMix = (c, t, to) => { const o = c.clone().convertLinearToSRGB(); o.lerp(new THREE.Color().setRGB(to, to, to), t); return o.convertSRGBToLinear(); };
export function shades(hex) {
  const wall = new THREE.Color(hex), L = lum(wall); const k = Math.min(.86, Math.max(.62, .66 + (L - .09) * .45)); const floor = srgbMul(wall, k), line = srgbMul(wall, k * .75);
  // numara: duvarla kontrasti ~1,5 olan acik ton (duvar cok aciksa koyu ton)
  let number = null; const up = L < .62; let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const t = (lo + hi) / 2, c = up ? srgbMix(wall, t, 1) : srgbMix(wall, t, 0), q = up ? (lum(c) + .05) / (L + .05) : (L + .05) / (lum(c) + .05); number = c; if (q < 1.48) lo = t; else hi = t; }
  return { wall, floor, line, number, L };
}
let ready = null;
export function fonts() { return (ready ||= Promise.all([['PWWide', WIDE], ['PWTight', TIGHT], ['PWStencil', STENCIL]].map(async ([n, d]) => { try { const b = atob(d), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); const f = new FontFace(n, a.buffer); await f.load(); document.fonts.add(f); } catch (e) { /* sistem yazisina duser */ } }))); }

// Duvardaki dev numara: harfin tam siniriyla kirpilmis doku
export class WallNumber {
  constructor() { this.cv = document.createElement('canvas'); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; this.aspect = 1; this.text = null; }
  set(t) {
    t = t == null ? '' : String(t).slice(0, 3); if (t === this.text) return; this.text = t; const g = this.cv.getContext('2d'); if (!t) return; const px = 560; const F = `${px}px PWWide, "Arial Black", Arial, sans-serif`; g.font = F; const sp = -.06 * px; let x = 0; const P = [...t].map((c) => { const m = g.measureText(c); const q = [c, x, m]; x += m.width + sp; return q; });
    const l = P[0][2].actualBoundingBoxLeft, last = P[P.length - 1], r = last[1] + last[2].actualBoundingBoxRight, up = Math.max(...P.map((q) => q[2].actualBoundingBoxAscent)), dn = Math.max(...P.map((q) => q[2].actualBoundingBoxDescent)); const pad = 10; this.cv.width = Math.ceil(r + l + pad * 2); this.cv.height = Math.ceil(up + dn + pad * 2);
    g.fillStyle = '#000'; g.fillRect(0, 0, this.cv.width, this.cv.height); g.font = F; g.fillStyle = '#fff'; for (const [c, cx] of P) g.fillText(c, cx + l + pad, up + pad); this.aspect = this.cv.width / this.cv.height; this.tex.dispose(); this.tex.needsUpdate = true;
  }
}
