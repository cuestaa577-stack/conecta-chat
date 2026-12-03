const { chromium } = require('/app/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:4602';
const TOKEN = process.env.TOKEN || '';
let fallos = 0;
const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FALLA') + '  ' + n + (d ? '  [' + d + ']' : '')); if (!c) fallos++; };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)));
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.evaluate((t) => { localStorage.setItem('tve_token', t); localStorage.setItem('tve_vista', 'home'); localStorage.setItem('tve_bienvenida', '1'); }, TOKEN);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  const vista = () => page.evaluate(() => (document.querySelector('.view.active') || {}).id);

  /* Navegacion basica */
  await page.evaluate(() => App.openTramites());
  await page.waitForTimeout(700);
  ok('Abre Mis tramites', (await vista()) === 'tramitesView', await vista());
  await page.evaluate(() => App.back());
  await page.waitForTimeout(500);
  ok('Atras vuelve a la portada', (await vista()) === 'homeView', await vista());

  await page.evaluate(() => App.openProfile());
  await page.waitForTimeout(700);
  ok('Abre el perfil', (await vista()) === 'profileView', await vista());
  await page.evaluate(() => App.back());
  await page.waitForTimeout(500);
  ok('Atras vuelve de nuevo a la portada', (await vista()) === 'homeView', await vista());

  await page.evaluate(() => App.openChats());
  await page.waitForTimeout(700);
  ok('Abre Conversaciones', (await vista()) === 'chatsView', await vista());
  await page.evaluate(() => App.back());
  await page.waitForTimeout(500);
  ok('Atras vuelve de Conversaciones', (await vista()) === 'homeView', await vista());

  /* El atras del telefono no sale de la app */
  await page.goBack();
  await page.waitForTimeout(500);
  ok('El atras del telefono se queda en la app', (await vista()) === 'homeView', await vista());
  await page.goBack();
  await page.waitForTimeout(500);
  ok('Un segundo atras tampoco sale', (await vista()) === 'homeView', await vista());

  /* La portada sigue desplazandose despues de navegar */
  await page.mouse.move(195, 500);
  await page.mouse.wheel(0, 1200);
  await page.waitForTimeout(500);
  const st = await page.evaluate(() => document.querySelector('#homeView .scroll').scrollTop);
  ok('La portada sigue desplazandose', st > 200, 'scrollTop=' + st);

  /* El boton de pago sigue abriendo desde cualquier pantalla */
  await page.evaluate(() => App.openTramites());
  await page.waitForTimeout(600);
  await page.evaluate(() => App.abrirPago());
  await page.waitForTimeout(600);
  const pago = await page.evaluate(() => {
    const el = document.getElementById('pagoSheet');
    return { visible: !el.classList.contains('hidden'), alto: Math.round(el.getBoundingClientRect().height) };
  });
  ok('La hoja de pago abre tambien desde Mis tramites', pago.visible && pago.alto > 300, JSON.stringify(pago));
  await page.evaluate(() => App.cerrarPago());
  await page.waitForTimeout(300);
  ok('Y se cierra', await page.evaluate(() => document.getElementById('pagoSheet').classList.contains('hidden')));

  ok('Sin errores de JavaScript en la pagina', errores.length === 0, errores.join(' | '));

  console.log('\n' + (fallos ? fallos + ' FALLOS' : 'TODO OK'));
  await browser.close();
  process.exit(fallos ? 1 : 0);
})();
