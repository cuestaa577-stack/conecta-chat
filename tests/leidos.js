const { chromium } = require('playwright');
const B='http://127.0.0.1:8099';
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932}});
 const err=[];p.on('pageerror',e=>err.push(String(e)));
 await p.goto(B,{waitUntil:'networkidle'});await p.waitForTimeout(700);
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(2500);

 const out = await p.evaluate(async()=>{
   const tk=localStorage.getItem('tve_token');
   const H={'Content-Type':'application/json','Authorization':'Bearer '+tk};
   // 1. crear conversacion
   const st=await fetch('/api/chats/start',{method:'POST',headers:H,body:JSON.stringify({service:'cedula'})});
   const chat=await st.json();
   const chatId=chat.chatId||(chat.chat&&chat.chat.id)||chat.id;
   // 2. admin entra y escribe
   const al=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'tZECvPTFLPBi'})});
   const ad=await al.json();
   const AH={'Content-Type':'application/json','Authorization':'Bearer '+(ad.token||'')};
   const msg=await fetch('/api/chats/'+chatId+'/mensaje',{method:'POST',headers:AH,body:JSON.stringify({text:'Hola, soy tu gestor. Mensaje de prueba.'})});
   const mr=await msg.json();
   // 3. leer lista como persona
   const lista=await (await fetch('/api/chats',{headers:H})).json();
   const c1=(lista.chats||[]).find(c=>c.id===chatId);
   return {chatId, adminStatus:al.status, msgStatus:msg.status, msgResp:mr, unreadAntes:c1&&c1.unread};
 });
 // 4. abrir el chat en la app
 await p.evaluate(id=>App.openChat(id), out.chatId);
 await p.waitForTimeout(1800);
 const trasAbrir = await p.evaluate(async(id)=>{
   const tk=localStorage.getItem('tve_token');
   const H={'Authorization':'Bearer '+tk};
   const lista=await (await fetch('/api/chats',{headers:H})).json();
   const c=(lista.chats||[]).find(x=>x.id===id);
   const fila=document.querySelector('.chat-row[data-chat="'+id+'"]');
   return {unreadServidor:c&&c.unread, filaSinLeer:fila?fila.classList.contains('sin-leer'):null, badge:document.getElementById('chatsBadge').hidden};
 }, out.chatId);
 // 5. recargar la lista (simula volver a entrar) y ver que sigue en 0
 await p.evaluate(()=>{location.reload()});
 await p.waitForTimeout(3000);
 const trasRecarga = await p.evaluate(async(id)=>{
   const tk=localStorage.getItem('tve_token');
   const H={'Authorization':'Bearer '+tk};
   const lista=await (await fetch('/api/chats',{headers:H})).json();
   const c=(lista.chats||[]).find(x=>x.id===id);
   return {unreadServidor:c&&c.unread, badgeOculto:document.getElementById('chatsBadge').hidden};
 }, out.chatId);
 console.log(JSON.stringify({out,trasAbrir,trasRecarga,err},null,2));
 await b.close();})();
