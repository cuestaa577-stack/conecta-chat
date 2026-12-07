const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:430,height:932},deviceScaleFactor:2});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(1600);
 const guest=await p.evaluate(()=>{
   const n=document.getElementById('softNav'),c=document.getElementById('guestCta');
   return {navHidden:n.hidden, navVisible:!!(n.offsetParent), ctaHidden:c.hidden, ctaVisible:!!c.offsetParent};
 });
 console.log('INVITADO',JSON.stringify(guest));
 await p.screenshot({path:'tests/barra-invitado.png',fullPage:false});
 await p.evaluate(async()=>{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cedula:'V-11111111',password:'prueba1234'})});const d=await r.json();localStorage.setItem('tve_token',d.token);localStorage.setItem('tve_me',JSON.stringify(d.user));localStorage.setItem('tve_me_ts',String(Date.now()));});
 await p.reload({waitUntil:'networkidle'});await p.waitForTimeout(2400);
 const reg=await p.evaluate(()=>{
   const n=document.getElementById('softNav'),c=document.getElementById('guestCta');
   return {navHidden:n.hidden, navVisible:!!n.offsetParent, ctaHidden:c.hidden, botones:[...n.querySelectorAll('button')].filter(x=>x.offsetParent).map(x=>x.innerText.trim())};
 });
 console.log('REGISTRADO',JSON.stringify(reg));
 await p.screenshot({path:'tests/barra-registrado.png'});
 console.log('errores',errs);
 await b.close();
})();
