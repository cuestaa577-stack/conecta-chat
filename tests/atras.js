const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8099';

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const errores = [];
  p.on('pageerror', e => errores.push(String(e)));
  await p.goto(BASE, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);

  const vis = async sel => p.evaluate(s => {
    const e = document.querySelector(s);
    if (!e) return 'NO-EXISTE';
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }, sel);

  const invitado = {
    chats: await vis('#chatsBtn'),
    trustRow: await vis('#trustRow'),
    softTrust: await vis('#softTrust'),
    nav: await vis('#softNav'),
    avatar: await vis('#myAvatarBtn')
  };

  // Atras varias veces desde la portada: no debe salir de la app
  for (let i = 0; i < 4; i++) { await p.goBack({ waitUntil: 'commit' }).catch(() => {}); await p.waitForTimeout(350); }
  const trasAtras = await p.evaluate(() => ({
    url: location.pathname,
    appVisible: !document.getElementById('appScreen').classList.contains('hidden'),
    homeActiva: !!document.querySelector('#homeView.view.active'),
    authVisible: !document.getElementById('authScreen').classList.contains('hidden')
  }));

  // Atras desde la pantalla de registro -> vuelve a la portada
  await p.evaluate(() => App.irARegistro());
  await p.waitForTimeout(500);
  const enRegistro = await p.evaluate(() => !document.getElementById('authScreen').classList.contains('hidden'));
  await p.goBack({ waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(600);
  const trasAtrasRegistro = await p.evaluate(() => ({
    appVisible: !document.getElementById('appScreen').classList.contains('hidden'),
    authVisible: !document.getElementById('authScreen').classList.contains('hidden'),
    chats: (() => { const e = document.getElementById('chatsBtn'); const r = e.getBoundingClientRect(); return r.width > 0; })()
  }));

  // Registrado: icono de mensaje y sellos visibles
  await p.evaluate(() => App.irALogin());
  await p.waitForTimeout(400);
  await p.fill('#loginCedula', 'V-11111111');
  await p.fill('#loginPassword', 'prueba1234');
  await p.click('#loginBtn');
  await p.waitForTimeout(1500);
  const registrado = {
    chats: await vis('#chatsBtn'),
    trustRow: await vis('#trustRow'),
    softTrust: await vis('#softTrust'),
    nav: await vis('#softNav'),
    avatar: await vis('#myAvatarBtn')
  };

  // Atras estando registrado en la portada: tampoco debe salir
  for (let i = 0; i < 3; i++) { await p.goBack({ waitUntil: 'commit' }).catch(() => {}); await p.waitForTimeout(300); }
  const trasAtrasReg = await p.evaluate(() => ({
    appVisible: !document.getElementById('appScreen').classList.contains('hidden'),
    homeActiva: !!document.querySelector('#homeView.view.active')
  }));

  console.log(JSON.stringify({ invitado, trasAtras, enRegistro, trasAtrasRegistro, registrado, trasAtrasReg, errores }, null, 2));
  await b.close();
})();
