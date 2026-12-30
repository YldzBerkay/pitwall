import { browser } from './pw.mjs'; import { serve } from './sunucu.mjs';
const s = await serve(); const b = await browser();
const list = [['RGiris',390,844],['RLobi',390,844],['RGaraj',390,844],['RGarajBuyuk',390,844],['RParca',390,844],['RSonuc',390,844],['RYaris',844,390],['RGarajYatay',844,390]];
const run = async ([n,w,h]) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.goto(`${s.url}/${n}.dc.html`); await p.waitForTimeout(n === 'RSonuc' ? 4600 : n === 'Yaris' ? 3000 : 3200);
  const r = await p.evaluate(([W, H]) => {
    const vis = (e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.visibility !== 'hidden' && +c.opacity > .05 && r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H; };
    const ctl = [...document.querySelectorAll('button,a[href],input')].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.innerText || e.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 42), w: Math.round(r.width), h: Math.round(r.height) }; });
    const txt = {}; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const e = w.currentNode.parentElement; const t = w.currentNode.textContent.trim(); if (!t || !vis(e) || e.closest('script,style')) continue; let z = 1; for (let q = e; q; q = q.parentElement) { const m = new DOMMatrix(getComputedStyle(q).transform); z *= Math.hypot(m.a, m.b) || 1; } const f = Math.round(parseFloat(getComputedStyle(e).fontSize) * z * 10) / 10; (txt[f] ??= []).push(t.slice(0, 26)); }
    return { ctl, txt };
  }, [w, h]);
  const small = r.ctl.filter((c) => c.w < 44 || c.h < 44);
  const sizes = Object.keys(r.txt).map(Number).sort((a, x) => a - x);
  await p.close();
  return `${n}: ${r.ctl.length} dokunulur, 44'ten küçük ${small.length}${small.length ? ' ' + JSON.stringify(small.slice(0, 5)) : ''}\n   en küçük yazı ${sizes.slice(0, 3).map((z) => `${z}px "${r.txt[z][0]}"x${r.txt[z].length}`).join(' | ')}\n   ${r.ctl.map((c) => c.t).join(' · ').slice(0, 420)}`;
};
for (const o of await Promise.all(list.map(run))) console.log(o);
await b.close(); s.close();
