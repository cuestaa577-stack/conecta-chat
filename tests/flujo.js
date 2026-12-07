const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:430,height:932},deviceScaleFactor:2});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8099/',{waitUntil:'networkidle'});
 const r=await p.evaluate(async()=>{
   const res=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cedula:'V-11111111',password:'prueba1234'})});
   const d=await res.json();
   localStorage.setItem('tve_token',d.token);localStorage.setItem('tve_me',JSON.stringify(d.user));localStorage.setItem('tve_me_ts',String(Date.now()));
   return !!d.token;
 });
 console.log('login ok',r);
 await p.reload({waitUntil:'networkidle'});
 await p.waitForTimeout(2500);
 console.log('vista',await p.evaluate(()=>document.querySelector('.view.active')?.id));
 await p.evaluate(()=>App.pickService('cedula'));
 await p.waitForTimeout(1500);
 console.log('progreso1',await p.evaluate(()=>document.querySelector('#chatFlow .flujo-progreso')?.innerText||'NO'));
 await p.screenshot({path:'tests/cap-paso1.png'});
 await p.evaluate(()=>App.pickConfirm(true));
 await p.waitForTimeout(600);
 console.log('progreso2',await p.evaluate(()=>document.querySelector('#chatFlow .flujo-progreso')?.innerText||'NO'));
 await p.evaluate(()=>App.pickModo('cita'));
 await p.waitForTimeout(600);
 const cal=await p.evaluate(()=>{
   const dias=[...document.querySelectorAll('.cal-dia')];
   return {abiertos:dias.filter(d=>!d.disabled).map(d=>d.textContent), nota:document.querySelector('.cal-nota')?.innerText};
 });
 console.log('calendario',JSON.stringify(cal));
 await p.screenshot({path:'tests/cap-paso2.png'});
 console.log('errores',errs);
 await b.close();
})();
