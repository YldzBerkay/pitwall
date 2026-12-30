// node ciz.mjs <takim>  -> raw/<takim>_{selin,kol,tabela,plaka,lolipop,etiket,kanca}.png   (1 metre = 1200 nokta; ekranda 400)
import fs from 'node:fs'; const R='/Users/berkay/Documents/My-Projects/pit-wall/tools/characters/';
import { serve } from './serve.mjs'; import { P, st, up, down } from './poz.mjs'; const { chrome } = await import(R+'chrome.mjs'); const { PEOPLE } = await import(R+'insanlar.mjs'); const { pose } = await import(R+'pozlar.mjs'); const { TEAMS } = await import(R+'takimlar.mjs');
export const LOOK={ albion:{face:'#0B4A31',plate:'#D7F05B'}, erguvan:{face:'#4A1540',plate:'#F9DCEA'}, vespera:{face:'#4B0A14',plate:'#F3D29B'}, solaris:{face:'#3A1A0C',plate:'#FFE2A6'} };
const s=await serve(); const c=await chrome(s.url+'/studio.html'); const save=(n,u)=>fs.writeFileSync(`raw/${n}.png`,Buffer.from(u.split(',')[1],'base64'));
const man=async(id,mv,face,team,cam,W,H,yaw=-5)=>{const p=PEOPLE.find(q=>q.id===id); const m=pose(mv,{yaw,look:[.02,0],face}); return c.run(`(async()=>{const p=${JSON.stringify(p)};await show({look:p.look,move:${JSON.stringify(m)},at:0,angle:${cam.a},width:${cam.w},height:${cam.y},team:${JSON.stringify(team)}},${W/2},${H/2},2);return who.renderer.domElement.toDataURL("image/png")})()`)};
try { let first=true; for(const k of process.argv.slice(2)){ const L=LOOK[k],T=TEAMS[k]; const soft={smile:.036,brow:.004,mouthw:0};
 save(k+'_selin', await man('e1',P.a.m,soft,T,{a:-8,w:1.0,y:1.08},1200,1200)); save(k+'_usta', await man('s02',{tracks:{...st(1),bend:-3,side:4},hands:{left:[up(1,.115,.36,.12)],right:[down(-1)]},fingers:{left:[[0,'fist']]}},soft,T,{a:-8,w:1.0,y:1.18},1200,1200));
 if(first) { await c.run(fs.readFileSync('esya.js','utf8')); first=false; } else await c.run('1');
 save(k+'_tabela', await c.run(`(()=>{const b=PROPS.board({face:'${L.face}'},{px:-.077});b.position.set(0,0,0);return shotOf([b],{y:-.12,w:1.0},600,600)})()`)); // 1200x1200
 save(k+'_plaka', await c.run(`(()=>{const p=PROPS.plate('${L.plate}');return shotOf([p],{y:0,w:.25},150,200)})()`)); // 300x400
 save(k+'_lolipop', await c.run(`(()=>{const b=PROPS.lolly('${L.plate}','${L.face}');return shotOf([b],{y:-.14,w:.40},240,420)})()`)); // 480x840
 save(k+'_etiket', await c.run(`(()=>{const b=PROPS.tag('${L.plate}');return shotOf([b],{y:0,w:.20},120,72)})()`));
 save('kanca', await c.run(`(()=>{const b=PROPS.hook();return shotOf([b],{y:.02,w:.10},60,108)})()`)); }
} finally { await c.close(); s.close(); }
