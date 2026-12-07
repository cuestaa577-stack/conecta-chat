const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:430,height:932}});
 const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(String(e)));
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(900);
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(2500);
 // abrir requisitos de cedula
 await p.evaluate(()=>App.pickService('cedula'));await p.waitForTimeout(500);
 await p.evaluate(()=>App.pickConfirm(true));await p.waitForTimeout(400);
 await p.evaluate(()=>App.pickModo('inmediato'));await p.waitForTimeout(600);
 await p.evaluate(()=>{try{App.continuarPrecio()}catch(e){}});await p.waitForTimeout(600);
 await p.evaluate(()=>{try{App.guardarDatosFlow()}catch(e){}});await p.waitForTimeout(900);
 const hayReq = await p.evaluate(()=>!!document.getElementById('reqPane3'));
 let pane = null;
 if(hayReq){ await p.evaluate(()=>App.reqPaso(3)); await p.waitForTimeout(600);
   pane = await p.evaluate(()=>({
     canvas: !!document.getElementById('reqHuella'),
     botones: [...document.querySelectorAll('#reqPane3 button')].map(x=>x.innerText.trim()).filter(Boolean),
     estado: document.getElementById('reqHuellaEstado')?.innerText,
     dedos: [...document.querySelectorAll('#reqDedos .req-dedo')].map(x=>x.innerText.trim()),
     huellaReal: !!window.HuellaReal,
     soportada: null
   }));
   pane.soportada = await p.evaluate(()=>window.HuellaReal.soportada());
   await p.screenshot({path:'tests/huella-pane.png'});
 }
 console.log(JSON.stringify({hayReq,pane,err},null,2));
 await b.close();})();
