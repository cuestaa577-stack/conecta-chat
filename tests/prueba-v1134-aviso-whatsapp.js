#!/usr/bin/env node
/* Prueba en Chromium real de la v11.34:
     1) el aviso amarillo "Lee esto antes de continuar" sale en la pantalla de
        confirmacion del tramite, con sus cuatro pasos y la nota al pie
     2) el boton de WhatsApp aparece en la cabecera de Conversaciones y en la de
        cada conversacion, y lleva a wa.me con el numero correcto
   Uso: node tests/prueba-v1134-aviso-whatsapp.js [baseUrl] */
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8099';
let ok = 0, fail = 0;
const fallos = [];
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('  OK    ' + nombre); }
  else { fail++; fallos.push(nombre + (extra ? ' -> ' + extra : '')); console.log('  FALLA ' + nombre + (extra ? ' -> ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e.message)));

  const cedula = 'V-87654321';
  const reg = await fetch(BASE + '/api/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombres: 'ANA', apellidos: 'PRUEBA', cedula, birthDate: '1990-05-04',
      phone: '04125550134', country: 'Venezuela', password: 'Prueba12345',
    }),
  });
  const regData = await reg.json().catch(() => ({}));
  check('la cuenta de prueba se crea', reg.status === 200 || reg.status === 201, reg.status + ' ' + JSON.stringify(regData).slice(0, 140));

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  /* Se entra por el formulario real de la app (la portada tapa el acceso, asi
     que se rellenan los campos y se llama a submitLogin directamente). */
  const login = await page.evaluate(async (c) => {
    const out = {};
    try { App.authTab('login'); } catch (e) { out.e1 = e.message; }
    const ci = document.querySelector('#loginCedula'), pw = document.querySelector('#loginPassword');
    out.found = !!(ci && pw);
    if (ci && pw) { ci.value = c; pw.value = 'Prueba12345'; }
    try { await App.submitLogin(); } catch (e) { out.e2 = e.message; }
    await new Promise((r) => setTimeout(r, 3000));
    out.app = document.querySelector('#appScreen').className;
    return out;
  }, cedula);
  check('el login por el formulario entra a la app', /(^|\s)app(\s|$)/.test(login.app || '') && !/hidden/.test(login.app || ''), JSON.stringify(login));
  await page.waitForTimeout(1500);
  const dentro = await page.evaluate(() => !!(document.querySelector('#appScreen') && !document.querySelector('#appScreen').classList.contains('hidden')));
  check('la persona entra a la app', dentro);

  console.log('== 1) Aviso amarillo en la pantalla de confirmacion ==');
  await page.evaluate(() => App.pickService('cedula'));
  await page.waitForTimeout(2000);
  await page.evaluate(() => App.pickConfirm(true));
  await page.waitForTimeout(700);
  await page.evaluate(() => App.continuarAgenda());
  await page.waitForTimeout(700);
  await page.evaluate(() => App.pickOption('renovacion'));
  await page.waitForTimeout(700);
  await page.evaluate(() => App.continuarPrecio());
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const n = document.querySelector('#datNombres'); if (n) n.value = 'ANA';
    const a = document.querySelector('#datApellidos'); if (a) a.value = 'PRUEBA';
    const c = document.querySelector('#datCedula'); if (c) c.value = 'V-87654321';
    const b = document.querySelector('#datBirth'); if (b) b.value = '1990-05-04';
    App.guardarDatosFlow();
  });
  await page.waitForTimeout(1000);

  const caja = await page.evaluate(() => {
    const el = document.querySelector('.aviso-antes');
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      titulo: (el.querySelector('.aviso-antes-tit') || {}).textContent || '',
      pasos: Array.from(el.querySelectorAll('.aviso-antes-lista li')).map((li) => li.textContent.trim()),
      pie: (el.querySelector('.aviso-antes-pie') || {}).textContent || '',
      fondo: cs.backgroundImage || cs.backgroundColor,
      bordeIzq: cs.borderLeftColor,
      tieneIcono: !!el.querySelector('.aviso-antes-ic svg'),
      boton: (document.querySelector('.btn.primary[onclick*="startChat"]') || {}).textContent || '',
    };
  });
  check('existe el aviso amarillo', !!caja);
  if (caja) {
    check('el titulo dice "Lee esto antes de continuar"', /Lee esto antes de continuar/.test(caja.titulo), caja.titulo);
    check('tiene los cuatro pasos', caja.pasos.length === 4, String(caja.pasos.length));
    check('el paso 1 habla de 30 minutos a 1 hora', /30 minutos a 1 hora/.test(caja.pasos[0] || ''), caja.pasos[0]);
    check('el paso 2 habla de la vista previa', /vista previa/i.test(caja.pasos[1] || ''), caja.pasos[1]);
    check('el paso 3 habla de Subir mi comprobante', /Subir mi comprobante/i.test(caja.pasos[2] || ''), caja.pasos[2]);
    check('el paso 4 habla de la descarga', /descarga/i.test(caja.pasos[3] || ''), caja.pasos[3]);
    check('la nota al pie menciona Aceptar y continuar', /Aceptar y continuar/.test(caja.pie), caja.pie);
    check('tiene icono de informacion', caja.tieneIcono);
    check('el fondo es crema/ambar', /gradient/.test(caja.fondo) || /255, 250, 240/.test(caja.fondo), caja.fondo);
    check('el borde izquierdo es ambar', /224, 169, 43/.test(caja.bordeIzq), caja.bordeIzq);
    check('el boton dice "Aceptar y continuar"', /Aceptar y continuar/.test(caja.boton), caja.boton);
  }

  console.log('== 2) Boton de WhatsApp en Conversaciones ==');
  await page.evaluate(() => App.openChats());
  await page.waitForTimeout(2000);
  const waLista = await page.evaluate(() => {
    const b = document.querySelector('#chatsWaBtn');
    if (!b) return null;
    return { visible: !b.classList.contains('hidden'), tieneSvg: !!b.querySelector('svg'), fondo: getComputedStyle(b).backgroundColor };
  });
  check('existe el boton de WhatsApp en Conversaciones', !!waLista);
  if (waLista) {
    check('se ve (el gestor tiene numero)', waLista.visible, JSON.stringify(waLista));
    check('lleva el icono de WhatsApp', waLista.tieneSvg);
    check('es verde de WhatsApp', /31, 170, 84/.test(waLista.fondo), waLista.fondo);
  }

  const chats = await page.evaluate(async () => {
    try {
      const t = localStorage.getItem('tve_token');
      const r = await fetch('/api/chats', { headers: { Authorization: 'Bearer ' + t } });
      const d = await r.json();
      return (d.chats || []).map((c) => c.id);
    } catch (e) { return []; }
  });
  if (chats.length > 0) {
    await page.evaluate((id) => App.openChat(id), chats[0]);
    await page.waitForTimeout(2200);
    const waChat = await page.evaluate(() => {
      const b = document.querySelector('#chatWaBtn');
      if (!b) return null;
      return { visible: !b.classList.contains('hidden'), titulo: b.getAttribute('title') || '' };
    });
    check('existe el boton de WhatsApp en la conversacion', !!waChat);
    if (waChat) check('el boton de la conversacion se ve', waChat.visible, JSON.stringify(waChat));
  } else {
    console.log('  (sin conversaciones: se omite el boton de la cabecera del chat)');
  }

  console.log('== 3) El enlace de WhatsApp se arma bien ==');
  const enlace = await page.evaluate(() => {
    const abiertos = [];
    const orig = window.open;
    window.open = (u) => { abiertos.push(u); return null; };
    try {
      App.abrirWhatsAppDe({ name: 'ANA PRUEBA', phone: '+58 412-555-0134' });
      App.abrirWhatsAppSoporte();
    } catch (e) { window.open = orig; return { error: String(e.message) }; }
    window.open = orig;
    return { abiertos };
  });
  check('abre wa.me con el numero limpio', enlace.abiertos && /^https:\/\/wa\.me\/584125550134\?text=/.test(enlace.abiertos[0] || ''), JSON.stringify(enlace));
  check('el boton de soporte abre el WhatsApp del gestor', enlace.abiertos && /^https:\/\/wa\.me\/584125550134/.test(enlace.abiertos[1] || ''), JSON.stringify(enlace));

  check('sin errores de JavaScript', errores.length === 0, errores.join(' | '));

  await browser.close();
  console.log('\n' + ok + ' OK, ' + fail + ' FALLA');
  if (fail) { console.log('Fallos:\n - ' + fallos.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error('ERROR: ' + e.message); process.exit(1); });
