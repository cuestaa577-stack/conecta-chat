#!/usr/bin/env node
/* Verificacion visual v9.39 en Chromium real:
   - la barra del tramite muestra los SEIS pasos en orden
   - el ultimo paso se llama distinto para la persona y para el gestor
   - el aviso de descarga llega por WebSocket y se ve en pantalla
   Uso: DATA_DIR=/tmp/d939 node tests/visual-v939.js [http://127.0.0.1:8099] */
const fs = require('fs');
const path = require('path');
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

function crearDocumento() {
  const dir = process.env.DATA_DIR;
  if (!dir) return false;
  const up = path.join(dir, 'uploads');
  fs.mkdirSync(up, { recursive: true });
  fs.writeFileSync(path.join(up, 'f_vis.pdf'), Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'));
  fs.writeFileSync(path.join(up, 'f_vispago.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  return true;
}

(async () => {
  console.log('\n== visual v9.39 ==\n');
  check('documento de prueba en disco', crearDocumento());

  const adm = await req('/api/admin/login', { method: 'POST', body: { email: 'admin@test.com', password: 'Admin12345' } });
  const AT = adm.data.token;
  const ced = 'V' + String(Date.now()).slice(-8);
  const reg = await req('/api/register', {
    method: 'POST',
    body: { name: 'Ana Perez', cedula: ced, phone: '+584125550134', password: 'Clave12345', email: 'vis' + Date.now() + '@test.com', birthDate: '1990-05-12' },
  });
  const UT = reg.data.token;
  const uid = (reg.data.user && reg.data.user.id) || '';

  const nuevo = await req('/api/admin/tramites', {
    method: 'POST', token: AT,
    body: { userId: uid, service: 'cedula', serviceLabel: 'Cedula de identidad', subtype: 'renovacion', subtypeLabel: 'Renovacion', grade: '' },
  });
  const id = nuevo.data.tramite.id;

  /* Se deja el tramite en "Pago confirmado" para que la persona vea el paso 5
     marcado y el 6 pendiente. */
  await req('/api/admin/tramites/' + id + '/estado', { method: 'POST', token: AT, body: { status: 'en_proceso' } });
  await req('/api/admin/tramites/' + id + '/documento', {
    method: 'POST', token: AT,
    body: { url: '/uploads/f_vis.pdf', name: 'cedula.pdf', mime: 'application/pdf', size: 1200 },
  });
  await req('/api/tramites/' + id + '/comprobante', {
    method: 'POST', token: UT,
    body: { url: '/uploads/f_vispago.jpg', name: 'pago.jpg', mime: 'image/jpeg', size: 900, method: 'Pago Movil', note: '' },
  });
  await req('/api/admin/tramites/' + id + '/aprobar', { method: 'POST', token: AT, body: {} });

  const b = await chromium.launch({ executablePath: EXE });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errores = [];
  p.on('pageerror', (e) => errores.push(String(e && e.message)));

  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await p.evaluate((t) => localStorage.setItem('tve_token', t), UT);
  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);

  await p.evaluate(async (tid) => { await App.openTramite(tid, true); }, id);
  await p.waitForTimeout(1500);

  const pasos = await p.evaluate(() => {
    const cont = document.querySelector('#tramiteDetail .steps') || document.querySelector('.steps');
    if (!cont) return null;
    return Array.from(cont.querySelectorAll('.step')).map((s) => ({
      txt: (s.querySelector('.stxt') || {}).textContent || '',
      done: s.classList.contains('done'),
      now: s.classList.contains('now'),
    }));
  });
  check('la barra del tramite existe', !!pasos, 'sin .steps');
  if (pasos) {
    const textos = pasos.map((x) => x.txt.trim());
    check('la barra tiene SEIS pasos', pasos.length === 6, pasos.length + ' pasos');
    check('los pasos van en el orden pedido',
      textos.join('|') === 'Solicitud|Preparación del documento|Documento listo|Pago en revisión|Pago confirmado|Documento disponible para descargarlo',
      textos.join('|'));
    check('el paso 5 (Pago confirmado) esta marcado', pasos[4] && (pasos[4].done || pasos[4].now), JSON.stringify(pasos[4]));
    check('el paso 6 queda pendiente', pasos[5] && !pasos[5].done && !pasos[5].now, JSON.stringify(pasos[5]));
  }

  /* El gestor ve el ultimo paso con su propio nombre. */
  const p2 = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p2.goto(B + '/', { waitUntil: 'networkidle' });
  await p2.evaluate((t) => localStorage.setItem('tve_token', t), AT);
  await p2.goto(B + '/', { waitUntil: 'networkidle' });
  await p2.waitForTimeout(2500);
  await p2.evaluate(async (tid) => { await App.openTramite(tid, true); }, id);
  await p2.waitForTimeout(1500);
  const pasosAdmin = await p2.evaluate(() => {
    const cont = document.querySelector('#tramiteDetail .steps') || document.querySelector('.steps');
    if (!cont) return null;
    return Array.from(cont.querySelectorAll('.step .stxt')).map((s) => s.textContent.trim());
  });
  check('el gestor ve "Documento entregado" como ultimo paso',
    !!pasosAdmin && pasosAdmin[5] === 'Documento entregado', pasosAdmin ? pasosAdmin[5] : 'sin barra');

  /* Aviso de descarga: la persona descarga y el gestor lo ve en pantalla. */
  await p2.evaluate(() => { window.__toasts = []; });
  await p2.evaluate(() => {
    const orig = window.App && App.toast;
    const cont = document.getElementById('toasts') || document.body;
    const obs = new MutationObserver(() => {
      const t = document.querySelector('.toast');
      if (t) window.__toasts.push(t.textContent.trim());
    });
    obs.observe(cont, { childList: true, subtree: true });
  });
  const dl = await fetch(B + '/api/tramites/' + id + '/download?token=' + encodeURIComponent(UT));
  check('la descarga responde 200', dl.status === 200, 'status ' + dl.status);
  await dl.arrayBuffer();
  await p2.waitForTimeout(2500);
  const toasts = await p2.evaluate(() => window.__toasts || []);
  check('al gestor le llega el aviso de descarga',
    toasts.some((t) => /descargad/i.test(t)), JSON.stringify(toasts).slice(0, 200));

  check('sin errores de JavaScript en la app', errores.length === 0, errores.join(' | ').slice(0, 200));

  await p.screenshot({ path: '/workspace/check_v939_pasos.png', fullPage: false });
  await b.close();

  console.log('\n' + (fail ? 'FALLOS: ' + fail + ' -> ' + fallos.join(' ; ') : 'TODO OK') + '  (' + ok + ' comprobaciones)\n');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERROR', e); process.exit(1); });
