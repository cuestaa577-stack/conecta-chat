/* Verificacion visual: la renovacion de cedula de Colombia muestra COP 35.000
   en la app real, y los demas paises siguen igual. Chromium real + captura.
   Uso: NODE_PATH=/app/node_modules node tests/visual-colombia-35000.js [baseUrl] */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://127.0.0.1:4559';
const SALIDA = path.join(__dirname, '..', 'verify');
let fallos = 0;
function ok(n, c, d) { console.log((c ? 'PASS ' : 'FALLA') + '  ' + n + (d ? '  [' + d + ']' : '')); if (!c) fallos++; }

async function jpost(p, b, t) {
  const r = await fetch(BASE + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, t ? { Authorization: 'Bearer ' + t } : {}), body: JSON.stringify(b || {}) });
  return r.json();
}

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const ced = 'V-' + String(Math.floor(10000000 + Math.random() * 89999999));
  const mail = 'col' + Date.now() + '@prueba.test';
  const reg = await jpost('/api/register', { nombres: 'Ana', apellidos: 'Rojas', cedula: ced, birthDate: '1990-05-05', email: mail, password: 'clave12345', phone: '+57 300 123 4567' });
  ok('registro de Colombia', !reg.error, reg.error || '');
  const log = fs.readFileSync('/tmp/srv.log', 'utf8');
  const codes = [...log.matchAll(/Codigo para [^:]+: (\d{6})/g)].map((m) => m[1]);
  await jpost('/api/verify-email', { cedula: ced, code: codes[codes.length - 1] });
  const user = await jpost('/api/login', { cedula: ced, password: 'clave12345' });
  ok('la persona de Colombia entra', !!user.token, user.error || '');

  const b = await chromium.launch({ executablePath: '/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell' });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errores = [];
  p.on('pageerror', (e) => errores.push(String(e)));
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.evaluate((t) => localStorage.setItem('tve_token', t), user.token);
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);

  /* Recorre el flujo real: cedula -> confirmar -> inmediato -> tipo */
  await p.evaluate(() => App.pickService('cedula'));
  await p.waitForTimeout(500);
  await p.evaluate(() => App.pickConfirm(true));
  await p.waitForTimeout(500);
  await p.evaluate(() => App.pickModo('inmediato'));
  await p.waitForTimeout(500);
  await p.evaluate(() => App.continuarAgenda());
  await p.waitForTimeout(1200);

  const enPantalla = await p.evaluate(() => [...document.querySelectorAll('.option-price')].map((e) => e.textContent.trim()));
  ok('la pantalla muestra COP 35.000 en renovacion', enPantalla.includes('COP 35.000'), JSON.stringify(enPantalla));
  ok('la pantalla NO muestra COP 28.000', !enPantalla.includes('COP 28.000'), JSON.stringify(enPantalla));
  ok('extravio sigue en COP 26.000', enPantalla.includes('COP 26.000'), JSON.stringify(enPantalla));

  await p.screenshot({ path: path.join(SALIDA, 'colombia-35000.png'), fullPage: false });

  /* Los otros paises: se comprueban en tests/prueba-colombia-renovacion.js,
     que ejecuta las funciones reales de app.js y server.js. Aqui solo se
     confirma que la pantalla de Colombia no muestra ningun precio viejo. */

  ok('sin errores de JavaScript', errores.length === 0, errores.join(' | '));

  await b.close();
  console.log('\n' + (fallos === 0 ? 'TODO EN VERDE' : fallos + ' FALLOS'));
  process.exit(fallos === 0 ? 0 : 1);
})();
