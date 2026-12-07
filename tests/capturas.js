const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:430,height:932},deviceScaleFactor:2});
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(1800);
 await p.screenshot({path:'tests/vista-invitado.png'});
 await p.evaluate(()=>App.irARegistro());await p.waitForTimeout(700);
 await p.screenshot({path:'tests/vista-registro.png'});
 await p.evaluate(async()=>{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cedula:'V-11111111',password:'prueba1234'})});const d=await r.json();localStorage.setItem('tve_token',d.token);localStorage.setItem('tve_me',JSON.stringify(d.user));localStorage.setItem('tve_me_ts',String(Date.now()));});
 await p.reload({waitUntil:'networkidle'});await p.waitForTimeout(2500);
 await p.screenshot({path:'tests/vista-registrado.png'});
 await b.close();})();
