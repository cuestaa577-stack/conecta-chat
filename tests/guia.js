const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932}});
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(900);
 const invitado=await p.evaluate(()=>({guia:document.querySelectorAll('.pasos-guia').length}));
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(2500);
 const antes=await p.evaluate(()=>({guia:document.querySelectorAll('.pasos-guia').length}));
 await p.evaluate(()=>App.pickService('cedula'));await p.waitForTimeout(800);
 const despues=await p.evaluate(()=>({guia:document.querySelectorAll('.pasos-guia').length, items:[...document.querySelectorAll('.pasos-lista li')].map(x=>x.innerText.trim()), paso:document.querySelector('.fp-paso')?.innerText}));
 await p.screenshot({path:'tests/guia-tramite.png'});
 console.log(JSON.stringify({invitado,antes,despues},null,2));
 await b.close();})();
