// node tel.mjs <oyuncu> <komut> [...]
const [,,w,k='gor',...a]=process.argv; 
const r=await fetch('http://127.0.0.1:8799/'+w,{method:'POST',body:JSON.stringify({k,a})}).then(x=>x.json()).catch(e=>({hata:'telefon kapali: '+e.message})); console.log(r.hata?('HATA '+r.hata):`${r.not?String(r.not).slice(0,500)+'\n':''}ekran: ${r.ekran}  (${r.boy.join(' x ')} nokta)`);
