/* Actualizar deslizando hacia abajo, como en las apps de verdad.
   Solo se activa cuando la pantalla ya esta arriba del todo, para no
   estorbar cuando la persona esta leyendo una conversacion. */
(function () {
  var inicioY = 0, activo = false, delta = 0, indicador = null;
  var UMBRAL = 90;

  function contenedorScroll(el) {
    while (el && el !== document.body && el !== document.documentElement) {
      var estilo = getComputedStyle(el).overflowY;
      if ((estilo === 'auto' || estilo === 'scroll') && el.scrollHeight > el.clientHeight + 2) return el;
      el = el.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  function caja() {
    if (indicador && document.body.contains(indicador)) return indicador;
    indicador = document.createElement('div');
    indicador.id = 'tirarActualizar';
    indicador.setAttribute('role', 'status');
    document.body.appendChild(indicador);
    return indicador;
  }

  function pintar(texto, listo) {
    var c = caja();
    c.textContent = texto;
    c.className = 'visible' + (listo ? ' listo' : '');
  }

  function ocultar() {
    if (!indicador) return;
    indicador.className = '';
  }

  document.addEventListener('touchstart', function (ev) {
    if (ev.touches.length !== 1) { activo = false; return; }
    var cont = contenedorScroll(ev.target);
    var arriba = cont === (document.scrollingElement || document.documentElement)
      ? window.scrollY <= 0
      : cont.scrollTop <= 0;
    activo = arriba;
    inicioY = ev.touches[0].clientY;
    delta = 0;
  }, { passive: true });

  document.addEventListener('touchmove', function (ev) {
    if (!activo) return;
    delta = ev.touches[0].clientY - inicioY;
    if (delta <= 0) { ocultar(); return; }
    if (delta > 24) pintar(delta >= UMBRAL ? 'Suelta para actualizar' : 'Desliza para actualizar', delta >= UMBRAL);
  }, { passive: true });

  document.addEventListener('touchend', function () {
    if (!activo) return;
    var recargar = delta >= UMBRAL;
    activo = false;
    delta = 0;
    if (recargar) {
      pintar('Actualizando...', true);
      setTimeout(function () { location.reload(); }, 260);
    } else {
      ocultar();
    }
  });

  document.addEventListener('touchcancel', function () { activo = false; delta = 0; ocultar(); });
})();
