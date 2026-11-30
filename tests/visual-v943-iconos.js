#!/usr/bin/env node
/* Verificacion visual v9.43 en Chromium real:
   - cada TIPO de tramite tiene su propio icono (no el chulo generico)
   - los iconos de las tarjetas de servicio son distintos entre si
   - no hay errores de JavaScript
   Uso: node tests/visual-v943-iconos.js [http://127.0.0.1:4571] */
const { chromium } = require('playwright');
const B = process.argv[2] || 'http://127.0.0.1:4571';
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
  console.log('\n== visual v9.43 iconos ==\n');
  const ced = 'V' + String(Date.now()).slice(-8);
  const reg = await req('/api/register', {
    method: 'POST',
    body: { name: 'Ana Perez', cedula: ced, phone: '+584125550134', password: 'Clave12345', email: 'ico' + Date.now() + '@test.com', birthDate: '1990-05-12' },
  });
  const UT = reg.data.token;
  check('cuenta de prueba creada', !!UT, JSON.stringify(reg.data).slice(0, 150));

  const b = await chromium.launch({ executablePath: EXE });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errores = [];
  p.on('pageerror', (e) => errores.push(String(e && e.message)));

  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await p.evaluate((t) => localStorage.setItem('tve_token', t), UT);
  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);

  /* --- 1) Tarjetas de servicio de la portada de tramites --- */
  const tarjetas = await p.evaluate(() => {
    const sec = document.getElementById('gestionView');
    if (!sec) return null;
    return Array.from(sec.querySelectorAll('.service')).map((s) => ({
      title: (s.querySelector('.service-title') || {}).textContent || '',
      svg: (s.querySelector('.service-ic svg') || {}).outerHTML || '',
    }));
  });
  check('la seccion de tramites tiene 3 tarjetas', !!tarjetas && tarjetas.length === 3, tarjetas ? tarjetas.length + '' : 'sin seccion');
  if (tarjetas && tarjetas.length === 3) {
    const svgs = tarjetas.map((t) => t.svg);
    check('las 3 tarjetas tienen icono', svgs.every((s) => s.startsWith('<svg')), JSON.stringify(svgs.map((s) => s.length)));
    check('los 3 iconos de tarjeta son distintos', new Set(svgs).size === 3, 'distintos: ' + new Set(svgs).size);
    check('la tarjeta de licencia NO es una tarjeta con persona (es volante)',
      /circle/.test(tarjetas[1].svg) && !/rect/.test(tarjetas[1].svg), tarjetas[1].svg.slice(0, 90));
  }

  /* --- 2) Iconos por TIPO dentro del flujo --- */
  const casos = [
    ['cedula', ['renovacion', 'extravio', 'deterioro', 'hurto']],
    ['licencia', ['primera', 'renovacion']],
    ['antecedentes', ['sin_apostillar', 'apostillado']],
  ];
  const todos = [];
  for (const [svc, tipos] of casos) {
    const iconos = await p.evaluate(({ svc, tipos }) => {
      const out = {};
      for (const t of tipos) out[t] = App.__iconoSubtipo ? App.__iconoSubtipo(svc, t) : null;
      return out;
    }, { svc, tipos });
    for (const t of tipos) {
      const svg = iconos[t];
      check('icono propio para ' + svc + '/' + t, !!svg && svg.startsWith('<svg'), String(svg).slice(0, 60));
      if (svg) todos.push({ k: svc + '/' + t, svg });
    }
  }
  check('los 8 iconos de tipo son distintos entre si', new Set(todos.map((x) => x.svg)).size === todos.length,
    'distintos: ' + new Set(todos.map((x) => x.svg)).size + ' de ' + todos.length);
  check('ningun icono de tipo es el chulo generico',
    todos.every((x) => x.svg !== '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg>'),
    'hay chulos genericos');

  /* --- 3) El flujo real pinta el icono del tipo elegido --- */
  await p.evaluate(() => App.pickService('cedula'));
  await p.waitForTimeout(700);
  await p.evaluate(() => App.pickConfirm(true));   // confirmar
  await p.waitForTimeout(700);
  await p.evaluate(() => App.pickModo('inmediato')); // tramite de inmediato
  await p.waitForTimeout(500);
  await p.evaluate(() => App.continuarAgenda());   // pasar a elegir tipo
  await p.waitForTimeout(900);
  const enFlujo = await p.evaluate(() => {
    /* El flujo puede pintarse dentro del chat (#chatFlow) o en su pantalla
       (#flowContent): se toma el que tenga opciones. */
    const cont = document.querySelector('#chatFlow .options') || document.querySelector('#flowContent .options');
    if (!cont) return [];
    const opts = Array.from(cont.querySelectorAll('.option'));
    return opts.map((o) => ({
      label: (o.querySelector('.option-title') || {}).textContent || '',
      svg: (o.querySelector('.option-ic svg') || {}).outerHTML || '',
    }));
  });
  check('el flujo de cedula muestra 4 opciones', enFlujo.length === 4, enFlujo.length + '');
  check('cada opcion del flujo tiene su icono', enFlujo.every((o) => o.svg.startsWith('<svg')), JSON.stringify(enFlujo.map((o) => o.svg.length)));
  check('las 4 opciones del flujo tienen iconos distintos', new Set(enFlujo.map((o) => o.svg)).size === 4,
    'distintos: ' + new Set(enFlujo.map((o) => o.svg)).size);

  check('sin errores de JavaScript', errores.length === 0, JSON.stringify(errores).slice(0, 300));

  await p.screenshot({ path: '/workspace/gh_repo/verify/flujo-cedula-v943.png', fullPage: false });

  console.log('\n' + ok + ' OK, ' + fail + ' FALLA');
  if (fail) { console.log('FALLOS:'); fallos.forEach((f) => console.log(' - ' + f)); }
  await b.close();
  process.exit(fail ? 1 : 0);
})();
