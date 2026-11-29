/* Eventos push y clic del service worker, sin depender de un proveedor externo. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8');
const handlers = {};
let displayed, navigated, focused, opened;
const client = {url:'https://app.example/', navigate:async url => { navigated = url; return client; }, focus:async () => { focused = true; }};
const self = {
  registration:{scope:'https://app.example/', showNotification:async (title, options) => { displayed = {title, options}; }},
  clients:{matchAll:async () => [client], openWindow:async url => { opened = url; }},
  addEventListener:(name, fn) => { handlers[name] = fn; },
};
vm.runInNewContext(source, {self, URL});
async function event(name, extra) { let task; handlers[name]({...extra, waitUntil:p => { task = p; }}); await task; }
(async () => {
  const assets = vm.runInNewContext(source.match(/const ASSETS = (\[.*\]);/)[1]);
  for (const file of assets) assert(fs.existsSync(path.join(__dirname, '../public', file)), 'Missing cached asset: ' + file);
  await event('push', {data:{json:() => ({title:'Cita confirmada', body:'Jueves 10:00', url:'./?chat=c_1'})}});
  assert.equal(displayed.title, 'Cita confirmada');
  assert.equal(displayed.options.body, 'Jueves 10:00');
  let closed = false;
  await event('notificationclick', {notification:{data:displayed.options.data, close:() => {closed=true;}}});
  assert(closed && focused);
  assert.equal(navigated, 'https://app.example/?chat=c_1');
  self.clients.matchAll = async () => [];
  await event('notificationclick', {notification:{data:{url:'https://other.example/'}, close:() => {}}});
  assert.equal(opened, 'https://app.example/');
  console.log('Service worker: assets, push, navigation and origin verified.');
})().catch(e => {console.error(e); process.exitCode = 1;});
