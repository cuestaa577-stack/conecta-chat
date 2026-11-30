/* Verificacion v9.40 en Chromium real.
   Comprueba: registro sin aviso de error, bienvenida con opciones y WhatsApp,
   horario con 6:00 p.m. y sin 5:30 p.m., y el conteo de visitas (solo anuncio
   de Facebook, nunca el administrador). */
'use strict';
const { chromium } = require('playwright');
const { spawn } = require('child_process');

const PORT = 8123;
const BASE = 'http://127.0.0.1:' + PORT;
const EXE = '/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

let ok = 0, mal = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('OK    ' + nombre); }
  else { mal++; console.log('FALLO ' + nombre + (extra ? '  -> ' + extra : '')); }
}

async function main() {
  const srv = spawn('node', ['server/server.js'], {
    cwd: '/workspace/conecta-chat',
    env: Object.assign({}, process.env, {
      PORT: String(PORT), DATA_DIR: '/tmp/v940-data',
      ADMIN_PHONE: '584141234567', ADMIN_PASSWORD: 'claveAdmin123',
      COUNTRY_IP_CHECK: 'off',
    }),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stdout.on('data', (d) => { log += d.toString(); });
  srv.stderr.on('data', (d) => { log += d.toString(); });
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(BASE + '/api/health'); if (r.ok) break; } catch (e) {}
    await esperar(500);
  }

  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (Linux; Android 10; NLA-LX3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));

  // --- 1. Entrada por el anuncio de Facebook (fbclid) ---
  // Se mide CUANDO se oculta la pantalla de inicio, desde que empieza la carga.
  await page.addInitScript(() => {
    window.__splashOcultoEn = 0;
    const t0 = Date.now();
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.getElementById('splashInicio');
      if (!s) return;
      new MutationObserver(() => {
        if (!window.__splashOcultoEn && s.classList.contains('oculto')) {
          window.__splashOcultoEn = Date.now() - t0;
        }
      }).observe(s, { attributes: true });
    });
  });
  await page.goto(BASE + '/?fbclid=abc123', { waitUntil: 'domcontentloaded' });
  await esperar(600);
  const splashVisible = await page.evaluate(() => {
    const s = document.getElementById('splashInicio');
    return !!s && !s.classList.contains('oculto') && s.style.display !== 'none';
  });
  check('La pantalla de inicio con el icono se ve al abrir', splashVisible);
  await page.screenshot({ path: '/workspace/v940-splash.png' });
  await esperar(3000);
  const ocultoEn = await page.evaluate(() => window.__splashOcultoEn || 0);
  check('La pantalla de inicio se queda el tiempo suficiente para ver el icono (>=2 s)',
    ocultoEn >= 2000, 'se oculto a los ' + ocultoEn + ' ms');

  // --- 2. Registro ---
  await page.locator('text=Crear cuenta').first().click().catch(() => {});
  await esperar(800);
  await page.locator('#regNombres').fill('Ana').catch(() => {});
  await page.locator('#regApellidos').fill('Perez').catch(() => {});
  await page.locator('#regCedula').fill('V-12345678').catch(() => {});
  await page.locator('#regBirth').fill('1990-05-10').catch(() => {});
  await page.locator('#regPhone').fill('+584141112233').catch(() => {});
  await page.locator('#regPassword').fill('clave12345').catch(() => {});
  await esperar(600);
  await page.locator('#registerPanel .btn.primary').first().click().catch(() => {});
  await esperar(4000);

  const toast = await page.evaluate(() => {
    const t = document.getElementById('toast');
    return t ? { txt: t.textContent || '', hidden: t.classList.contains('hidden') } : null;
  });
  check('El registro NO muestra "Algo fallo en la app"',
    !toast || toast.hidden || !/Algo fallo/i.test(toast.txt), toast && toast.txt);

  // --- 3. Bienvenida con opciones y WhatsApp ---
  const bienv = await page.evaluate(() => {
    const c = document.querySelector('.bienvenida-capa');
    if (!c) return null;
    return {
      titulo: (c.querySelector('h2') || {}).textContent || '',
      opciones: Array.from(c.querySelectorAll('.bv-op b')).map((b) => b.textContent.trim()),
      wa: !!c.querySelector('.btn.wa'),
      waHref: (c.querySelector('.btn.wa') || {}).getAttribute ? 'onclick' : '',
    };
  });
  check('Sale la bienvenida al registrarse', !!bienv, JSON.stringify(bienv));
  check('La bienvenida ofrece los 3 tramites',
    !!bienv && bienv.opciones.length === 3, bienv && bienv.opciones.join(','));
  check('La bienvenida trae el boton de WhatsApp', !!bienv && bienv.wa);

  // El boton abre wa.me con el numero del gestor
  const waUrl = await page.evaluate(() => {
    const b = document.querySelector('.bienvenida-capa .btn.wa');
    if (!b) return '';
    let abierto = '';
    const orig = window.open;
    window.open = (u) => { abierto = u; return null; };
    b.click();
    window.open = orig;
    return abierto;
  });
  check('El boton de WhatsApp abre wa.me con el numero del gestor',
    /^https:\/\/wa\.me\/584141234567/.test(waUrl), waUrl);

  await page.screenshot({ path: '/workspace/v940-bienvenida.png' });

  // --- 4. Horario: 6:00 p.m. si, 5:30 p.m. no ---
  const horas = await page.evaluate(() => {
    const out = [];
    // HORAS_CITA no esta expuesto: se lee del DOM de la agenda si esta, o del texto
    return document.body.innerText;
  });
  const html = await page.content();
  check('El horario dice 6:00 PM y ya no 5:30 PM',
    /6:00 PM/.test(html) && !/5:30 PM/.test(html));

  // --- 5. Visitas: solo el anuncio, nunca el admin ---
  const r1 = await fetch(BASE + '/api/visit', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fb: true, path: '/' }),
  }).then((r) => r.json());
  check('Una visita del anuncio se cuenta', r1.contada !== false, JSON.stringify(r1));

  const r2 = await fetch(BASE + '/api/visit', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  }).then((r) => r.json());
  check('Una visita SIN anuncio NO se cuenta', r2.contada === false && r2.motivo === 'sin_anuncio', JSON.stringify(r2));

  // Login del admin y su visita no cuenta
  const login = await fetch(BASE + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'enelextranjerovenezolanos@gmail.com', password: 'claveAdmin123' }),
  }).then((r) => r.json());
  const r3 = await fetch(BASE + '/api/visit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token },
    body: JSON.stringify({ fb: true, path: '/' }),
  }).then((r) => r.json());
  check('La visita del administrador NO se cuenta', r3.contada === false && r3.motivo === 'admin', JSON.stringify(r3));

  // El panel muestra los dos contadores
  const ov = await fetch(BASE + '/api/admin/overview', {
    headers: { Authorization: 'Bearer ' + login.token },
  }).then((r) => r.json());
  check('El panel separa "abrieron el enlace" y "se registraron"',
    typeof ov.totals.visits === 'number' && typeof ov.totals.visitsRegistro === 'number',
    JSON.stringify(ov.totals));
  check('La persona registrada por el anuncio cuenta como "registro"',
    ov.totals.visitsRegistro >= 1, 'visitsRegistro=' + ov.totals.visitsRegistro + ' raw=' + JSON.stringify(ov.visits));

  check('Sin errores de JavaScript en la pagina', errores.length === 0, errores.join(' | '));

  await browser.close();
  srv.kill('SIGKILL');
  console.log('\n' + ok + ' OK, ' + mal + ' FALLO');
  if (mal) { console.log('--- log servidor ---\n' + log.split('\n').slice(-20).join('\n')); process.exit(1); }
}

main().catch((e) => { console.error('FALLO GRAVE', e); process.exit(1); });
