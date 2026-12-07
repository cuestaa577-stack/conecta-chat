const { chromium } = require('playwright');
const fs=require('fs');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932}});
 const err=[];p.on('pageerror',e=>err.push(String(e)));
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(800);
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(2500);
 await p.evaluate(()=>{try{App.abrirRequisitos()}catch(e){window.__e=String(e)}});
 await p.waitForTimeout(700);
 await p.evaluate(()=>App.reqPaso(3));await p.waitForTimeout(500);
 await p.screenshot({path:'tests/huella-pane2.png'});
 const antes=await p.evaluate(()=>({estado:document.getElementById('reqHuellaEstado').innerText,canvas:!!document.getElementById('reqHuella')}));
 // click sensor en escritorio (sin sensor)
 await p.evaluate(()=>document.getElementById('reqHuellaSensorBtn').click());await p.waitForTimeout(2500);
 const trasSensor=await p.evaluate(()=>({estado:document.getElementById('reqHuellaEstado').innerText,nota:document.getElementById('reqHuellaNota').innerText,toast:(document.querySelector('.toast')||{}).innerText||''}));
 // foto real
 fs.writeFileSync('/tmp/pulgar.jpg', Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==','base64'));
 await p.evaluate(()=>{});await p.setInputFiles('#reqHuellaArchivo','/tmp/pulgar.jpg');await p.waitForTimeout(1200);
 const trasFoto=await p.evaluate(()=>({estado:document.getElementById('reqHuellaEstado').innerText,nota:document.getElementById('reqHuellaNota').innerText,pruebaVisible:!document.getElementById('reqHuellaPrueba').hidden,img:document.getElementById('reqHuellaImg').src.slice(0,30)}));
 await p.screenshot({path:'tests/huella-foto.png'});
 console.log(JSON.stringify({antes,trasSensor,trasFoto,err,errApp:await p.evaluate(()=>window.__e||'')},null,2));
 await b.close();})();
