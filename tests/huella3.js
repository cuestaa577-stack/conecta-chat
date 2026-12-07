const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932}});
 await p.goto('http://127.0.0.1:8099/',{waitUntil:'networkidle'});await p.waitForTimeout(800);
 await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
 await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
 await p.waitForTimeout(2500);
 await p.evaluate(()=>{App.showView('chat',false);App.abrirRequisitos();App.reqPaso(3);});
 await p.waitForTimeout(900);
 await p.screenshot({path:'tests/huella-real-pane.png'});
 await b.close();})();
