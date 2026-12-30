// node pit.mjs <ad> <at,at..> [w] [h] [dpr] [kare saniyesi]
// Pit yolunun resmini alir: node pit-bak.mjs p 0,1,2 844 390
import { open } from './shoot.mjs'; import { TEAMS } from './teams.mjs';
const [ad,ats='0',w='390',h='844',dpr='2',set='a']=process.argv.slice(2);
const T=(k,kind,person,sign)=>{ const t=TEAMS.find(q=>q[0]===k); return {key:k,kind,person,sign:sign||k.toUpperCase(),primary:t[1],secondary:t[2],accent:t[3],pattern:t[4],number:t[5]}; };
const SET={a:[T('albion','mine','e1','ALBION WORKS'),T('kitsune','mid','s14'),T('jaguare','weak','s19','JAGUARÉ'),T('montclair','strong','s18'),{key:'bos',kind:'empty',sign:'SENİN LİGİN'}],b:[T('vespera','strong','s09'),T('nordlys','mid','s02'),T('erguvan','weak','s05'),T('rheinwerk','strong','s12'),T('solaris','strong','s17'),T('prairie','weak','s16'),T('kestrel','strong','s01'),{key:'k',kind:'locked',sign:''}]};
const s=await open({size:[+w,+h],dpr:+dpr,init:`window.PITWALL_STAGE={scene:'pit'}`}); const t0=Date.now();
await s.send({type:'pit',garages:SET[set],at:+ats.split(',')[0]}); await s.page.waitForFunction(()=>window.__msgs.some(m=>m.type==='pit'&&m.shown),null,{timeout:20000}).catch(()=>console.log('shown gelmedi')); console.log('gorundu',Date.now()-t0,'ms');
for(const a of ats.split(',')){ await s.send({type:'pit',at:+a}); await s.page.waitForTimeout(3200); await s.page.screenshot({path:`${ad}_${a}.png`}); }
const m=await s.page.evaluate(()=>window.__msgs.filter(m=>m.type==='error'||m.type==='pit')); console.log(JSON.stringify(m).slice(0,400)); if(s.log.length)console.log(s.log.slice(0,6).join('\n').slice(0,1500)); await s.b.close();
