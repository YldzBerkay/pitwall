// node bak.mjs Dosya w h out zaman1,zaman2,... [js@ms;js@ms] [query] [dpr]
import { browser } from './pw.mjs'; import { serve } from './sunucu.mjs';
const [,,file,w,h,out,times='800',acts='',query='',dpr=1.5]=process.argv; const s=await serve(); const b=await browser(); const c=await b.newContext({viewport:{width:+w,height:+h},deviceScaleFactor:+dpr,reducedMotion:process.env.RM?'reduce':'no-preference'}); const p=await c.newPage(); const log=new Set(); p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/404|autocomplete/.test(m.text()))log.add(m.text().slice(0,300))}); p.on('pageerror',e=>log.add('HATA '+e.message+(e.stack||'').slice(0,300)));
await p.goto(`${s.url}/${file}.dc.html?${query}`,{waitUntil:'commit'}); await p.waitForFunction(()=>window.__ready); const t0=Date.now();
const ev=[...times.split(',').map(t=>({t:+t,shot:1})),...acts.split(acts.includes(';;')?';;':/;(?=tap )/).filter(Boolean).map(a=>{const i=a.lastIndexOf('@');return{t:+a.slice(i+1),js:a.slice(0,i)}})].sort((a,b)=>a.t-b.t);
for(const e of ev){const d=e.t-(Date.now()-t0);if(d>0)await p.waitForTimeout(d);if(e.shot)await p.screenshot({path:`${out}_${e.t}.png`});else if(e.js.startsWith('tap ')){const [x,y]=e.js.slice(4).split(' ').map(Number);await p.mouse.click(x,y)}else console.log(await p.evaluate(e.js))}
if(log.size)console.log([...log].slice(0,12).join('\n')); await b.close(); s.close();
