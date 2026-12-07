const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932}});
 const err=[];p.on('pageerror',e=>err.push(String(e)));
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(800);
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(2500);
 await p.evaluate(()=>{App.showView('chat',false);App.abrirRequisitos();App.reqPaso(3);});
 await p.waitForTimeout(600);
 const antes=await p.evaluate(()=>{
   const c=document.getElementById('reqHuella');
   return {
     dedos:[...document.querySelectorAll('#reqDedos .req-dedo')].map(e=>e.textContent.trim()),
     canvas:!!c, w:c?c.width:0, h:c?c.height:0,
     sensor:!!window.HuellaSensor, dedosApi:!!window.HuellaDedos,
     guia:document.getElementById('reqHuellaGuia')?.innerText.trim(),
     nota:document.getElementById('reqHuellaNota')?.innerText.trim(),
     mano:document.getElementById('reqManoTitulo')?.textContent,
     prog:document.getElementById('reqHuellaProg')?.style.width,
     resumen:document.getElementById('reqOkHuella')?.innerText
   };
 });
 // simulate the thumb resting: click the mold
 await p.evaluate(()=>{const c=document.getElementById('reqHuella');const r=c.getBoundingClientRect();
   const ev=(t)=>c.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:1,pointerType:'touch',isPrimary:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
   window.__ev=ev;ev('pointerdown');});
 await p.waitForTimeout(900);
 const medio=await p.evaluate(()=>({prog:document.getElementById('reqHuellaProg')?.style.width,leyendo:document.getElementById('reqHuellaZona').classList.contains('leyendo'),nota:document.getElementById('reqHuellaNota').innerText}));
 await p.screenshot({path:'tests/huella-sensor-medio.png'});
 await p.waitForTimeout(1200);
 await p.evaluate(()=>window.__ev('pointerup'));
 await p.waitForTimeout(300);
 const fin=await p.evaluate(()=>{
   const c=document.getElementById('reqHuella');
   let pintado=0;
   try{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i]>10)pintado++;}catch(e){}
   return {prog:document.getElementById('reqHuellaProg')?.style.width,
     capturada:document.getElementById('reqHuellaZona').classList.contains('capturada'),
     nota:document.getElementById('reqHuellaNota').innerText,
     resumen:document.getElementById('reqOkHuella')?.innerText,
     repetirVisible:!document.getElementById('reqHuellaRepetir').classList.contains('hidden'),
     pixeles:pintado};
 });
 await p.screenshot({path:'tests/huella-sensor-final.png'});
 console.log(JSON.stringify({antes,medio,fin,err},null,2));
 await b.close();})();
