// Resim insanlar (canli olanlar gelene kadar): katmanlardan tek doku.
const picture = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
// katmanlari ust uste koyar (tint: maske o renkle dolar), saydam kenarlari kirpar, ayaklarin yerini bulur
export async function figure(layers, flip) {
  const im = await Promise.all(layers.map((l) => picture(l.src))), base = im.find((i) => i); if (!base) return null; const k = Math.min(1, 1200 / base.naturalHeight), W = Math.max(1, Math.round(base.naturalWidth * k)), H = Math.max(1, Math.round(base.naturalHeight * k));
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, cv = mk(W, H), g = cv.getContext('2d', { willReadFrequently: true }), tmp = mk(W, H), q = tmp.getContext('2d');
  im.forEach((i, n) => { if (!i) return; const t = layers[n].tint; if (!t) { g.drawImage(i, 0, 0, W, H); return; } q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H); q.drawImage(i, 0, 0, W, H); q.globalCompositeOperation = 'source-in'; q.fillStyle = t; q.fillRect(0, 0, W, H); g.drawImage(tmp, 0, 0); });
  const D = g.getImageData(0, 0, W, H).data; let x0 = W, x1 = -1, y0 = H, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (D[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = mk(w, h), o = out.getContext('2d'); if (flip) { o.translate(w, 0); o.scale(-1, 1); } o.drawImage(cv, x0, y0, w, h, 0, 0, w, h);
  let a = W, b = -1; for (let y = Math.max(y0, y1 - Math.round(h * .05)); y <= y1; y++) for (let x = x0; x <= x1; x++) if (D[(y * W + x) * 4 + 3] > 90) { if (x < a) a = x; if (x > b) b = x; } if (b < 0) { a = x0; b = x1; } let c = ((a + b) / 2 - x0) / w - .5; if (flip) c = -c; return { cv: out, feet: [c, (b - a) / w / 2] };
}
