const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:430,height:932}});
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(1500);
 const g=await p.evaluate(()=>{const n=document.getElementById('softNav');const r=n.getBoundingClientRect();return{hidden:n.hidden,w:Math.round(r.width),h:Math.round(r.height),pos:getComputedStyle(n).position}});
 await p.evaluate(async()=>{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cedula:'V-11111111',password:'prueba1234'})});const d=await r.json();localStorage.setItem('tve_token',d.token);localStorage.setItem('tve_me',JSON.stringify(d.user));localStorage.setItem('tve_me_ts',String(Date.now()));});
 await p.reload({waitUntil:'networkidle'});await p.waitForTimeout(2200);
 const r=await p.evaluate(()=>{const n=document.getElementById('softNav');const b=n.getBoundingClientRect();return{hidden:n.hidden,w:Math.round(b.width),h:Math.round(b.height),botones:[...n.querySelectorAll('button')].map(x=>x.innerText.trim()).filter(Boolean)}});
 console.log(JSON.stringify({invitado:g,registrado:r},null,2));
 await b.close();})();
