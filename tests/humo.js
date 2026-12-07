const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:430,height:932}});
 const errs=[];p.on('pageerror',e=>errs.push('PE:'+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CE:'+m.text())});
 await p.goto('http://localhost:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(1500);
 const check=async(nombre,fn)=>{
   await p.evaluate(()=>{localStorage.removeItem('tve_token');localStorage.removeItem('tve_me');App.modoInvitado();});
   await p.waitForTimeout(300);
   await p.evaluate(fn);await p.waitForTimeout(500);
   const r=await p.evaluate(()=>({auth:!document.getElementById('authScreen').classList.contains('hidden'),reg:!document.getElementById('registerPanel').classList.contains('hidden')}));
   console.log(nombre, JSON.stringify(r));
 };
 await check('perfil',()=>App.openProfile());
 await check('tramites',()=>App.openTramites());
 await check('pago',()=>App.abrirPago());
 await check('chats',()=>App.openChats());
 await check('servicio-rif',()=>App.pickService('rif'));

 // login real y logout
 await p.evaluate(async()=>{
   const res=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cedula:'V-11111111',password:'prueba1234'})});
   const d=await res.json();localStorage.setItem('tve_token',d.token);localStorage.setItem('tve_me',JSON.stringify(d.user));localStorage.setItem('tve_me_ts',String(Date.now()));
 });
 await p.reload({waitUntil:'networkidle'});await p.waitForTimeout(2500);
 console.log('login vista',await p.evaluate(()=>document.querySelector('.view.active')?.id), 'avatar visible',await p.evaluate(()=>!document.getElementById('myAvatarBtn').hidden));
 await p.evaluate(()=>App.logout(true));await p.waitForTimeout(800);
 console.log('tras logout',await p.evaluate(()=>({home:document.querySelector('.view.active')?.id,app:!document.getElementById('appScreen').classList.contains('hidden'),auth:!document.getElementById('authScreen').classList.contains('hidden'),guest:!document.getElementById('guestTopActions').hidden})));
 console.log('errores',errs);
 await b.close();
})();
