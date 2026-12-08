const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.argv[2] || 'http://127.0.0.1:8099';
const OUT = process.argv[3] || '/workspace/documents/aviso-whatsapp';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const cedula = 'V-87654321';
  await fetch(BASE + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombres: 'ANA', apellidos: 'PRUEBA', cedula, birthDate: '1990-05-04', phone: '04125550134', country: 'Venezuela', password: 'Prueba12345' }) });
  await p.goto(BASE + '/'); await p.waitForTimeout(2500);
  await p.evaluate(async (c) => {
    App.authTab('login');
    document.querySelector('#loginCedula').value = c;
    document.querySelector('#loginPassword').value = 'Prueba12345';
    await App.submitLogin();
    await new Promise(r => setTimeout(r, 3000));
  }, cedula);
  await p.waitForTimeout(1500);
  await p.evaluate(() => App.pickService('cedula')); await p.waitForTimeout(2000);
  await p.evaluate(() => App.pickConfirm(true)); await p.waitForTimeout(700);
  await p.evaluate(() => App.continuarAgenda()); await p.waitForTimeout(700);
  await p.evaluate(() => App.pickOption('renovacion')); await p.waitForTimeout(700);
  await p.evaluate(() => App.continuarPrecio()); await p.waitForTimeout(700);
  await p.evaluate(() => {
    document.querySelector('#datNombres').value = 'ANA';
    document.querySelector('#datApellidos').value = 'PRUEBA';
    document.querySelector('#datCedula').value = 'V-87654321';
    document.querySelector('#datBirth').value = '1990-05-04';
    App.guardarDatosFlow();
  });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const e = document.querySelector('.aviso-antes'); if (e) e.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(600);
  await p.screenshot({ path: OUT + '/aviso-antes-de-continuar.png' });
  await p.evaluate(() => App.openChats()); await p.waitForTimeout(2000);
  await p.screenshot({ path: OUT + '/whatsapp-conversaciones.png' });
  const ids = await p.evaluate(async () => {
    const t = localStorage.getItem('tve_token');
    const r = await fetch('/api/chats', { headers: { Authorization: 'Bearer ' + t } });
    const d = await r.json(); return (d.chats || []).map(c => c.id);
  });
  if (ids.length) {
    await p.evaluate((id) => App.openChat(id), ids[0]); await p.waitForTimeout(2200);
    await p.screenshot({ path: OUT + '/whatsapp-en-conversacion.png' });
  }
  await b.close();
  console.log('ok ' + OUT);
})().catch(e => { console.error(e.message); process.exit(1); });
