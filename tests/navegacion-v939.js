#!/usr/bin/env node
/* Verificacion v9.39: la app NO salta sola de pantalla.
   - showView sobre la pantalla ya activa no empuja historial de mas
   - un aviso en vivo (live:changed) no cambia la pantalla donde esta la persona
   - un error de JavaScript no deja la app en blanco ni la mueve
   Uso: DATA_DIR=/tmp/d939 node tests/navegacion-v939.js [http://127.0.0.1:8099] */
const { chromium } = require('playwright');
const B = process.argv[2] || 'http://127.0.0.1:8099';
const EXE = '/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell';
let ok = 0, fail = 0;
const fallos = [];
function check(n, c, d) {
  if (c) { ok++; console.log('  OK    ' + n); }
  else { fail++; fallos.push(n + (d ? ' -> ' + d : '')); console.log('  FALLA ' + n + (d ? ' -> ' + d : '')); }
}

async function req(p, opts = {}) {
  const r = await fetch(B + p, {
    method: opts.method || 'GET',
    headers: Object.assign({ 'Content-Type': 'application/json' }, opts.token ? { Authorization: 'Bearer ' + opts.token } : {}),
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let d = null; try { d = await r.json(); } catch (e) {}
  return { status: r.status, data: d || {} };
}

(async () => {
  console.log('\n== navegacion v9.39 ==\n');

  const ced = 'V' + String(Date.now()).slice(-8);
  const reg = await req('/api/register', {
    method: 'POST',
    body: { name: 'Luis Mora', cedula: ced, phone: '+584145550199', password: 'Clave12345', email: 'nav' + Date.now() + '@test.com', birthDate: '1991-03-03' },
  });
  const UT = reg.data.token;

  const b = await chromium.launch({ executablePath: EXE });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errores = [];
  p.on('pageerror', (e) => errores.push(String(e && e.message)));

  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await p.evaluate((t) => localStorage.setItem('tve_token', t), UT);
  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);

  /* 1) showView repetido sobre la misma pantalla no acumula historial. */
  const hist = await p.evaluate(() => {
    const antes = history.length;
    App.showView('tramites', false);
    App.showView('tramites', false);
    App.showView('tramites', false);
    return { antes, despues: history.length };
  });
  check('showView repetido no empuja historial de mas', hist.despues - hist.antes <= 1,
    hist.antes + ' -> ' + hist.despues);

  /* 2) Un aviso en vivo no cambia la pantalla donde esta la persona. */
  const vistaAntes = await p.evaluate(() => (document.querySelector('.view.active') || {}).id);
  await p.evaluate(() => {
    /* Se simula lo que llega por WebSocket cuando alguien cambia algo. */
    if (window.App && App.aplicarCambioEnVivo) App.aplicarCambioEnVivo(['/api/chats', '/api/tramites']);
  });
  await p.waitForTimeout(1200);
  const vistaDespues = await p.evaluate(() => (document.querySelector('.view.active') || {}).id);
  check('un aviso en vivo NO cambia de pantalla', vistaAntes === vistaDespues, vistaAntes + ' -> ' + vistaDespues);

  /* 3) Un error de JavaScript no deja la app en blanco ni la mueve. */
  await p.evaluate(() => { setTimeout(() => { throw new Error('fallo simulado de prueba'); }, 10); });
  await p.waitForTimeout(1200);
  const trasError = await p.evaluate(() => {
    const v = document.querySelector('.view.active');
    const app = document.getElementById('appScreen');
    return {
      vista: v ? v.id : '',
      appVisible: !!(app && !app.classList.contains('hidden')),
      hayContenido: !!(v && v.textContent.trim().length > 0),
    };
  });
  check('tras un error la app sigue en la misma pantalla', trasError.vista === vistaDespues, trasError.vista);
  check('tras un error la app no queda en blanco', trasError.appVisible && trasError.hayContenido, JSON.stringify(trasError));

  /* 4) El manejador global existe y avisa. Se espera a que pase el freno de
     4 s del aviso (el error del punto 3 lo consumio) para poder verlo. */
  await p.waitForTimeout(4500);
  const tieneManejador = await p.evaluate(() => {
    let avisado = false;
    const orig = console.error;
    console.error = () => { avisado = true; };
    window.dispatchEvent(new ErrorEvent('error', { message: 'prueba de manejador' }));
    console.error = orig;
    return avisado;
  });
  check('el manejador global de errores esta enganchado', tieneManejador);

  await b.close();
  console.log('\n' + (fail ? 'FALLOS: ' + fail + ' -> ' + fallos.join(' ; ') : 'TODO OK') + '  (' + ok + ' comprobaciones)\n');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERROR', e); process.exit(1); });
