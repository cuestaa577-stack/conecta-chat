/* Verifica: el texto se desplaza en las dos direcciones y la app NO cambia de pantalla. */
const { chromium } = require('playwright');

async function login(page) {
  const ced = 'V-' + (10000000 + Math.floor(Math.random() * 8000000));
  const r = await page.evaluate(async (c) => {
    const res = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombres: 'Ana', apellidos: 'P', cedula: c, birthDate: '1990-05-05', password: 'clave12345', country: 'Venezuela', phone: '4141234567' }) });
    return await res.json();
  }, ced);
  await page.evaluate((t) => localStorage.setItem('tve_token', t), r.token);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const recargas = [];
  await page.addInitScript(() => {
    window.__rec = [];
    const oR = location.reload.bind(location), oP = location.replace.bind(location);
    try { Object.defineProperty(location, 'reload', { configurable: true, value: function () { window.__rec.push('reload'); return oR(); } }); } catch (e) {}
    try { Object.defineProperty(location, 'replace', { configurable: true, value: function (u) { window.__rec.push('replace'); return oP(u); } }); } catch (e) {}
  });
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 150)));

  await page.goto('http://localhost:3111/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await login(page);

  const cdp = await ctx.newCDPSession(page);
  const t = async (tipo, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x: 195, y, id: 1 }] });

  const estado = () => page.evaluate(() => {
    const v = document.querySelector('.view.active');
    const s = v && v.querySelector('.scroll');
    return { vista: v && v.id, top: s ? Math.round(s.scrollTop) : -1, rec: window.__rec.length };
  });

  const ok = [];
  const fallo = [];
  const check = (nombre, cond, detalle) => { (cond ? ok : fallo).push(nombre + (detalle ? ' [' + detalle + ']' : '')); };

  // 1) La barra inferior esta pegada abajo
  const nav = await page.evaluate(() => {
    const r = document.querySelector('.soft-nav').getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight };
  });
  check('1. La barra inferior esta pegada abajo', nav.bottom > nav.vh - 30 && nav.top > nav.vh * 0.8,
    'top=' + nav.top + ' bottom=' + nav.bottom + ' de ' + nav.vh);

  // 2) Desplazar hacia abajo (dedo sube) desde zona libre
  const a0 = await estado();
  await t('touchStart', 500);
  for (let y = 500; y >= 200; y -= 25) { await t('touchMove', y); await page.waitForTimeout(16); }
  await t('touchEnd', 200);
  await page.waitForTimeout(700);
  const a1 = await estado();
  check('2. El texto baja al deslizar el dedo hacia arriba', a1.top > a0.top + 50, 'top ' + a0.top + ' -> ' + a1.top);
  check('3. No cambia de pantalla al desplazar', a1.vista === a0.vista, a0.vista + ' -> ' + a1.vista);
  check('4. No recarga la app al desplazar', a1.rec === a0.rec, 'recargas=' + (a1.rec - a0.rec));

  // 3) Desplazar hacia arriba (dedo baja) — vuelve
  const b0 = await estado();
  await t('touchStart', 200);
  for (let y = 200; y <= 500; y += 25) { await t('touchMove', y); await page.waitForTimeout(16); }
  await t('touchEnd', 500);
  await page.waitForTimeout(700);
  const b1 = await estado();
  check('5. El texto sube al deslizar el dedo hacia abajo', b1.top < b0.top - 50, 'top ' + b0.top + ' -> ' + b1.top);
  check('6. Sigue en la misma pantalla', b1.vista === b0.vista, b0.vista + ' -> ' + b1.vista);

  // 4) Pull-to-refresh desde el tope: NO debe recargar
  await page.evaluate(() => { document.querySelector('.view.active .scroll').scrollTop = 0; });
  await page.waitForTimeout(300);
  const c0 = await estado();
  await t('touchStart', 300);
  for (let y = 300; y <= 700; y += 25) { await t('touchMove', y); await page.waitForTimeout(20); }
  await t('touchEnd', 700);
  await page.waitForTimeout(2500);
  const c1 = await estado();
  check('7. Jalar hacia abajo NO recarga la app', c1.rec === c0.rec, 'recargas=' + (c1.rec - c0.rec));
  check('8. Jalar hacia abajo NO cambia de pantalla', c1.vista === c0.vista, c0.vista + ' -> ' + c1.vista);

  // 5) version.json devuelve la version real
  const ver = await page.evaluate(async () => (await fetch('/version.json?t=' + Date.now(), { cache: 'no-store' })).json());
  check('9. version.json devuelve la version (no vacia)', !!ver.version, 'version=' + JSON.stringify(ver.version));

  // 6) Sin errores de JavaScript
  check('10. Sin errores de JavaScript', errores.length === 0, errores.join(' | '));

  console.log('\n=== OK (' + ok.length + ') ===');
  ok.forEach(x => console.log('  OK  ' + x));
  if (fallo.length) { console.log('\n=== FALLOS (' + fallo.length + ') ==='); fallo.forEach(x => console.log('  FALLO  ' + x)); }
  console.log('\n' + (fallo.length ? 'HAY FALLOS' : 'TODO OK'));
  await browser.close();
  process.exit(fallo.length ? 1 : 0);
})();
