/* Prueba: la renovacion de cedula de Colombia vale COP 35.000 y nada mas
   cambio. Extrae las funciones REALES de public/app.js y server/server.js
   (no copia la tabla) y las ejecuta con los cinco paises.

   Uso: node tests/prueba-colombia-renovacion.js */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const appJs = fs.readFileSync(path.join(RAIZ, 'public/app.js'), 'utf8');
const srvJs = fs.readFileSync(path.join(RAIZ, 'server/server.js'), 'utf8');

let fallos = 0;
function ok(nombre, cond, detalle) {
  if (cond) { console.log('  OK   ' + nombre); }
  else { fallos++; console.log('  FALLA ' + nombre + (detalle ? '  -> ' + detalle : '')); }
}

/* ---------- 1) app.js: extrae el bloque de tarifas y las funciones ---------- */
function extraerApp() {
  const i = appJs.indexOf('const TARIFAS_POR_PAIS = {');
  if (i < 0) throw new Error('no encontre TARIFAS_POR_PAIS en app.js');
  const j = appJs.indexOf('\n  };', i);
  const tabla = appJs.slice(i, j + 5);

  const k = appJs.indexOf('const TARIFAS_ANTECEDENTES');
  const tablaAnt = appJs.slice(k, appJs.indexOf('\n', k) + 1);

  const m = appJs.indexOf('const MONEDA = {');
  const moneda = appJs.slice(m, appJs.indexOf('\n  };', m) + 5);

  const c = appJs.indexOf('const CAMBIO_USD = {');
  const cambio = appJs.slice(c, appJs.indexOf('\n', c) + 1);

  const f1 = appJs.indexOf('function monedaDe(');
  const f1e = appJs.indexOf('\n  }', f1) + 4;
  const f2 = appJs.indexOf('function numeroConPuntos(');
  const f2e = appJs.indexOf('\n  }', f2) + 4;
  const f3 = appJs.indexOf('function precioEtiqueta(');
  const f3e = appJs.indexOf('\n  }', f3) + 4;
  const f4 = appJs.indexOf('function precioDeTramite(');
  const f4e = appJs.indexOf('\n  }', f4) + 4;

  const src = [
    tabla, tablaAnt, moneda, cambio,
    'const PAISES_CON_TARIFA = Object.keys(TARIFAS_POR_PAIS);',
    appJs.slice(f1, f1e), appJs.slice(f2, f2e),
    appJs.slice(f3, f3e), appJs.slice(f4, f4e),
    'module.exports = { precioDeTramite, precioEtiqueta, TARIFAS_POR_PAIS };',
  ].join('\n');

  const mod = { exports: {} };
  new Function('module', 'exports', 'state', src)(mod, mod.exports, { me: null });
  return mod.exports;
}

/* ---------- 2) server.js: extrae su tabla y sus funciones ---------- */
function extraerServidor() {
  const i = srvJs.indexOf('const TARIFAS_POR_PAIS = {');
  const j = srvJs.indexOf('\n};', i);
  const tabla = srvJs.slice(i, j + 3);

  const k = srvJs.indexOf('const TARIFAS_ANTECEDENTES');
  const tablaAnt = srvJs.slice(k, srvJs.indexOf('\n', k) + 1);

  const m = srvJs.indexOf('const MONEDA_POR_PAIS = {');
  const moneda = srvJs.slice(m, srvJs.indexOf('\n};', m) + 3);

  const f1 = srvJs.indexOf('function numeroConPuntos(');
  const f1e = srvJs.indexOf('\n}', f1) + 2;
  const f2 = srvJs.indexOf('function precioEtiqueta(');
  const f2e = srvJs.indexOf('\n}', f2) + 2;
  const f3 = srvJs.indexOf('function precioDeTramite(');
  const f3e = srvJs.indexOf('\n}', f3) + 2;

  const src = [
    tabla, tablaAnt, moneda,
    'const PAISES_CON_TARIFA = Object.keys(TARIFAS_POR_PAIS);',
    srvJs.slice(f1, f1e), srvJs.slice(f2, f2e), srvJs.slice(f3, f3e),
    'module.exports = { precioDeTramite, precioEtiqueta, TARIFAS_POR_PAIS };',
  ].join('\n');

  const mod = { exports: {} };
  new Function('module', 'exports', src)(mod, mod.exports);
  return mod.exports;
}

