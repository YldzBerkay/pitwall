// Look at characters while working: node bak.mjs OUT.jpg < jobs.json     jobs: [{look, move, at, angle, height, width, team, label}], or {cols, w, h, bg, jobs}
// A whole sheet in one picture. `move` is the name of a move in veri/ or a move itself.
import fs from 'node:fs'; import { serve } from './serve.mjs'; import { chrome } from './chrome.mjs';
const out = process.argv[2]; let q = JSON.parse(fs.readFileSync(0, 'utf8')); if (Array.isArray(q)) q = { jobs: q }; const s = await serve(); const c = await chrome(`${s.url}/studio.html`);
try { const d = await c.run(`(async()=>{const q=${JSON.stringify(q)};const w=q.w||400,h=q.h||600,n=q.cols||Math.min(6,q.jobs.length);const o=document.createElement('canvas');o.width=w*n;o.height=h*Math.ceil(q.jobs.length/n);const x=o.getContext('2d');x.fillStyle=q.bg||'#1d222c';x.fillRect(0,0,o.width,o.height);
  for(const [i,j] of q.jobs.entries()){const X=(i%n)*w,Y=Math.floor(i/n)*h;if(j.bg){x.fillStyle=j.bg;x.fillRect(X,Y,w,h);}try{await window.show(j,w,h);x.drawImage(who.renderer.domElement,X,Y,w,h);}catch(e){console.error(j.label||i,e.stack);}x.fillStyle='#9aa3b5';x.font='14px sans-serif';x.fillText(j.label||'',X+8,Y+18);}
  return o.toDataURL('image/png').split(',')[1];})()`); fs.writeFileSync(`${out}.png`, Buffer.from(d, 'base64')); } finally { await c.close(); s.close(); }
const { execFileSync } = await import('node:child_process'); execFileSync('magick', [`${out}.png`, '-quality', '90', out]); fs.unlinkSync(`${out}.png`); console.log(out);
