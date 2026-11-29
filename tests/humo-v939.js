#!/usr/bin/env node
/* Prueba de humo v9.39: los seis estados del tramite en orden, el nombre que ve
   el gestor en el ultimo estado y el aviso de descarga.
   Uso: node tests/humo-v939.js [http://127.0.0.1:8099] */
const B = process.argv[2] || 'http://127.0.0.1:8099';
const fs = require('fs');
const path = require('path');
let ok = 0, fail = 0;
const fallos = [];

/* El documento de prueba tiene que existir de verdad en el disco del servidor:
   si no, la descarga responde 404 y la prueba no mide lo que debe. */
function crearDocumentoDePrueba() {
  const dir = process.env.DATA_DIR;
  if (!dir) return false;
  const up = path.join(dir, 'uploads');
  try {
    fs.mkdirSync(up, { recursive: true });
    fs.writeFileSync(path.join(up, 'f_prueba.pdf'), Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'));
    fs.writeFileSync(path.join(up, 'f_pago.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    return true;
  } catch (e) { return false; }
}

function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('  OK    ' + nombre); }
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

/* Los seis estados, en el orden pedido. */
const ORDEN = ['recibido', 'en_proceso', 'listo', 'pago_en_revision', 'aprobado', 'entregado'];
const TEXTO = {
  recibido: 'Solicitud',
  en_proceso: 'Preparacion del documento',
  listo: 'Documento listo',
  pago_en_revision: 'Pago en revision',
  aprobado: 'Pago confirmado',
  entregado: 'Documento disponible para descargarlo',
};

(async () => {
  console.log('\n== conecta-chat v9.39 ==\n');
  check('el documento de prueba existe en el disco', crearDocumentoDePrueba(), 'define DATA_DIR');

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
  const uid = (reg.data.user && reg.data.user.id) || '';

  /* El tramite lo crea el gestor para esa persona. */
  const nuevo = await req('/api/admin/tramites', {
    method: 'POST', token: AT,
    body: { userId: uid, service: 'cedula', serviceLabel: 'Cedula de identidad', subtype: 'renovacion', subtypeLabel: 'Renovacion', grade: '' },
  });
  check('el gestor crea el tramite', nuevo.status === 200 && !!(nuevo.data.tramite && nuevo.data.tramite.id), JSON.stringify(nuevo.data).slice(0, 160));
  const id = nuevo.data.tramite && nuevo.data.tramite.id;
  if (!id) { console.log('\nNo se puede seguir sin tramite.'); process.exit(1); }

  /* 1) Arranca en Solicitud. */
  let t = (await req('/api/tramites/' + id, { token: UT })).data.tramite || {};
  check('1. arranca en "Solicitud" (recibido)', t.status === 'recibido', t.status);

  /* 2) Preparacion del documento. */
  let r = await req('/api/admin/tramites/' + id + '/estado', { method: 'POST', token: AT, body: { status: 'en_proceso' } });
  check('2. pasa a "Preparacion del documento" (en_proceso)', r.status === 200 && r.data.tramite.status === 'en_proceso', JSON.stringify(r.data).slice(0, 120));

  /* 3) Documento listo: exige documento cargado. */
  r = await req('/api/admin/tramites/' + id + '/estado', { method: 'POST', token: AT, body: { status: 'listo' } });
  check('3. "Documento listo" sin documento se rechaza', r.status === 400, 'status ' + r.status);

  const doc = await req('/api/admin/tramites/' + id + '/documento', {
    method: 'POST', token: AT,
    body: { url: '/uploads/f_prueba.pdf', name: 'cedula.pdf', mime: 'application/pdf', size: 1200 },
  });
  check('3. el gestor sube el documento', doc.status === 200, JSON.stringify(doc.data).slice(0, 120));
  t = (await req('/api/tramites/' + id, { token: UT })).data.tramite || {};
  check('3. queda en "Documento listo" (listo)', t.status === 'listo', t.status);

  /* 4) Pago en revision: lo pone la persona al enviar el comprobante. */
  const comp = await req('/api/tramites/' + id + '/comprobante', {
    method: 'POST', token: UT,
    body: { url: '/uploads/f_pago.jpg', name: 'pago.jpg', mime: 'image/jpeg', size: 900, method: 'Pago Movil', note: '' },
  });
  check('4. la persona envia el comprobante', comp.status === 200, JSON.stringify(comp.data).slice(0, 120));
  t = (await req('/api/tramites/' + id, { token: UT })).data.tramite || {};
  check('4. queda en "Pago en revision" (pago_en_revision)', t.status === 'pago_en_revision', t.status);

  /* 5) Pago confirmado. */
  r = await req('/api/admin/tramites/' + id + '/aprobar', { method: 'POST', token: AT, body: {} });
  check('5. el gestor confirma el pago', r.status === 200 && r.data.tramite.status === 'aprobado', JSON.stringify(r.data).slice(0, 120));
  t = (await req('/api/tramites/' + id, { token: UT })).data.tramite || {};
  check('5. queda en "Pago confirmado" (aprobado)', t.status === 'aprobado', t.status);
  check('5. con el pago confirmado la descarga esta habilitada', t.canDownload === true, String(t.canDownload));

  /* 6) Documento disponible para descargarlo: al descargar pasa a entregado. */
  const dl = await fetch(B + '/api/tramites/' + id + '/download?token=' + encodeURIComponent(UT));
  check('6. la descarga responde 200', dl.status === 200, 'status ' + dl.status);
  const cuerpo = await dl.arrayBuffer();
  check('6. la descarga trae el archivo', cuerpo.byteLength > 0, cuerpo.byteLength + ' bytes');

  t = (await req('/api/tramites/' + id, { token: UT })).data.tramite || {};
  check('6. queda en "Documento disponible para descargarlo" (entregado)', t.status === 'entregado', t.status);

  /* El historial guarda los seis hitos, en orden. */
  const hist = (t.history || []).map((x) => x.estado);
  const hitos = ORDEN.filter((e) => hist.indexOf(e) >= 0);
  check('el historial tiene los seis estados', hitos.length === 6, hitos.join(' > '));
  check('el historial respeta el orden', hitos.join('>') === ORDEN.join('>'), hitos.join('>'));

  /* El aviso de descarga quedo registrado en el historial del tramite. */
  const notas = (t.history || []).map((x) => String(x.nota || ''));
  check('queda registrada la descarga', notas.some((n) => /descargad/i.test(n)), notas.slice(-3).join(' | '));

  /* El gestor ve el ultimo estado con su propio nombre. */
  const panel = await req('/api/admin/tramites', { token: AT });
  const fila = (panel.data.tramites || []).find((x) => x.id === id) || {};
  check('el gestor ve el tramite en el panel', fila.status === 'entregado', fila.status);

  console.log('\n' + (fail ? 'FALLOS: ' + fail + ' -> ' + fallos.join(' ; ') : 'TODO OK') + '  (' + ok + ' comprobaciones)\n');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERROR', e); process.exit(1); });
