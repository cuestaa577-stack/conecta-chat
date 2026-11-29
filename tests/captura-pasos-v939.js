const { chromium } = require('playwright');
const B = 'http://127.0.0.1:8099';
const EXE = '/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell';
async function req(p, o = {}) {
  const r = await fetch(B + p, { method: o.method || 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, o.token ? { Authorization: 'Bearer ' + o.token } : {}), body: o.body ? JSON.stringify(o.body) : undefined });
  let d = null; try { d = await r.json(); } catch (e) {}
  return d || {};
}
(async () => {
  const adm = await req('/api/admin/login', { method: 'POST', body: { email: 'admin@test.com', password: 'Admin12345' } });
  const ced = 'V' + String(Date.now()).slice(-8);
  const reg = await req('/api/register', { method: 'POST', body: { name: 'Cap', cedula: ced, phone: '+584125550188', password: 'Clave12345', email: 'c' + Date.now() + '@t.com', birthDate: '1990-01-01' } });
  const nuevo = await req('/api/admin/tramites', { method: 'POST', token: adm.token, body: { userId: reg.user.id, service: 'cedula', serviceLabel: 'Cedula', subtype: 'renovacion', subtypeLabel: 'Renovacion', grade: '' } });
  const id = nuevo.tramite.id;
  await req('/api/admin/tramites/' + id + '/estado', { method: 'POST', token: adm.token, body: { status: 'en_proceso' } });
  const b = await chromium.launch({ executablePath: EXE });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await p.evaluate((t) => localStorage.setItem('tve_token', t), reg.token);
  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
  await p.evaluate(async (tid) => { await App.openTramite(tid, true); }, id);
  await p.waitForTimeout(1200);
  const el = await p.$('.steps.seis');
  await el.screenshot({ path: '/workspace/pasos_solo.png' });
  await b.close();
  console.log('captura lista');
})();
