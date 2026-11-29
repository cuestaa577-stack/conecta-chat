/* Verificacion visual de la app PUBLICADA (solo lectura: no inicia sesion ni
   escribe nada). Comprueba que los assets nuevos cargan y que el aviso nativo
   esta en el DOM. */
const { chromium } = require('playwright');
const B = process.argv[2] || 'https://gestionadministrativaenasesoria.lat';
const OUT = process.argv[3] || '/tmp/live';
const fs = require('fs');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell',
  });
  const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));

  await page.goto(B, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2500);

  const assets = await page.evaluate(async () => {
    const rutas = [
      'logos/saime.png', 'logos/intt.png', 'logos/justicia-paz.svg',
      'banderas/ve.png', 'banderas/cl.png', 'banderas/ec.png',
      'banderas/co.png', 'banderas/pe.png', 'banderas/ar.png',
      'referencias/ref_venezolano.jpg', 'referencias/ref_venezolano_v6.jpg',
    ];
    const out = {};
    for (const r of rutas) {
      out[r] = await new Promise((res) => {
        const im = new Image();
        im.onload = () => res(im.naturalWidth);
        im.onerror = () => res(0);
        im.src = r;
      });
    }
    return out;
  });
  console.log('ASSETS:', JSON.stringify(assets));

  const dom = await page.evaluate(() => ({
    version: (typeof APP_VERSION !== 'undefined' ? APP_VERSION : (window.APP_VERSION || '?')),
    avisoNativo: !!document.querySelector('#confirmarSheet'),
    botonEliminar: !!document.querySelector('#confirmarSi'),
    botonBloquear: !!document.querySelector('#chatBlockBtn'),
    avisoBloqueo: !!document.querySelector('#chatBloqueo'),
    iconosTramite: (typeof ICONO_TRAMITE !== 'undefined') ? ICONO_TRAMITE : null,
  }));
  console.log('DOM:', JSON.stringify(dom));

  await page.screenshot({ path: OUT + '/publicada.png' });
  console.log('ERRORES_JS:', errores.length ? JSON.stringify(errores.slice(0, 5)) : 'ninguno');
  await browser.close();
})().catch((e) => { console.error('FALLO:', e.message); process.exit(1); });
