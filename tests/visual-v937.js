/* Verificacion visual v9.37: abre la app real en Chromium y comprueba en
   pantalla los iconos por tramite, el aviso de bloqueo y el aviso nativo. */
const { chromium } = require('playwright');
const B = process.argv[2] || 'http://127.0.0.1:8099';
const OUT = process.argv[3] || '/tmp/shots';
const fs = require('fs');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell',
  });
  const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });

  await page.goto(B, { waitUntil: 'networkidle' });

  /* Entra como gestor. */
  const adm = await page.evaluate(async () => {
    const r = await fetch('/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@test.com', password: 'Admin12345' }),
    });
    return r.json();
  });
  await page.evaluate((t) => { localStorage.setItem('token', t); }, adm.token);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  /* Iconos: los tres servicios deben cargar de verdad (naturalWidth > 0). */
  const iconos = await page.evaluate(async () => {
    const rutas = ['logos/saime.png', 'logos/intt.png', 'logos/justicia-paz.svg'];
    const out = {};
    for (const r of rutas) {
      out[r] = await new Promise((res) => {
        const im = new Image();
        im.onload = () => res(im.naturalWidth > 0 ? im.naturalWidth : 0);
        im.onerror = () => res(0);
        im.src = r;
      });
    }
    return out;
  });
  console.log('ICONOS:', JSON.stringify(iconos));

  /* Banderas reales. */
  const banderas = await page.evaluate(async () => {
    const out = {};
    for (const p of ['ve', 'cl', 'ec', 'co', 'pe', 'ar']) {
      out[p] = await new Promise((res) => {
        const im = new Image();
        im.onload = () => res(im.naturalWidth);
        im.onerror = () => res(0);
        im.src = 'banderas/' + p + '.png';
      });
    }
    return out;
  });
  console.log('BANDERAS:', JSON.stringify(banderas));

  /* Aviso nativo: se abre y tiene las dos opciones. */
  await page.evaluate(() => App.pedirConfirmacion('Eliminar tramite', 'Se eliminara el tramite de prueba.', () => {}));
  await page.waitForTimeout(400);
  const aviso = await page.evaluate(() => {
    const h = document.querySelector('#confirmarSheet');
    const visible = h && !h.classList.contains('hidden');
    const botones = Array.from(h ? h.querySelectorAll('button') : []).map((b) => b.textContent.trim());
    return { visible, botones };
  });
  console.log('AVISO:', JSON.stringify(aviso));
  await page.screenshot({ path: OUT + '/aviso-nativo.png' });
  await page.evaluate(() => App.cerrarConfirmar());

  /* Referencias con foto y bandera. */
  await page.evaluate(() => { try { showView('home'); } catch (e) {} });
  await page.waitForTimeout(1200);
  const refs = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('.ref-ava img, .ref-card img'));
    const banderas = Array.from(document.querySelectorAll('.ref-bandera'));
    return {
      fotos: imgs.length,
      fotosCargadas: imgs.filter((i) => i.naturalWidth > 0).length,
      banderas: banderas.length,
      banderasCargadas: banderas.filter((i) => i.naturalWidth > 0).length,
    };
  });
  console.log('REFERENCIAS:', JSON.stringify(refs));
  await page.screenshot({ path: OUT + '/referencias.png', fullPage: false });

  console.log('ERRORES_JS:', errores.length ? JSON.stringify(errores.slice(0, 5)) : 'ninguno');
  await browser.close();
})().catch((e) => { console.error('FALLO:', e.message); process.exit(1); });
