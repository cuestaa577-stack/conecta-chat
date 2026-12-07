const { chromium } = require('playwright');
(async()=>{
const b=await chromium.launch();const p=await b.newPage();
await p.goto('http://127.0.0.1:8099',{waitUntil:'networkidle'});await p.waitForTimeout(1000);
await p.evaluate(()=>App.irALogin());await p.waitForTimeout(300);
await p.fill('#loginCedula','V-11111111');await p.fill('#loginPassword','prueba1234');await p.click('#loginBtn');
await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(()=>{
 const e=document.getElementById('trustRow');const s=document.getElementById('softTrust');
 const chain=(el)=>{const out=[];let n=el;while(n&&n!==document.body){const c=getComputedStyle(n);out.push(n.tagName+'.'+(n.className||'')+' display='+c.display+' h='+Math.round(n.getBoundingClientRect().height));n=n.parentElement;}return out};
 return {hiddenAttr:e.hidden, rect:e.getBoundingClientRect().height, chain:chain(e), softHidden:s&&s.hidden, softRect:s&&s.getBoundingClientRect().height};
}),null,2));
await b.close();})();
