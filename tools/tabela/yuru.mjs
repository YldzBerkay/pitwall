import { browser } from './pw.mjs'; import { serve } from './sunucu.mjs';
const s=await serve(); const b=await browser(); const err=[];
const run=async(ad,opt,f)=>{ const c=await b.newContext({viewport:{width:390,height:844},...opt}); const p=await c.newPage(); p.on('pageerror',e=>err.push(ad+': '+e.message)); await p.goto(`${s.url}/RLobi.dc.html`); await p.waitForTimeout(1500); console.log(ad, await f(p)); await c.close(); };
const sec=p=>p.evaluate(()=>document.querySelector('[role=tab][aria-selected=true]')?.innerText);
const kay=async(p,a,z)=>{ await p.mouse.move(a,420); await p.mouse.down(); await p.mouse.move(z,424,{steps:4}); await p.mouse.up(); await p.waitForTimeout(800); };
await Promise.all([
 run('kaydir ileri+geri',{},async p=>{ await kay(p,300,120); const a=await sec(p); await kay(p,300,120); const b2=await sec(p); await kay(p,100,300); return [a,b2,await sec(p)].join(' > '); }),
 run('uca atla ve don',{},async p=>{ await p.click('[role=tab]:nth-of-type(5)'); await p.waitForTimeout(2000); const a=await sec(p); await p.click('[role=tab]:nth-of-type(1)'); await p.waitForTimeout(2000); return a+' > '+await sec(p); }),
 run('hareketi azalt',{reducedMotion:'reduce'},async p=>{ await kay(p,300,120); return await sec(p)+', yazi opak '+await p.evaluate(()=>getComputedStyle(document.querySelector('[data-a=yazi]')).opacity); }),
 run('sozlesme',{},async p=>{ await p.click('[role=tab]:nth-of-type(4)'); await p.waitForTimeout(1600); await p.click('text=Sözleşmeye bak'); await p.waitForTimeout(500); await p.click('[aria-label="Sözleşmeyi imzala"]'); await p.waitForTimeout(1100); await p.screenshot({path:'raw/M_imza.png'}); const t=await p.evaluate(()=>document.querySelector('[role=dialog]').innerText.replace(/\s+/g,' ')); await p.click('[aria-label=Kapat]'); return t; }) ]);
console.log('hata:',err.slice(0,4)); await b.close(); s.close();
