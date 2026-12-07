const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932}});
 const err=[];p.on('pageerror',e=>err.push(String(e)));
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(800);
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(2500);
 await p.evaluate(()=>{App.showView('chat',false);App.abrirRequisitos();App.reqPaso(2);});
 await p.waitForTimeout(900);
 // toque sin mover
 const box=await p.locator('#reqFirma').boundingBox();
 await p.mouse.move(box.x+40,box.y+40);await p.mouse.down();await p.mouse.up();
 await p.waitForTimeout(400);
 const trasToque=await p.evaluate(()=>({firma:!!document.getElementById('reqOkFirma').innerText.match(/Firmada/),txt:document.getElementById('reqOkFirma').innerText}));
 // trazo real
 await p.mouse.move(box.x+50,box.y+60);await p.mouse.down();
 for(let i=0;i<12;i++)await p.mouse.move(box.x+50+i*8,box.y+60+i*6);
 await p.mouse.up();await p.waitForTimeout(500);
 const trasTrazo=await p.evaluate(()=>({txt:document.getElementById('reqOkFirma').innerText}));
 console.log(JSON.stringify({trasToque,trasTrazo,err},null,2));
 await b.close();})();
