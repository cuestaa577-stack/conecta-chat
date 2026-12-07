const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:430,height:932}});
 await p.goto('http://localhost:8099/',{waitUntil:'networkidle'});
 await p.waitForTimeout(1500);
 await p.evaluate(()=>{document.querySelectorAll('#notifBanner,#installBar,.install-bar,.notif-banner').forEach(e=>e.remove());});
 await p.evaluate(()=>{const n=document.getElementById('softNav');n&&n.remove();});
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
 await p.waitForTimeout(600);
 await p.screenshot({path:'tests/full-bottom.png'});
 await b.close();
})();
