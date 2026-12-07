const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:430,height:932}});
 await p.goto('http://localhost:8099/',{waitUntil:'networkidle'});
 await p.waitForTimeout(1500);
 await p.evaluate(()=>{document.querySelectorAll('#notifBanner,#installBar,.install-bar,.notif-banner,.ios-sheet').forEach(e=>e.remove());});
 const info=await p.evaluate(()=>{
   const s=document.querySelector('#homeView .scroll');
   s.scrollTop=s.scrollHeight;
   return {h:s.scrollHeight, ch:s.clientHeight, nav:!!document.getElementById('softNav')&&document.getElementById('softNav').hidden};
 });
 console.log(JSON.stringify(info));
 await p.waitForTimeout(700);
 await p.screenshot({path:'tests/full-bottom2.png'});
 await b.close();
})();
