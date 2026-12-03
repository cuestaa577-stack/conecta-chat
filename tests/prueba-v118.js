const { chromium } = require('/app/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:4601';
const TOKEN = process.env.TOKEN || '';
let fallos = 0;
const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FALLA') + '  ' + n + (d ? '  [' + d + ']' : '')); if (!c) fallos++; };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.evaluate((t) => { localStorage.setItem('tve_token', t); localStorage.setItem('tve_vista', 'home'); localStorage.setItem('tve_bienvenida', '1'); }, TOKEN);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  /* ---------- 1. La portada se desplaza ---------- */
  const s0 = await page.evaluate(() => {
    const sc = document.querySelector('#homeView .scroll');
    return { clientH: sc.clientHeight, scrollH: sc.scrollHeight };
  });
  ok('La portada tiene area desplazable', s0.scrollH > s0.clientH + 100, s0.scrollH + ' > ' + s0.clientH);
  await page.mouse.move(195, 500);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(500);
  const s1 = await page.evaluate(() => document.querySelector('#homeView .scroll').scrollTop);
  ok('La portada se desplaza de verdad', s1 > 100, 'scrollTop=' + s1);
  const dentro = await page.evaluate(() => {
    const sc = document.querySelector('#homeView .scroll');
    return ['institutions', 'galeria', 'refs', 'resenas', 'site-footer'].every((c) => {
      const el = document.querySelector('#homeView .' + c);
      return el && sc.contains(el);
    });
  });
  ok('Instituciones, galeria, referencias, resenas y pie estan dentro del scroll', dentro);
  await page.evaluate(() => { document.querySelector('#homeView .scroll').scrollTop = 0; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: '/tmp/v1-portada.png' });

  /* ---------- 2. La hoja de pago NO sale sola ---------- */
  const antes = await page.evaluate(() => {
    const el = document.getElementById('pagoSheet');
    return { oculta: el.classList.contains('hidden'), alto: Math.round(el.getBoundingClientRect().height) };
  });
  ok('La hoja de pago no se ve al entrar', antes.oculta && antes.alto === 0, JSON.stringify(antes));

  /* ---------- 3. Se abre al pulsar y muestra el metodo del pais ---------- */
  await page.click('.soft-nav .nav-pago');
  await page.waitForTimeout(600);
  const ab = await page.evaluate(() => {
    const el = document.getElementById('pagoSheet');
    const b = el.getBoundingClientRect();
    const txt = (document.getElementById('pagoSheetBody') || {}).innerText || '';
    return { alto: Math.round(b.height), visible: !el.classList.contains('hidden'), txt };
  });
  ok('La hoja se abre al pulsar el boton', ab.visible && ab.alto > 300, 'alto=' + ab.alto);
  ok('La hoja muestra el metodo del pais', /M\u00e9todo de pago/.test(ab.txt) || /Con qu\u00e9 vas a pagar/.test(ab.txt));
  await page.screenshot({ path: '/tmp/v2-pago.png' });

  /* ---------- 4. El atras cierra la hoja ---------- */
  await page.evaluate(() => App.cerrarPago());
  await page.click('.soft-nav .nav-pago');
  await page.waitForTimeout(400);
  const abierta = await page.evaluate(() => !document.getElementById('pagoSheet').classList.contains('hidden'));
  await page.goBack();
  await page.waitForTimeout(500);
  const cerrada = await page.evaluate(() => document.getElementById('pagoSheet').classList.contains('hidden'));
  ok('El atras cierra la hoja de pago', abierta && cerrada, 'abierta=' + abierta + ' cerrada=' + cerrada);
  const sigueEnPortada = await page.evaluate(() => (document.querySelector('.view.active') || {}).id);
  ok('El atras no saca de la portada', sigueEnPortada === 'homeView', sigueEnPortada);

  /* ---------- 5. El boton de cerrar funciona ---------- */
  await page.click('.soft-nav .nav-pago');
  await page.waitForTimeout(300);
  await page.click('#pagoSheet .sheet-head .iconbtn');
  await page.waitForTimeout(300);
  const cerrada2 = await page.evaluate(() => document.getElementById('pagoSheet').classList.contains('hidden'));
  ok('El boton de cerrar cierra la hoja', cerrada2);

  console.log('\n' + (fallos ? fallos + ' FALLOS' : 'TODO OK'));
  await browser.close();
  process.exit(fallos ? 1 : 0);
})();
