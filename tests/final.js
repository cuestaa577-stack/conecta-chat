const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:430,height:932},deviceScaleFactor:2});
 await p.goto('http://localhost:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(1800);
 await p.evaluate(()=>{const n=document.querySelector('.notif-banner,#notifBanner,#installBar,.install-bar');});
 await p.screenshot({path:'tests/final-portada.png'});
 await p.evaluate(()=>App.pickService('licencia'));await p.waitForTimeout(900);
 await p.screenshot({path:'tests/final-registro.png'});
 await p.evaluate(async()=>{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cedula:'V-11111111',password:'prueba1234'})});const d=await r.json();localStorage.setItem('tve_token',d.token);localStorage.setItem('tve_me',JSON.stringify(d.user));localStorage.setItem('tve_me_ts',String(Date.now()));});
 await p.reload({waitUntil:'networkidle'});await p.waitForTimeout(2500);
 await p.evaluate(()=>App.pickService('cedula'));await p.waitForTimeout(1200);
 await p.evaluate(()=>App.pickConfirm(true));await p.waitForTimeout(500);
 await p.evaluate(()=>App.pickModo('cita'));await p.waitForTimeout(700);
 await p.screenshot({path:'tests/final-paso2.png'});
 await b.close();
})();
