const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932}});
 const err=[];p.on('pageerror',e=>err.push(String(e)));
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(800);
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(2500);
 await p.evaluate(()=>{App.showView('chat',false);App.abrirRequisitos();App.reqPaso(3);});
 await p.waitForTimeout(1500);
 const ui=await p.evaluate(()=>({
   sensorVisible:!!document.getElementById('reqHuellaSensorBtn').offsetParent,
   fotoClase:document.getElementById('reqHuellaFotoBtn').className,
   fotoTexto:document.getElementById('reqHuellaFotoBtn').innerText,
   aviso:document.getElementById('reqHuellaAviso').innerText,
   nota:document.getElementById('reqHuellaNota').innerText,
   resumenHuella:document.getElementById('reqOkHuella')?.innerText,
   resumenFirma:document.getElementById('reqOkFirma')?.innerText
 }));
 await p.screenshot({path:'tests/huella-sin-sensor.png'});
 console.log(JSON.stringify({ui,err},null,2));
 await b.close();})();
