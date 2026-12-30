// Sponsor ve numara dokulari. sponsor: {text, bg, fg, mark?}; mark 0..100 kutusunda SVG yolu.
const WIDE = 'PWWide,"Arial Black",Arial,sans-serif';
const FACE = 'PWTight,"Avenir Next Condensed","Roboto Condensed","Helvetica Neue Condensed","Arial Narrow","sans-serif-condensed","Helvetica Neue",Arial,sans-serif';
function fit(g, text, W, H, weight = 900, italic = '') {
  let px = H; const F = weight === 'wide' ? WIDE : FACE, wt = weight === 'wide' ? 900 : 700; g.font = `${italic} ${wt} ${px}px ${F}`; const m = g.measureText(text); const w = m.width || 1; px = Math.min(H, px * W / w); g.font = `${italic} ${wt} ${px}px ${F}`; return px;
}
const linLum = (h) => { let x = String(h).replace('#', ''); if (x.length < 6) x = x.replace(/./g, '$&$&'); const c = parseInt(x.slice(0, 6), 16) || 0; const f = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c >> 16 & 255) + .7152 * f(c >> 8 & 255) + .0722 * f(c & 255); };
const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
export function drawSponsor(cv, sp, col, under = [0]) {
  const g = cv.getContext('2d', { willReadFrequently: true }), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H); if (!sp) return;
  const pad = H * .10;
  if (sp.bg) { g.fillStyle = sp.bg; const r = H * .16; g.beginPath(); g.roundRect ? g.roundRect(1, 1, W - 2, H - 2, r) : g.rect(1, 1, W - 2, H - 2); g.fill(); }
  let x0 = pad, w = W - 2 * pad; // zeminsiz logoda murekkep okunmuyorsa siyah/beyaza dus
  let ink = sp.fg || '#FFFFFF'; const worst = (h) => { const l = linLum(h); return under.map((u) => contrast(l, u)).sort((a, b) => a - b)[Math.floor(under.length * .12)]; };
  let edge = null; if (!sp.bg && worst(ink) < 2.2) { ink = worst('#FFFFFF') >= worst('#101114') ? '#FFFFFF' : '#101114'; if (worst(ink) < 2.2) edge = ink === '#FFFFFF' ? '#101114' : '#FFFFFF'; } g.fillStyle = ink;
  if (sp.mark && W / H > 2.2) { const s = (H - 2 * pad); g.save(); g.translate(x0, pad); g.scale(s / 100, s / 100); g.fill(new Path2D(sp.mark), 'evenodd'); g.restore(); x0 += s + pad; w -= s + pad; }
  const t = String(sp.text || '').toUpperCase(); fit(g, t, w * .96, H * (sp.bg ? .84 : 1.10), 700, 'italic'); g.textAlign = 'center'; g.textBaseline = 'middle';
  const m = g.measureText(t), dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; if (edge) { g.lineJoin = 'round'; g.lineWidth = H * .09; g.strokeStyle = edge; g.strokeText(t, x0 + w / 2, H / 2 + dy); } g.fillText(t, x0 + w / 2, H / 2 + dy);
}
export function drawNumber(cv, n, col) {
  const g = cv.getContext('2d', { willReadFrequently: true }), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
  fit(g, n, W * .86, H * .96, 'wide'); g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(n), dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  g.lineJoin = 'round'; g.lineWidth = H * .11; g.strokeStyle = 'rgba(12,12,16,.92)'; g.strokeText(n, W / 2, H / 2 + dy); g.fillStyle = '#fff'; g.fillText(n, W / 2, H / 2 + dy);
}
