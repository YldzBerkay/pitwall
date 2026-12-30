// node tel.mjs <oyuncu> <komut> [...]
const [,,w,k='gor',...a]=process.argv; if(k==='kaydir'&&a[1]&&Number(a[1])<40)a[1]=String(Math.min(1400,Number(a[1])*130)); // kucuk sayi adim sayilir
const r=await fetch('http://127.0.0.1:8798/'+w,{method:'POST',body:JSON.stringify({k,a})}).then(x=>x.json()).catch(e=>({hata:'telefon kapali: '+e.message})); console.log(r.hata?('HATA '+r.hata):`${r.not?r.not+'\n':''}ekran: ${r.ekran}  (${r.boy.join(' x ')} nokta)`);
