const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932}});
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(900);
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(2500);
 await p.evaluate(()=>App.pickService('cedula'));await p.waitForTimeout(700);
 const s1=await p.evaluate(()=>document.querySelectorAll('.flujo-progreso .fp-paso')[0]?.innerText||'sin');
 await p.evaluate(()=>App.pickConfirm(true));await p.waitForTimeout(600);
 const s2=await p.evaluate(()=>document.querySelectorAll('.flujo-progreso .fp-paso')[0]?.innerText||'sin');
 await p.evaluate(()=>App.pickModo('inmediato'));await p.waitForTimeout(700);
 const s3=await p.evaluate(()=>document.querySelectorAll('.flujo-progreso .fp-paso')[0]?.innerText||'sin');
 const guia=await p.evaluate(()=>({n:document.querySelectorAll('.pasos-guia').length,txt:(document.querySelector('.pasos-guia')||{}).innerText||''}));
 console.log(JSON.stringify({s1,s2,s3,guia}));
 await b.close();})();
