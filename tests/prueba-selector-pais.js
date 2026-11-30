#!/usr/bin/env node
/* Prueba en Chromium real del selector de Pais del formulario de registro.
   Uso: node tests/prueba-selector-pais.js [baseUrl] */
const fs = require('fs');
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
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e.message)));

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  /* Ir a la pestana "Crear cuenta" */
  await page.evaluate(() => { try { App.authTab('register'); } catch (e) { App.showAuthPanel('register'); } });
  await page.waitForTimeout(1200);

  console.log('== 1) El campo Pais es un selector con las seis opciones ==');
  const campo = await page.evaluate(() => {
    const el = document.querySelector('#authCountry');
    return el ? { tag: el.tagName.toLowerCase(), tipo: el.type || '', opciones: Array.from(el.options).map((o) => ({ v: o.value, t: o.textContent.trim() })) } : null;
  });
  check('existe #authCountry', !!campo, JSON.stringify(campo));
  check('es un <select>', campo && campo.tag === 'select', campo && campo.tag);
  const soloLectura = await page.evaluate(() => {
    const el = document.querySelector('#authCountry');
    return el ? !!el.readOnly : null;
  });
  check('ya no es un campo de solo lectura', soloLectura === false, String(soloLectura));
  const valores = campo ? campo.opciones.map((o) => o.v).filter(Boolean) : [];
  const textos = campo ? campo.opciones.map((o) => o.t) : [];
  check('tiene Colombia', valores.includes('Colombia'), JSON.stringify(valores));
  check('tiene Ecuador', valores.includes('Ecuador'));
  check('tiene Chile', valores.includes('Chile'));
  check('tiene Peru', valores.includes('Peru'));
  check('tiene Venezuela', valores.includes('Venezuela'));
  check('tiene Otro pais', valores.includes('Otro'));
  check('la opcion Otro dice "Otro país"', textos.includes('Otro país'), JSON.stringify(textos));
  check('Perú se muestra con tilde', textos.includes('Perú'), JSON.stringify(textos));
  console.log('        opciones: ' + JSON.stringify(textos));

  console.log('== 2) Elegir "Otro país" muestra el campo de texto ==');
  await page.selectOption('#authCountry', 'Otro');
  await page.waitForTimeout(400);
  let caja = await page.evaluate(() => {
    const w = document.querySelector('#authCountryOtherWrap');
    const i = document.querySelector('#authCountryOther');
    return { visible: w ? !w.classList.contains('hidden') : false, esInput: i ? i.tagName.toLowerCase() : null };
  });
  check('aparece el campo para escribir el pais', caja.visible, JSON.stringify(caja));
  check('es un campo de texto', caja.esInput === 'input', caja.esInput);

  await page.selectOption('#authCountry', 'Colombia');
  await page.waitForTimeout(300);
  caja = await page.evaluate(() => {
    const w = document.querySelector('#authCountryOtherWrap');
    return { visible: w ? !w.classList.contains('hidden') : false };
  });
  check('al elegir Colombia se oculta el campo de texto', !caja.visible, JSON.stringify(caja));

  console.log('== 3) Numero que no corresponde al pais elegido: avisa ==');
  await page.fill('#regPhone', '+56 9 1234 5678');   /* numero de Chile */
  await page.waitForTimeout(300);
  let hint = await page.evaluate(() => {
    const h = document.querySelector('#regPhoneHint');
    return { texto: h ? h.textContent : '', esError: h ? h.classList.contains('bad') : false };
  });
  check('avisa de que el numero es de Chile', /Chile/.test(hint.texto) && /Colombia/.test(hint.texto), hint.texto);
  check('lo marca como error', hint.esError, JSON.stringify(hint));

  console.log('== 4) Numero correcto: muestra el formato del pais ==');
  await page.fill('#regPhone', '+57 300 123 4567');
  await page.waitForTimeout(300);
  hint = await page.evaluate(() => {
    const h = document.querySelector('#regPhoneHint');
    return { texto: h ? h.textContent : '', esError: h ? h.classList.contains('bad') : false };
  });
  check('reconoce el numero de Colombia', /Colombia/.test(hint.texto), hint.texto);
  check('ya no lo marca como error', !hint.esError, JSON.stringify(hint));

  console.log('== 5) Cambiar de pais reevalua el numero ==');
  await page.selectOption('#authCountry', 'Chile');
  await page.waitForTimeout(400);
  hint = await page.evaluate(() => (document.querySelector('#regPhoneHint') || {}).textContent || '');
  check('al pasar a Chile el numero de Colombia ya no vale', /Colombia/.test(hint) && /Chile/.test(hint), hint);

  await page.fill('#regPhone', '+56 9 1234 5678');
  await page.waitForTimeout(300);
  hint = await page.evaluate(() => (document.querySelector('#regPhoneHint') || {}).textContent || '');
  check('con numero de Chile ya cuadra', /Chile/.test(hint) && /formato/.test(hint), hint);

  console.log('== 6) Crear cuenta de verdad desde la pantalla ==');
  await page.selectOption('#authCountry', 'Colombia');
  await page.fill('#regNombres', 'Andres');
  await page.fill('#regApellidos', 'Cardenas');
  await page.fill('#regCedula', 'V-' + String(Math.floor(10000000 + Math.random() * 89999999)));
  await page.fill('#regBirth', '1993-04-12');
  await page.fill('#regPassword', 'clave12345');
  await page.fill('#regPhone', '+57 310 555 7788');
  await page.waitForTimeout(400);
  const antes = await page.evaluate(() => location.hash + '|' + document.body.innerText.slice(0, 0));
  await page.click('#registerBtn');
  await page.waitForTimeout(3000);
  const despues = await page.evaluate(() => ({
    pais: (document.querySelector('#authCountry') || {}).value || '',
    toast: (document.querySelector('.toast') || {}).textContent || '',
    registrado: !!(window.App && typeof App !== 'undefined'),
    hayHome: !!document.querySelector('#homeView') && !document.querySelector('#homeView').classList.contains('hidden'),
  }));
  check('la cuenta se crea y entra al inicio', despues.hayHome, JSON.stringify(despues));

  console.log('== 7) El pais que se guarda es el del selector ==');
  const paisGuardado = await page.evaluate(async () => {
    try {
      const r = await fetch('/api/me', { headers: { authorization: 'Bearer ' + (localStorage.getItem('tve_token') || '') } });
      const d = await r.json();
      return d && d.user ? d.user.country : null;
    } catch (e) { return 'ERR ' + e.message; }
  });
  check('la cuenta queda en Colombia', paisGuardado === 'Colombia', String(paisGuardado));

  await page.screenshot({ path: '/workspace/verif/selector-pais.png', fullPage: false });
  console.log('captura: /workspace/verif/selector-pais.png');

  check('sin errores de JavaScript', errores.length === 0, errores.join(' | '));

  await browser.close();
  console.log('\n== RESULTADO == ' + ok + ' OK, ' + fail + ' FALLOS');
  if (fail) { console.log('FALLOS:'); fallos.forEach((f) => console.log(' - ' + f)); process.exit(1); }
})().catch((e) => { console.log('ERROR:', e.message); process.exit(1); });
