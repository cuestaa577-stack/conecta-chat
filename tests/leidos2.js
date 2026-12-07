const B='http://127.0.0.1:8099';
async function post(p,b,t){const r=await fetch(B+p,{method:'POST',headers:{'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},body:JSON.stringify(b||{})});return r.json();}
async function get(p,t){const r=await fetch(B+p,{headers:t?{Authorization:'Bearer '+t}:{}});return r.json();}
(async()=>{
 const adm=await post('/api/login',{cedula:'enelextranjerovenezolanos@gmail.com',password:'admin1234'});
 if(!adm.token)return console.log('ADMIN LOGIN FAIL',adm);
 const u=await post('/api/login',{cedula:'V-11111111',password:'prueba1234'});
 if(!u.token)return console.log('USER LOGIN FAIL',u);
 let chats=await get('/api/chats',u.token);
 let chat=(chats.chats||[]).find(c=>c&&c.id);
 if(!chat){const s=await post('/api/chats/start',{servicio:'cedula'},u.token);console.log('start',JSON.stringify(s).slice(0,200));chats=await get('/api/chats',u.token);chat=(chats.chats||[]).find(c=>c&&c.id);}
 const id=chat.id;
 const before=(await get('/api/chats',u.token)).chats.find(c=>c.id===id).unread;
 await post('/api/chats/'+id+'/mensaje',{text:'Mensaje de prueba '+Date.now()},adm.token);
 const afterSend=(await get('/api/chats',u.token)).chats.find(c=>c.id===id).unread;
 const leido=await post('/api/chats/'+id+'/leido',{},u.token);
 const afterRead=(await get('/api/chats',u.token)).chats.find(c=>c.id===id).unread;
 await post('/api/chats/'+id+'/mensaje',{text:'Otro mensaje '+Date.now()},adm.token);
 const afterNew=(await get('/api/chats',u.token)).chats.find(c=>c.id===id).unread;
 console.log(JSON.stringify({id,before,afterSend,leido,afterRead,afterNew},null,2));
})();
