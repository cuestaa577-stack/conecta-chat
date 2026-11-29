/* Prueba el servidor con un servicio push simulado y datos temporales. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'push-citas-'));
const captured = path.join(dir, 'sent.jsonl');
const fake = path.join(dir, 'push.js');
fs.writeFileSync(fake, `const fs = require('fs'); module.exports = {
  generateVAPIDKeys: () => ({publicKey:'fake-public', privateKey:'fake-private'}),
  setVapidDetails: () => {},
  sendNotification: async (s, body) => {
    if (s.endpoint.endsWith('/fail')) throw Object.assign(new Error('failed'), {statusCode: 503});
    fs.appendFileSync(${JSON.stringify(captured)}, JSON.stringify({endpoint:s.endpoint, payload:JSON.parse(body)})+'\\n');
  }
};`);
const bootstrap = path.join(dir, 'start.js');
fs.writeFileSync(bootstrap, `const M=require('module'), orig=M._resolveFilename; M._resolveFilename=function(p,...r){return p==='web-push'?${JSON.stringify(fake)}:orig.call(this,p,...r)}; require(${JSON.stringify(path.join(root, 'server/server.js'))});`);
const port = 3987;
const base = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, [bootstrap], {cwd:root, env:{...process.env, DATA_DIR:dir, PORT:String(port), ADMIN_EMAIL:'admin@example.test', ADMIN_PASSWORD:'Prueba12345', COUNTRY_IP_CHECK:'off', REQUIRE_EMAIL_VERIFY:'off'}});
let logs = ''; server.stdout.on('data', d => logs += d); server.stderr.on('data', d => logs += d);
const wait = ms => new Promise(r => setTimeout(r, ms));
async function req(url, body, token) {
  const r = await fetch(base + url, {method:body === undefined ? 'GET' : 'POST', headers:{'Content-Type':'application/json', ...(token ? {Authorization:'Bearer '+token} : {})}, body:body === undefined ? undefined : JSON.stringify(body)});
  return {status:r.status, body:await r.json()};
}
function sent() { return fs.existsSync(captured) ? fs.readFileSync(captured,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : []; }
(async () => {
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) { try { if ((await req('/api/health')).status === 200) { ready = true; break; } } catch (_) {} await wait(100); }
    assert(ready, 'server startup: ' + logs);
    const admin = await req('/api/admin/login', {email:'admin@example.test', password:'Prueba12345'});
    assert.equal(admin.status, 200);
    const user = await req('/api/register', {nombres:'Ana', apellidos:'Perez', cedula:'V-87654321', birthDate:'1990-05-05', phone:'04125550134', password:'clave12345'});
    assert.equal(user.status, 200);
    const a = admin.body.token, u = user.body.token;
    const sub = endpoint => ({endpoint, keys:{p256dh:'x', auth:'y'}});
    const ep = 'https://push.example/user';
    assert.equal((await req('/api/push/subscribe', {subscription:sub(ep)}, u)).status, 200);
    assert.equal((await req('/api/push/device-test', {endpoint:ep}, u)).body.enviado, 1);
    assert.equal((await req('/api/push/device-test', {endpoint:'https://push.example/other'}, u)).status, 400);
    assert.equal((await req('/api/push/test', {}, u)).status, 403);
    const fail = 'https://push.example/fail';
    await req('/api/push/subscribe', {subscription:sub(fail)}, u);
    assert.equal((await req('/api/push/device-test', {endpoint:fail}, u)).status, 502);
    const fecha = new Date(Date.now() + 3*86400000).toISOString().slice(0,10);
    const tramite = {service:'cedula', serviceLabel:'Cedula', subtype:'extravio', subtypeLabel:'Extravio', citaFecha:fecha, citaHora:'10:00'};
    const chat = await req('/api/chats/start', {tramite}, u);
    assert.equal(chat.status, 200);
    await wait(100);
    const cita = sent().find(x => x.endpoint === ep && x.payload.title === 'Cita agendada');
    assert(cita && cita.payload.body.includes('10:00') && cita.payload.url.includes(chat.body.chat.id));
    await req('/api/chats/start', {tramite}, u);
    await wait(100);
    assert.equal(sent().filter(x => x.endpoint === ep && x.payload.title === 'Cita agendada').length, 1);
    const tramites = await req('/api/tramites', undefined, u);
    const id = tramites.body.tramites[0].id;
    assert.equal((await req('/api/admin/citas/confirmar', {tramiteId:id}, a)).status, 200);
    await wait(100);
    assert(sent().some(x => x.endpoint === ep && x.payload.title === 'Cita confirmada' && x.payload.body.includes('10:00')));
    await req('/api/admin/citas/confirmar', {tramiteId:id}, a);
    await wait(100);
    assert.equal(sent().filter(x => x.endpoint === ep && x.payload.title === 'Cita confirmada').length, 1);
    await req('/api/push/subscribe', {subscription:sub(ep)}, a);
    assert.equal((await req('/api/push/device-test', {endpoint:ep}, u)).status, 400);
    assert.equal((await req('/api/push/device-test', {endpoint:ep}, a)).body.enviado, 1);
    console.log('Push: activación, prueba, errores, cita y cambio de cuenta verificados.');
  } catch(e) { console.error(e); process.exitCode = 1; }
  finally { server.kill(); await new Promise(r => server.once('exit', r)); fs.rmSync(dir, {recursive:true, force:true}); }
})();
