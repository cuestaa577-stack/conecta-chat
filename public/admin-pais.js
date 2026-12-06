/* Cambio de país solo para el administrador.
   La cuenta guarda el país con el que se registró y no se puede cambiar; este
   archivo deja que la cuenta del administrador use otro país para ver precios y
   trámites, sin tocar nada de las demás personas. */
(function () {
  var CLAVE = 'tve_pais_admin';
  var PAISES = ['Venezuela', 'Colombia', 'Chile', 'Ecuador', 'Peru', 'Argentina', 'Estados Unidos', 'Otro'];

  function leer(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function meCache() { try { return JSON.parse(localStorage.getItem('tve_me') || 'null'); } catch (e) { return null; } }
  function esAdmin(u) { return !!(u && u.role === 'admin'); }
  function paisGuardado() { return leer(CLAVE); }

  /* Al arrancar, si es administrador y eligió país, se aplica a la cuenta guardada. */
  try {
    var u0 = meCache();
    var p0 = paisGuardado();
    if (esAdmin(u0) && p0 && u0.country !== p0) {
      u0.country = p0;
      localStorage.setItem('tve_me', JSON.stringify(u0));
    }
  } catch (e) {}

  /* El país que ve el resto de la app sale de /api/me: aquí se cambia solo
     cuando la cuenta es la del administrador. */
  var fetchOriginal = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var promesa = fetchOriginal.apply(this, arguments);
    if (!/\/api\/me(\?|$)/.test(url)) return promesa;
    return promesa.then(function (res) {
      if (!res || !res.ok) return res;
      return res.clone().json().then(function (d) {
        var u = d && d.user;
        var p = paisGuardado();
        if (!esAdmin(u) || !p) return res;
        d.user.country = p;
        try { localStorage.setItem('tve_me', JSON.stringify(d.user)); } catch (e) {}
        var cabeceras = new Headers(res.headers);
        cabeceras.delete('content-encoding');
        cabeceras.delete('content-length');
        cabeceras.set('content-type', 'application/json; charset=utf-8');
        return new Response(JSON.stringify(d), { status: res.status, statusText: res.statusText, headers: cabeceras });
      }).catch(function () { return res; });
    });
  };

  function estilo() {
    if (document.getElementById('adminPaisCss')) return;
    var s = document.createElement('style');
    s.id = 'adminPaisCss';
    s.textContent =
      '.admin-pais{margin:0 0 14px;padding:14px;border:1px solid #d9e6f5;border-radius:14px;background:#fff}' +
      '.admin-pais label{display:block;font:800 13px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1d5daf;margin-bottom:2px}' +
      '.admin-pais label small{display:block;font-weight:600;font-size:11.5px;color:#5b7290;margin-top:3px}' +
      '.admin-pais select{width:100%;margin-top:8px;padding:11px 12px;border:1px solid #d9e6f5;border-radius:10px;background:#fff;font:600 14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#10233c}' +
      '.admin-pais .ap-msg{margin-top:8px;font:600 12px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1d5daf}';
    document.head.appendChild(s);
  }

  function pintar() {
    var u = meCache();
    if (!esAdmin(u)) {
      var viejo = document.getElementById('adminPaisBox');
      if (viejo) viejo.remove();
      return;
    }
    var cont = document.querySelector('#profileView .scroll');
    if (!cont || document.getElementById('adminPaisBox')) return;
    estilo();
    var actual = paisGuardado() || u.country || 'Colombia';
    var caja = document.createElement('div');
    caja.id = 'adminPaisBox';
    caja.className = 'admin-pais';
    var opciones = PAISES.map(function (p) {
      return '<option value="' + p + '"' + (p === actual ? ' selected' : '') + '>' + p + '</option>';
    }).join('');
    caja.innerHTML =
      '<label>País de la cuenta<small>Solo tú puedes cambiarlo. A las demás personas no les afecta.</small></label>' +
      '<select id="adminPaisSel">' + opciones + '</select>' +
      '<div class="ap-msg" id="adminPaisMsg"></div>';
    cont.insertBefore(caja, cont.firstChild);
    caja.querySelector('#adminPaisSel').addEventListener('change', function (ev) {
      var pais = ev.target.value;
      var msg = caja.querySelector('#adminPaisMsg');
      try { localStorage.setItem(CLAVE, pais); } catch (e) {}
      var uu = meCache();
      if (uu) { uu.country = pais; try { localStorage.setItem('tve_me', JSON.stringify(uu)); } catch (e) {} }
      if (msg) msg.textContent = 'Listo: ahora tu cuenta está en ' + pais + '. Recargando...';
      setTimeout(function () { location.reload(); }, 700);
    });
  }

  function enganchar() {
    if (window.App && window.App.showView && !window.App.__adminPais) {
      var original = window.App.showView;
      window.App.showView = function (vista) {
        var r = original.apply(this, arguments);
        if (vista === 'profile' || vista === 'perfil') setTimeout(pintar, 80);
        return r;
      };
      window.App.__adminPais = true;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    enganchar();
    setTimeout(pintar, 1200);
    setTimeout(enganchar, 2500);
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) setTimeout(pintar, 400);
  });
})();
