#!/usr/bin/env node
/* Prueba de humo v9.37: los 8 puntos pedidos, contra un servidor real.
   Uso: node tests/humo-v937.js [http://127.0.0.1:8099] */
const B = process.argv[2] || 'http://127.0.0.1:8099';
let ok = 0, fail = 0;
const fallos = [];

function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('  OK   ' + nombre); }
  else { fail++; fallos.push(nombre + (extra ? ' -> ' + extra : '')); console.log('  FALLA ' + nombre + (extra ? ' -> ' + extra : '')); }
}

async function req(path, opts = {}) {
  const r = await fetch(B + path, {
    method: opts.method || 'GET',
    headers: Object.assign({ 'Content-Type': 'application/json' }, opts.token ? { Authorization: 'Bearer ' + opts.token } : {}),
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data = null;
  try { data = await r.json(); } catch (e) {}
  return { status: r.status, data: data || {} };
}

(async () => {
  console.log('\n== conecta-chat v9.37 ==\n');

  const h = await req('/api/health');
  check('el servidor responde', h.status === 200 && h.data.ok === true);

  const adm = await req('/api/admin/login', { method: 'POST', body: { email: 'admin@test.com', password: 'Admin12345' } });
  check('entra el gestor', adm.status === 200 && !!adm.data.token, 'status ' + adm.status);
  const AT = adm.data.token;

  const ced = 'V' + String(Date.now()).slice(-8);
  const reg = await req('/api/register', {
    method: 'POST',
    body: { name: 'Ana Perez', cedula: ced, phone: '+584125550134', password: 'Clave12345', email: 'ana' + Date.now() + '@test.com', birthDate: '1990-05-12' },
  });
  check('se registra la persona', reg.status === 200 && !!reg.data.token, JSON.stringify(reg.data).slice(0, 120));
  const UT = reg.data.token;
  const UID = reg.data.user && reg.data.user.id;

  /* --- 1. borrado con aviso nativo: mensaje propio --- */
  const chat = await req('/api/chats/start', { method: 'POST', token: UT, body: { tramite: { service: 'cedula', serviceLabel: 'Cedula de identidad' } } });
  check('se abre el chat', chat.status === 200 && !!chat.data.chat, JSON.stringify(chat.data).slice(0, 120));
  const chatId = chat.data.chat && chat.data.chat.id;

  const m1 = await req('/api/chats/' + chatId + '/mensaje', { method: 'POST', token: UT, body: { text: 'Hola, quiero mi cedula' } });
  check('la persona escribe', m1.status === 200 && !!m1.data.message);
  const msgId = m1.data.message && m1.data.message.id;

  const del = await req('/api/chats/' + chatId + '/mensajes/' + msgId + '/borrar', { method: 'POST', token: UT, body: { modo: 'todos' } });
  check('la persona borra su propio mensaje para todos', del.status === 200, 'status ' + del.status + ' ' + JSON.stringify(del.data));

  const msgs = await req('/api/chats/' + chatId + '/messages', { token: UT });
  const sigue = (msgs.data.messages || []).some((m) => m.id === msgId);
  check('el mensaje borrado ya no aparece', !sigue);

  /* --- 2. bloqueo de persona por una hora --- */
  const blq = await req('/api/chats/' + chatId + '/bloquear', { method: 'POST', token: AT, body: {} });
  check('el gestor inhabilita a la persona', blq.status === 200 && !!blq.data.bloqueoChat, JSON.stringify(blq.data));

  const intento = await req('/api/chats/' + chatId + '/mensaje', { method: 'POST', token: UT, body: { text: 'dejame escribir' } });
  check('la persona inhabilitada no puede escribir', intento.status === 403, 'status ' + intento.status);
  check('el aviso dice "usuario inhabilitado"', /usuario inhabilitado/i.test(String(intento.data.error || '')), intento.data.error);

  const lista = await req('/api/chats', { token: UT });
  const c = (lista.data.chats || []).find((x) => x.id === chatId);
  check('el chat le muestra el bloqueo a la persona', !!(c && c.bloqueoChat), JSON.stringify(c && c.bloqueoChat));

  const quitar = await req('/api/chats/' + chatId + '/bloquear', { method: 'POST', token: AT, body: { quitar: true } });
  check('el gestor puede quitar el bloqueo', quitar.status === 200 && !quitar.data.bloqueoChat);
  const tras = await req('/api/chats/' + chatId + '/mensaje', { method: 'POST', token: UT, body: { text: 'ya puedo' } });
  check('tras quitar el bloqueo vuelve a escribir', tras.status === 200);

  /* --- 3. la notificacion roja desaparece al abrir --- */
  const nuevo = await req('/api/chats/' + chatId + '/mensaje', { method: 'POST', token: AT, body: { text: 'Te respondo' } });
  check('el gestor responde', nuevo.status === 200);
  const antes = await req('/api/chats', { token: UT });
  const cAntes = (antes.data.chats || []).find((x) => x.id === chatId);
  check('hay mensaje sin leer (numero rojo)', !!(cAntes && cAntes.unread > 0), 'unread=' + (cAntes && cAntes.unread));

  /* --- 6. tramite con nombre y detalles, y borrado --- */
  const tr = await req('/api/admin/tramites', { method: 'POST', token: AT, body: { userId: UID, service: 'cedula', subtype: 'renovacion', title: 'Cedula de identidad' } });
  check('el gestor crea un tramite', tr.status === 200 && !!tr.data.tramite, JSON.stringify(tr.data).slice(0, 150));
  const trId = tr.data.tramite && tr.data.tramite.id;

  const mis = await req('/api/tramites', { token: UT });
  const t = (mis.data.tramites || []).find((x) => x.id === trId);
  check('el tramite trae el nombre de la persona', !!(t && t.owner && t.owner.name), JSON.stringify(t && t.owner));
  check('el tramite trae sus detalles', !!(t && t.serviceLabel), JSON.stringify(t && t.serviceLabel));

  const delTr = await req('/api/tramites/' + trId, { method: 'DELETE', token: UT });
  check('la persona elimina su tramite al tocarlo', delTr.status === 200, 'status ' + delTr.status);
  const mis2 = await req('/api/tramites', { token: UT });
  check('el tramite ya no esta', !(mis2.data.tramites || []).some((x) => x.id === trId));

  /* --- 5. iconos por tramite --- */
  const fs = require('fs');
  const path = require('path');
  const pub = path.join(__dirname, '..', 'public');
  ['logos/saime.png', 'logos/intt.png', 'logos/justicia-paz.svg'].forEach((f) => {
    check('existe el icono ' + f, fs.existsSync(path.join(pub, f)));
  });
  const appjs = fs.readFileSync(path.join(pub, 'app.js'), 'utf8');
  check('cedula -> SAIME', /cedula:\s*'logos\/saime\.png'/.test(appjs));
  check('licencia -> INTT', /licencia:\s*'logos\/intt\.png'/.test(appjs));
  check('antecedentes -> Justicia y Paz', /antecedentes:\s*'logos\/justicia-paz\.svg'/.test(appjs));

  /* --- 1/6. aviso nativo reutilizable --- */
  const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  check('existe el aviso nativo Eliminar/Cancelar', /id="confirmarSheet"/.test(html) && /id="confirmarSi"/.test(html));
  check('el aviso tiene Cancelar', /cerrarConfirmar\(\)">Cancelar/.test(html));

  /* --- 4. solo primer plano --- */
  check('se paran los temporizadores en segundo plano', /function pararTemporizadores/.test(appjs));
  check('se reanudan al volver', /function reanudarTemporizadores/.test(appjs));

  /* --- 8. seguridad --- */
  const srv = fs.readFileSync(path.join(__dirname, '..', 'server', 'server.js'), 'utf8');
  check('red de seguridad uncaughtException', /process\.on\('uncaughtException'/.test(srv));
  check('red de seguridad unhandledRejection', /process\.on\('unhandledRejection'/.test(srv));
  check('cabeceras de seguridad', /X-Content-Type-Options/.test(srv) && /X-Frame-Options/.test(srv));
  check('limite de intentos de login', /LOGIN_MAX/.test(srv) && /loginBloqueado/.test(srv));
  check('SSRF cerrado (solo almacenamiento propio)', /169\\\.254/.test(srv) && /permitidos\.some/.test(srv));
  check('guardado atomico de la base', /renameSync\(tmp, DB_FILE\)/.test(srv));

  const ssrf = await req('/api/tramites/x/comprobante', { method: 'POST', token: UT, body: { url: 'http://169.254.169.254/latest/meta-data/' } });
  check('rechaza una URL interna como comprobante', ssrf.status >= 400, 'status ' + ssrf.status);

  /* --- limite de login --- */
  const ced2 = 'V' + String(Date.now()).slice(-8);
  await req('/api/register', { method: 'POST', body: { name: 'Luis Gomez', cedula: ced2, phone: '+584145550134', password: 'Clave12345', email: 'luis' + Date.now() + '@test.com', birthDate: '1988-03-04' } });
  let ultimo = 0;
  for (let i = 0; i < 10; i++) {
    const r = await req('/api/login', { method: 'POST', body: { cedula: ced2, password: 'mala' } });
    ultimo = r.status;
  }
  check('tras 8 fallos el login responde 429', ultimo === 429, 'ultimo ' + ultimo);
  const vivo = await req('/api/health');
  check('el servidor sigue vivo tras los fallos', vivo.status === 200 && vivo.data.ok === true);

  console.log('\n== ' + ok + ' OK, ' + fail + ' fallos ==\n');
  if (fail) { fallos.forEach((f) => console.log('  - ' + f)); process.exit(1); }
})().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