const app = extraerApp();
const srv = extraerServidor();

/* ---------- 3) Lo que debe salir ---------- */
const ESPERADO = {
  Colombia: { renovacion: 'COP 35.000', extravio: 'COP 26.000', deterioro: 'COP 24.000', hurto: 'COP 22.000' },
  Chile:    { renovacion: 'CLP 28.000', extravio: 'CLP 26.000', deterioro: 'CLP 24.000', hurto: 'CLP 22.000' },
  Ecuador:  { renovacion: 'USD $28.00', extravio: 'USD $26.00', deterioro: 'USD $24.00', hurto: 'USD $22.00' },
  Peru:     { renovacion: 'S/ 45',      extravio: 'S/ 36',      deterioro: 'S/ 30',      hurto: 'S/ 26' },
  Venezuela:{ renovacion: 'Bs 19.000',  extravio: 'Bs 17.000',  deterioro: 'Bs 15.000',  hurto: 'Bs 13.000' },
};
const TRAMITES = ['renovacion', 'extravio', 'deterioro', 'hurto'];

console.log('\n== app.js (lo que ve la persona) ==');
for (const pais of Object.keys(ESPERADO)) {
  for (const t of TRAMITES) {
    const monto = app.precioDeTramite('cedula', t, '', pais);
    const etiqueta = app.precioEtiqueta(monto, pais, 'cedula');
    ok(pais + ' ' + t + ' = ' + ESPERADO[pais][t], etiqueta === ESPERADO[pais][t], 'salio "' + etiqueta + '"');
  }
}

console.log('\n== server/server.js (lo que cobra el servidor) ==');
for (const pais of Object.keys(ESPERADO)) {
  for (const t of TRAMITES) {
    const monto = srv.precioDeTramite('cedula', t, '', pais);
    const etiqueta = srv.precioEtiqueta(monto, pais, 'cedula');
    ok(pais + ' ' + t + ' = ' + ESPERADO[pais][t], etiqueta === ESPERADO[pais][t], 'salio "' + etiqueta + '"');
  }
}

console.log('\n== Colombia: solo cambio la renovacion ==');
ok('renovacion Colombia es 35000', app.precioDeTramite('cedula', 'renovacion', '', 'Colombia') === 35000);
ok('renovacion Colombia es 35000 (servidor)', srv.precioDeTramite('cedula', 'renovacion', '', 'Colombia') === 35000);
ok('extravio Colombia sigue 26000', app.precioDeTramite('cedula', 'extravio', '', 'Colombia') === 26000);
ok('deterioro Colombia sigue 24000', app.precioDeTramite('cedula', 'deterioro', '', 'Colombia') === 24000);
ok('hurto Colombia sigue 22000', app.precioDeTramite('cedula', 'hurto', '', 'Colombia') === 22000);

console.log('\n== Las licencias de Colombia no se tocaron ==');
const LIC = { '2': 'COP 35.000', '3': 'COP 45.000', '4': 'COP 50.000', '5': 'COP 55.000' };
for (const g of Object.keys(LIC)) {
  const e = app.precioEtiqueta(app.precioDeTramite('licencia', '', g, 'Colombia'), 'Colombia', 'licencia');
  ok('licencia grado ' + g + ' = ' + LIC[g], e === LIC[g], 'salio "' + e + '"');
}

console.log('\n== Las dos tablas coinciden ==');
for (const pais of Object.keys(ESPERADO)) {
  for (const t of TRAMITES) {
    const a = app.precioDeTramite('cedula', t, '', pais);
    const s = srv.precioDeTramite('cedula', t, '', pais);
    ok('app y servidor iguales: ' + pais + ' ' + t, a === s, a + ' vs ' + s);
  }
}

console.log('\n== Antecedentes penales sin cambios ==');
ok('sin apostillar 20 USD', app.precioDeTramite('antecedentes', 'sin_apostillar', '', 'Colombia') === 20);
ok('apostillado 35 USD', app.precioDeTramite('antecedentes', 'apostillado', '', 'Colombia') === 35);

console.log('\n' + (fallos === 0 ? 'TODO EN VERDE' : fallos + ' FALLOS'));
process.exit(fallos === 0 ? 0 : 1);
