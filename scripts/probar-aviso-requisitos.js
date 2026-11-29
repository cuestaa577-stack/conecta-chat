/* Prueba del aviso verde de foto, firma y huella.
   ---------------------------------------------------------------------
   Comprueba en un navegador real que:
     1. El aviso NO sale al abrir el chat sin datos personales.
     2. El aviso SALE cuando en el chat ya hay datos personales (cedula).
     3. El aviso NO sale dentro de la pantalla de foto, firma y huella.
   Uso:  node scripts/probar-aviso-requisitos.js [http://127.0.0.1:3998]
*/
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:3998';
const CEDULA = 'V-19' + String(Date.now()).slice(-6);

function ok(cond, txt) {
  console.log((cond ? 'OK    ' : 'FALLA ') + txt);
  if (!cond) process.exitCode = 1;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
  page.on('pageerror', (e) => console.log('[error de pagina] ' + e.message));

  await page.goto(BASE, { waitUntil: 'domcontentloaded' });

  /* --- Registro --- */
  await page.evaluate(async (cedula) => {
    const r = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Prueba Aviso', cedula: cedula, birthDate: '1990-05-05',
        password: 'Clave12345', phone: '04141234567', country: 'Venezuela',
      }),
    });
    const d = await r.json();
    if (d.token) localStorage.setItem('tve_token', d.token);
    return d;
  }, CEDULA);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  /* --- Abrir un chat con tramite (sin datos personales) --- */
  const chatId = await page.evaluate(async () => {
    const r = await fetch('/api/chats/start', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + localStorage.getItem('tve_token'),
      },
      body: JSON.stringify({ tramite: { service: 'cedula', serviceLabel: 'Cedula de identidad', subtype: 'renovacion', subtypeLabel: 'Renovacion', grade: '' } }),
    });
    const d = await r.json();
    return d.chat.id;
  });
  await page.evaluate(async (id) => { await App.openChat(id); }, chatId);
  await page.waitForTimeout(2000);

  const fab = page.locator('#reqFab');
  ok(await fab.evaluate((el) => el.classList.contains('hidden')),
    '1. Sin datos personales el aviso verde NO aparece');

  /* --- Escribir la cedula en el chat --- */
  /* El envio real va por WebSocket: se usa la propia app. */
  await page.evaluate((cedula) => {
    const box = document.getElementById('chatText');
    if (box) { box.value = 'Mi cedula es ' + cedula; }
    App.sendText();
  }, CEDULA);
  await page.waitForTimeout(2000);

  ok(!(await fab.evaluate((el) => el.classList.contains('hidden'))),
    '2. Con datos personales en el chat el aviso verde SI aparece');

  /* --- Abrir la hoja de foto, firma y huella --- */
  await page.evaluate(() => App.abrirRequisitos());
  await page.waitForTimeout(900);
  ok(await fab.evaluate((el) => el.classList.contains('hidden')),
    '3. Dentro de la pantalla de foto, firma y huella el aviso NO aparece');

  /* --- Cerrar la hoja: el aviso vuelve --- */
  await page.evaluate(() => App.cerrarRequisitos());
  await page.waitForTimeout(900);
  ok(!(await fab.evaluate((el) => el.classList.contains('hidden'))),
    '4. Al cerrar la hoja el aviso vuelve a su sitio');

  await browser.close();
  console.log(process.exitCode ? 'HAY FALLOS' : 'TODO OK');
})().catch((e) => { console.error(e); process.exit(1); });
