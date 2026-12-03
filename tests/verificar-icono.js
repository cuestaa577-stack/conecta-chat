const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3111/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // El icono que se sirve
  const ico = await page.evaluate(async () => {
    const r = await fetch('app-icon-cedula-192.png?v=117');
    const b = await r.blob();
    return { status: r.status, tipo: r.headers.get('content-type'), bytes: b.size };
  });
  console.log('ICONO SERVIDO:', JSON.stringify(ico));

  // El manifest
  const man = await page.evaluate(async () => (await fetch('manifest.json')).json());
  console.log('MANIFEST icons:', man.icons.map(i => i.src + ' ' + i.sizes + ' ' + i.purpose).join(' | '));

  // El logo de la portada
  const logo = await page.evaluate(() => {
    const img = document.querySelector('.brand-logo');
    return img ? { src: img.getAttribute('src'), natural: img.naturalWidth + 'x' + img.naturalHeight, visible: img.getBoundingClientRect().width > 0 } : null;
  });
  console.log('LOGO PORTADA:', JSON.stringify(logo));

  await page.screenshot({ path: '/workspace/icono-en-app.png' });
  console.log('captura guardada');
  await browser.close();
})();
