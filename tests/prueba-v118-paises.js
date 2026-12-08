const { chromium } = require('/app/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:4601';
let fallos = 0;
const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FALLA') + '  ' + n + (d ? '  [' + d + ']' : '')); if (!c) fallos++; };

const CUENTAS = [
  { pais: 'Venezuela', cedula: 'V-12345678', metodo: 'Pago Movil', dato: 'Banesco' },
  { pais: 'Colombia', cedula: 'V-20000001', metodo: 'Nequi', dato: '3161154996' },
  { pais: 'Chile', cedula: 'V-20000002', metodo: 'Banco Estado', dato: '27670090-1' },
  { pais: 'Ecuador', cedula: 'V-20000003', metodo: 'Banco Pichincha', dato: '4364629800' },
];

(async () => {
  const browser = await chromium.launch();
  for (const c of CUENTAS) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const r = await page.request.post(BASE + '/api/login', { data: { cedula: c.cedula, password: 'Prueba1234' } });
    const j = await r.json();
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.evaluate((t) => { localStorage.setItem('tve_token', t); localStorage.setItem('tve_vista', 'home'); localStorage.setItem('tve_bienvenida', '1'); }, j.token);
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1800);

    const me = await (await page.request.get(BASE + '/api/me', { headers: { Authorization: 'Bearer ' + j.token } })).json();
    const paisReal = (me.user && me.user.country) || '';
    ok(c.pais + ': la cuenta tiene el pais', paisReal === c.pais, paisReal);

    await page.click('.soft-nav .nav-pago');
    await page.waitForTimeout(600);
    const hoja = await page.evaluate(() => {
      const el = document.getElementById('pagoSheet');
      const b = el.getBoundingClientRect();
      const txt = (document.getElementById('pagoSheetBody') || {}).innerText || '';
      const opciones = Array.from(document.querySelectorAll('#pagoSheetBody select option')).map((o) => o.value);
      return { alto: Math.round(b.height), visible: !el.classList.contains('hidden'), txt, opciones };
    });
    ok(c.pais + ': la hoja se abre y se ve', hoja.visible && hoja.alto > 300, 'alto=' + hoja.alto);
    ok(c.pais + ': metodo ' + c.metodo, hoja.txt.indexOf(c.metodo) >= 0);
    ok(c.pais + ': dato ' + c.dato, hoja.txt.indexOf(c.dato) >= 0);
    ok(c.pais + ': un solo metodo', hoja.opciones.length <= 1, JSON.stringify(hoja.opciones));
    await page.screenshot({ path: '/tmp/pago-' + c.pais.toLowerCase() + '.png' });
    await ctx.close();
  }
  console.log('\n' + (fallos ? fallos + ' FALLOS' : 'TODO OK'));
  await browser.close();
  process.exit(fallos ? 1 : 0);
})();
