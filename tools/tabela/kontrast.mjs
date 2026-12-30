// Contrast measured on the drawn picture: the text's own colour against what is really behind it.
import { browser } from './pw.mjs'; import { serve } from './sunucu.mjs';
const s = await serve(); const b = await browser();
const list = [['RGiris',390,844,3000],['RLobi',390,844,3000],['RGaraj',390,844,2600],['RParca',390,844,2600],['RSonuc',390,844,4600],['RYaris',844,390,3000],['RGarajYatay',844,390,2600]];
const run = async ([n,w,h,t]) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.goto(`${s.url}/${n}.dc.html`); await p.waitForTimeout(t);
  await p.evaluate(() => { document.getAnimations().forEach((a) => a.pause()); window.__c && cancelAnimationFrame(window.__c.kare); });
  const items = await p.evaluate(([W, H]) => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement, t = w.currentNode.textContent.trim(); if (!t || e.closest('script,style')) continue; const g = document.createRange(); g.selectNodeContents(w.currentNode); const r = g.getBoundingClientRect(), c = getComputedStyle(e); if (c.visibility === 'hidden' || +c.opacity < .05 || r.width < 3 || r.left < 0 || r.top < 0 || r.right > W || r.bottom > H) continue; const m = (c.webkitTextFillColor || c.color).match(/[\d.]+/g).map(Number); out.push({ t: t.slice(0, 30), x: r.left, y: r.top, w: r.width, h: r.height, c: m, f: parseFloat(c.fontSize) }); } return out; }, [w, h]);
  const png = (await p.screenshot()).toString('base64');
  const bad = await p.evaluate(async ([src, items]) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d'); g.drawImage(i, 0, 0);
    const L = ([r, q, z]) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(q) + .0722 * f(z); };
    return items.map((o) => { const d = g.getImageData(o.x | 0, o.y | 0, Math.max(1, o.w | 0), Math.max(1, o.h | 0)).data; const lt = L(o.c); const cs = []; for (let j = 0; j < d.length; j += 4) { const far = Math.abs(d[j] - o.c[0]) + Math.abs(d[j + 1] - o.c[1]) + Math.abs(d[j + 2] - o.c[2]); if (far > 90) { const lb = L([d[j], d[j + 1], d[j + 2]]); cs.push((Math.max(lt, lb) + .05) / (Math.min(lt, lb) + .05)); } } cs.sort((a, z) => a - z); return { t: o.t, f: o.f, r: cs.length ? +cs[Math.floor(cs.length * .5)].toFixed(1) : 1 }; }).filter((o) => o.r < (o.f >= 24 ? 3 : 4.5));
  }, [png, items]);
  await p.close(); return `${n}: ${items.length} yazıdan zayıf ${bad.length} ${JSON.stringify(bad.slice(0, 6))}`;
};
for (const o of await Promise.all(list.map(run))) console.log(o);
await b.close(); s.close();
