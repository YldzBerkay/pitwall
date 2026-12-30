// node kisi.mjs isler.json : kisi + elindeki esya tek sahnede. Cikti raw/<ad>.png (1 m = 1200 nokta) ve olcu_k.json (levhanin ekran yeri, metre)
import fs from 'node:fs'; const R='/Users/berkay/Documents/My-Projects/pit-wall/tools/characters/';
import { serve } from './serve.mjs'; import { P, st, up, down, hip } from './poz.mjs'; const { chrome } = await import(R+'chrome.mjs'); const { PEOPLE } = await import(R+'insanlar.mjs'); const { pose, POSES } = await import(R+'pozlar.mjs'); const { TEAMS } = await import(R+'takimlar.mjs');
const two=(x,y,z=.10,s=1)=>({tracks:{...st(s),bend:-4,shrug:.010,side:2.5*s},hands:{left:[up(1,x,y,z)],right:[up(-1,x,y,z)]},fingers:{left:[[0,'fist']],right:[[0,'fist']]}});
const POZ={ levha:two(.075,.40,.13,1), levha2:two(.075,.40,.13,-1), sira:two(.06,.385,.13,1), sira2:two(.06,.385,.13,-1), sevinc:two(.20,.36,.08,1), sevinc2:two(.20,.36,.08,-1), cep:()=>POSES.cepler(), kavus:()=>POSES.kavus(), anlat:()=>POSES.anlat(),
 cok:{tracks:{...st(-1),bend:14,shrug:-.02,'head.out':.02},hands:{right:[{t:0,at:'eyes',o:[-.03,.03,.085],tip:[.75,.6,-.05],palm:[.05,0,-1],el:[-.4,-.3,.2]}],left:[down(1)]},fingers:{right:[[0,'open']]}},
 bagir:{tracks:{...st(1),bend:9,'head.out':.02},hands:{right:[{t:0,at:'chin',o:[-.095,.015,.10],tip:[.05,.85,.5],palm:[.95,.05,.1],el:[-.6,-.1,.2]}],left:[down(1)]},fingers:{right:[[0,'flat']]}},
 tut:P.a.m,
 rahat:()=>POSES.cepler(), selam:()=>POSES.selam(), kolbag:()=>POSES.kolbag(), bel:()=>POSES.bel(), tekcep:()=>POSES.tekcep(), kemer:()=>POSES.kemer(), dik:()=>POSES.dik(), arkada:()=>POSES.arkada(), yaka:()=>POSES.yaka(),
 // avuclar acik, one egilmis: rica eder
 rica:{tracks:{...st(1),bend:7,shrug:.016,'head.out':.02},hands:{left:[{t:0,at:'chest',o:[.150,-.120,.255],tip:[.25,.30,.92],palm:[-.15,.95,-.25],el:[.6,-.6,-.2]}],right:[{t:0,at:'chest',o:[-.150,-.130,.250],tip:[-.25,.30,.92],palm:[.15,.95,-.25],el:[-.6,-.6,-.2]}]},fingers:{left:[[0,'open']],right:[[0,'open']]}},
 // gel isareti: bir kol acik, garaji gosterir
 buyur:{tracks:{...st(-1),bend:2,twist:8,side:-3},hands:{left:[{t:0,at:'shoulderL',o:[.330,-.200,.150],tip:[.88,.10,.45],palm:[.10,.90,.40],el:[.4,-.8,-.2]}],right:[hip(-1)]},fingers:{left:[[0,'open']],right:[[0,[.3,.55,.6,.65,.7,0]]]}} };
const s=await serve(); const c=await chrome(s.url+'/studio.html'); const jobs=JSON.parse(fs.readFileSync(process.argv[2],'utf8')); const M=fs.existsSync('olcu_k.json')?JSON.parse(fs.readFileSync('olcu_k.json')):{}; let first=true;
try { for(const j of jobs){ const p=PEOPLE.find(q=>q.id===j.id); const b=POZ[j.poz]; const f=j.yuz||'sakin'; const face={sakin:{smile:.036,brow:.004},sevinc:{smile:.054,brow:.008,mouthw:.02},uzgun:{smile:-.034,brow:.010,browtilt:-9,mouthw:-.05},ciddi:{smile:.012,brow:.002}}[f];
 const m=pose(typeof b==='function'?b():b,{yaw:j.yaw??0,pitch:j.pitch??1,look:j.look||[.01,0],face}); const w=j.w||1.0,h=j.h||1.2,y=j.y??1.2; const T=p.wear&&!j.t?p.wear:TEAMS[j.t];
 await c.run(`show({look:${JSON.stringify(p.look)},move:${JSON.stringify(m)},at:0,angle:${j.a||0},width:${w},height:${y},team:${JSON.stringify(T)}},${w*600},${h*600},2)`); if(first){ await c.run(fs.readFileSync('esya.js','utf8')); first=false; }
 const o=await c.run(`(()=>{const r=who.stage.rig,N=r.names,at=(n)=>{const i=N.indexOf(n);return new THREE.Vector3().applyMatrix4(who.W[i])};const f=N.filter(n=>/middle|hand/i.test(n));const L=${JSON.stringify(j.levha||null)};let out={f:f.join(' ')};
  const fist=(k)=>{const q=N.filter(n=>new RegExp('^'+(k==='L'?'left':'right')+'(Middle|Hand)','').test(n)).map(at);const v=new THREE.Vector3();q.forEach(x=>v.add(x));return q.length?v.multiplyScalar(1/q.length):null};
  const l=fist('L'),R=fist('R'); out.l=l&&l.toArray();out.r=R&&R.toArray();
  if(L&&l&&R){const g=PROPS.levha(L.c,{w:L.w,h:L.h,rim:L.rim});const mid=l.clone().add(R).multiplyScalar(.5);const a=Math.atan2(l.y-R.y,l.x-R.x);g.position.set(mid.x,mid.y+L.h/2-(L.in||.02),mid.z-.012);g.rotation.z=a;g.rotation.y=Math.atan2(-(l.z-R.z),l.x-R.x);who.scene.add(g);window.__g=g;out.p=g.position.toArray();out.a=a;}
  const k=who.key.shadow.camera;Object.assign(k,{left:-1,right:1,top:1.4,bottom:-1.2});k.updateProjectionMatrix();who.renderer.shadowMap.needsUpdate=true;who.draw();out.u=who.renderer.domElement.toDataURL('image/png');if(window.__g){who.scene.remove(window.__g);window.__g=null;}
  const cam=who.camera;if(out.p){const v=new THREE.Vector3(...out.p).project(cam);out.s=[(v.x*.5+.5)*${w},(.5-v.y*.5)*${h}];}return out})()`);
 fs.writeFileSync(`raw/${j.ad}.png`,Buffer.from(o.u.split(',')[1],'base64')); delete o.u; if(j===jobs[0])console.log(JSON.stringify(o).slice(0,500)); M[j.ad]={s:o.s,a:o.a,w,h,l:j.levha&&[j.levha.w,j.levha.h]}; }
} finally { await c.close(); s.close(); const son=fs.existsSync('olcu_k.json')?JSON.parse(fs.readFileSync('olcu_k.json')):{}; for(const j of jobs) if(M[j.ad]) son[j.ad]=M[j.ad]; fs.writeFileSync('olcu_k.json',JSON.stringify(son)); }
