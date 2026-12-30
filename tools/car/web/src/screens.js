// Muhendis masasindaki ekranlar: tek atlas, takim renginde telemetri. (ust yari buyuk ekran, alt yari iki kucuk)
import * as THREE from 'three';
const F = 'PWWide,PWTight,"Avenir Next Condensed","Roboto Condensed","Helvetica Neue",Arial,sans-serif';
export function drawScreens() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const g = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const rnd = (s) => { let x = s; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
  const paint = (c, st) => {
    const R = rnd(7); const bg = '#0c1016', ink = '#e9edf2', dim = '#5a6472'; const line = (x, y, w, h, col, seed, lw = 3) => { const r = rnd(seed); g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); let v = .5; for (let i = 0; i <= 60; i++) { v += (r() - .5) * .34; v = Math.min(.95, Math.max(.05, v)); const X = x + w * i / 60, Y = y + h * (1 - v); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); };
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 1024);
    // glTF v asagi: buyuk ekran alt yarida
    g.save(); g.translate(0, 512); g.fillStyle = c.primary; g.fillRect(0, 0, 1024, 58); g.fillStyle = '#fff'; g.font = `800 34px ${F}`; g.textBaseline = 'middle'; g.fillText(String(st.number ?? ''), 24, 31);
    for (let i = 0; i < 9; i++) { const y = 84 + i * 46; g.fillStyle = i === 3 ? c.accent : '#161c25'; g.fillRect(24, y, 380, 38); g.fillStyle = i === 3 ? '#fff' : ink; g.font = `700 24px ${F}`; g.fillText(String(i + 1), 38, y + 20); g.fillStyle = i === 3 ? '#fff' : dim; g.fillRect(84, y + 13, 90 + R() * 90, 12); g.fillRect(320, y + 13, 62, 12); }
    // pist haritasi
    g.strokeStyle = '#2b3542'; g.lineWidth = 16; g.lineJoin = 'round'; g.beginPath(); const T = [[520, 380], [470, 250], [560, 150], [700, 190], [760, 120], [900, 150], [950, 270], [840, 330], [800, 420], [640, 430]]; for (let i = 0; i <= T.length; i++) { const a = T[i % T.length], b = T[(i + 1) % T.length]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? g.quadraticCurveTo(a[0], a[1], m[0], m[1]) : g.moveTo(m[0], m[1]); } g.stroke(); g.strokeStyle = ink; g.lineWidth = 5; g.stroke();
    for (const [x, y, k] of [[700, 190, c.accent], [905, 170, c.primary], [640, 425, '#f2f2f2']]) { g.fillStyle = k; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); } g.restore();
    // iki kucuk ekran (ust yari)
    g.fillStyle = '#121822'; g.fillRect(14, 14, 484, 484); g.fillRect(526, 14, 484, 484); g.fillStyle = c.primary; g.fillRect(14, 14, 484, 40); for (let k = 0; k < 4; k++) { g.fillStyle = '#1b2431'; g.fillRect(30, 72 + k * 104, 452, 92); line(36, 78 + k * 104, 440, 80, [c.accent, '#4fd3c4', '#f2c14e', ink][k], 11 + k * 5, 4); }
    g.fillStyle = c.accent; g.fillRect(526, 14, 484, 40); for (let k = 0; k < 10; k++) { const h = 60 + R() * 250; g.fillStyle = k % 3 ? '#33465c' : c.primary; g.fillRect(552 + k * 44, 400 - h, 30, h); } g.fillStyle = ink; g.fillRect(552, 420, 260, 14); g.fillStyle = dim; g.fillRect(552, 446, 380, 10); g.fillRect(552, 466, 320, 10);
    tex.needsUpdate = true;
  };
  return { tex, paint };
}
