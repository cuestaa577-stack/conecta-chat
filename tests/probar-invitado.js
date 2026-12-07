const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 430, height: 900 } });
  const errores = [];
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errores.push('console: ' + m.text()); });

  await page.goto('http://localhost:8099/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const estado = await page.evaluate(() => ({
    authOculto: document.getElementById('authScreen').classList.contains('hidden'),
    appVisible: !document.getElementById('appScreen').classList.contains('hidden'),
    homeActiva: document.getElementById('homeView').classList.contains('active'),
    guestBtns: !document.getElementById('guestTopActions').hidden,
    bienvenida: !document.getElementById('guestBienvenida').hidden,
    avatarOculto: document.getElementById('myAvatarBtn').hidden,
    misOculto: document.getElementById('misSoftWrap').hidden,
    chatsVisible: !document.getElementById('chatsBtn').hidden,
    token: localStorage.getItem('tve_token') || ''
  }));
  console.log('ESTADO INICIAL', JSON.stringify(estado, null, 2));

  // Elegir un trámite como invitado -> debe llevar al registro
  await page.evaluate(() => App.pickService('cedula'));
  await page.waitForTimeout(800);
  const trasPick = await page.evaluate(() => ({
    authVisible: !document.getElementById('authScreen').classList.contains('hidden'),
    appOculto: document.getElementById('appScreen').classList.contains('hidden'),
    registroVisible: !document.getElementById('registerPanel').classList.contains('hidden'),
    motivo: (document.getElementById('registroMotivo') || {}).innerText || '',
    motivoVisible: !(document.getElementById('registroMotivo') || {}).hidden,
    pendiente: localStorage.getItem('tve_pendiente')
  }));
  console.log('TRAS PICK SERVICE', JSON.stringify(trasPick, null, 2));

  // Botón de mensajes arriba también debe pedir registro
  await page.evaluate(() => { App.modoInvitado(); });
  await page.waitForTimeout(400);
  await page.evaluate(() => App.openChats());
  await page.waitForTimeout(500);
  const trasChats = await page.evaluate(() => ({
    authVisible: !document.getElementById('authScreen').classList.contains('hidden'),
    pendiente: localStorage.getItem('tve_pendiente')
  }));
  console.log('TRAS OPENCHATS', JSON.stringify(trasChats, null, 2));

  // Calendario: exactamente 2 días abiertos por mes
  const cal = await page.evaluate(() => {
    const hoy = new Date();
    const r = {};
    for (let k = 0; k < 3; k++) {
      const d = new Date(hoy.getFullYear(), hoy.getMonth() + k, 1);
      const dias = App.__diasDeCita ? App.__diasDeCita(d.getFullYear(), d.getMonth()) : null;
      r[d.getFullYear() + '-' + (d.getMonth() + 1)] = dias;
    }
    return r;
  });
  console.log('DIAS DE CITA (si expuesto)', JSON.stringify(cal));

  // Contar días habilitados en el calendario del mes actual
  await page.evaluate(() => {
    App.modoInvitado();
    localStorage.setItem('tve_token', 'x');
    App.authTab('login');
  });
  const abiertos = await page.evaluate(() => {
    // render calendario directamente
    const wrap = document.createElement('div');
    wrap.id = 'calPrueba';
    document.body.appendChild(wrap);
    return null;
  });

  console.log('ERRORES', JSON.stringify(errores, null, 2));
  await page.screenshot({ path: 'tests/out-invitado.png', fullPage: false });
  await browser.close();
})();
