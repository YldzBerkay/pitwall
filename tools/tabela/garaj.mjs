import fs from 'node:fs'; const W='/Users/berkay/Documents/My-Projects/pit-wall/tools/car/web/'; const { open } = await import(W+'shoot.mjs'); const { TEAMS, msg } = await import(W+'teams.mjs');
const s=await open({size:[390,460],dpr:1}); const cam=JSON.parse(process.argv[2]); const out=process.argv[3]; const [w,h]=(process.argv[5]||'780x1360').split('x').map(Number);
for(const k of process.argv[4].split(',')){ const t=TEAMS.find(q=>q[0]===k); await s.send({type:'scene',scene:'garage',garageLevel:2,wall:''}); await s.send(msg(t,4,{tyre:'medium',helmet:{base:t[1],accent:t[3]},sponsors:{}})); await s.settle(700);
 for(const [n,o] of [['',{}],['_bos',{carHidden:true}]]){ const u=await s.page.evaluate(o=>window.__stage.snapshot(o),{camera:cam,width:w,height:h,...o}); fs.writeFileSync(`raw/${k}_${out}${n}.png`,Buffer.from(u.split(',')[1],'base64')); } }
if(s.log.length)console.log(s.log.slice(0,3)); await s.b.close();
