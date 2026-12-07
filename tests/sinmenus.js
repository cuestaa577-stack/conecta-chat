const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:430,height:932}});
 const err=[];p.on('pageerror',e=>err.push(String(e)));
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});
 await p.waitForTimeout(7000); // esperar los timers que antes abrian cosas
 const estado = await p.evaluate(()=>({
   bienvenida: !!document.querySelector('.bienvenida-capa'),
   installBanner: (()=>{const e=document.getElementById('installBanner');return e?!!e.offsetParent:false})(),
   notifBanner: (()=>{const e=document.getElementById('notifBanner');return e?!!e.offsetParent:false})(),
   gbPasos: document.querySelectorAll('.gb-pasos').length,
   guiaVisible: (()=>{const e=document.querySelector('.pasos-guia');return e?!!e.offsetParent:false})(),
   capasAbiertas: [...document.querySelectorAll('.sheet, .modal')].filter(e=>e.offsetParent).map(e=>e.id)
 }));
 // Login y ver que no se abra nada solo
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(4000);
 const trasLogin = await p.evaluate(()=>({
   bienvenida: !!document.querySelector('.bienvenida-capa'),
   homeActiva: !!document.querySelector('#homeView.view.active'),
   capas: [...document.querySelectorAll('.sheet, .modal')].filter(e=>e.offsetParent).map(e=>e.id)
 }));
 // Elegir tramite -> debe aparecer la guia de pasos
 await p.evaluate(()=>App.pickService('cedula'));await p.waitForTimeout(800);
 const paso1 = await p.evaluate(()=>({guia:document.querySelectorAll('.pasos-guia').length, progreso:!!document.querySelector('.flujo-progreso')}));
 await p.evaluate(()=>App.pickConfirm(true));await p.waitForTimeout(600);
 await p.evaluate(()=>{App.pickModo('inmediato')});await p.waitForTimeout(800);
 const pasoPrecio = await p.evaluate(()=>({guia:document.querySelectorAll('.pasos-guia').length, items:document.querySelectorAll('.pasos-lista li').length}));
 console.log(JSON.stringify({estado,trasLogin,paso1,pasoPrecio,err},null,2));
 await b.close();})();
