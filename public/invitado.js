/* Enlaces para personas sin cuenta.
   El gestor crea un enlace de un solo uso; quien lo abre entra directo, ya con
   su conversacion y el boton para enviar datos, foto, firma y huella. Nada de
   registro. Lo que envia llega al chat del gestor como un tramite normal. */
(function () {
  var CHAT = 'tve_invitado_chat';

  function tok() { try { return localStorage.getItem('tve_token') || ''; } catch (e) { return ''; } }
  function params() { try { return new URLSearchParams(location.search || ''); } catch (e) { return null; } }

  function aviso(texto) {
    var d = document.createElement('div');
    d.textContent = texto;
    d.style.cssText = 'position:fixed;left:16px;right:16px;bottom:24px;z-index:99999;background:#b42318;color:#fff;' +
      'padding:14px 16px;border-radius:12px;font:600 14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;' +
      'box-shadow:0 10px 24px rgba(16,35,60,.3)';
    document.body.appendChild(d);
  }

  async function canjear() {
    var p = params();
    if (!p) return;
    var code = String(p.get('pase') || '').trim();
    if (!code || tok()) return;
    try {
      var r = await fetch('/api/invitado/canjear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code }),
      });
      var d = await r.json().catch(function () { return {}; });
      if (!r.ok) throw new Error(d.error || 'Ese enlace no sirve. Pide uno nuevo al gestor.');
      localStorage.setItem('tve_token', d.token || '');
      try { localStorage.setItem('tve_me', JSON.stringify(d.user || {})); } catch (e) {}
      if (d.chatId) { try { localStorage.setItem(CHAT, d.chatId); } catch (e) {} }
      location.replace('/');
    } catch (e) {
      aviso(e.message || 'Ese enlace no sirve. Pide uno nuevo al gestor.');
    }
  }

  /* Abre sola la conversacion del invitado en cuanto la lista este pintada. */
  function abrirChat() {
    var id = '';
    try { id = localStorage.getItem(CHAT) || ''; } catch (e) {}
    if (!id) return;
    var vueltas = 0;
    var timer = setInterval(function () {
      vueltas++;
      var fila = document.querySelector('[data-chat="' + id + '"]');
      if (fila) {
        clearInterval(timer);
        try { fila.click(); } catch (e) {}
        try { localStorage.removeItem(CHAT); } catch (e) {}
        return;
      }
      if (vueltas > 60) clearInterval(timer);
    }, 500);
  }

  /* Boton dentro del panel, en la pestana Personas. */
  function botonAdmin() {
    var lista = document.getElementById('adminPersonasLista');
    if (!lista || !window.App) return;
    if (document.getElementById('invitadoBox')) return;
    var caja = document.createElement('div');
    caja.id = 'invitadoBox';
    caja.className = 'panel';
    caja.style.cssText = 'margin:10px 0;padding:14px;border:1px solid #d9e6f5;border-radius:14px;background:#fff';
    var opciones = [['cedula', 'Cédula'], ['licencia', 'Licencia'], ['antecedentes', 'Antecedentes'],
      ['carta_medica', 'Carta médica'], ['saberes', 'Certificado de saberes'], ['rif', 'RIF']]
      .map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('');
    caja.innerHTML =
      '<b style="color:#1d5daf;font-size:14px">Enlace para una persona sin cuenta</b>' +
      '<p style="margin:6px 0 10px;font-size:12.5px;line-height:1.45;color:#5b7290">La persona lo abre, llena sus datos y envía foto, firma y huella sin registrarse. Sirve una sola vez y vence en 7 días.</p>' +
      '<select id="invServicio" style="width:100%;padding:10px;border:1px solid #d9e6f5;border-radius:10px;margin-bottom:8px;font-size:14px">' + opciones + '</select>' +
      '<button id="invCrear" class="btn primary" style="width:100%">Crear enlace</button>' +
      '<div id="invResultado" style="margin-top:10px;font-size:12.5px;color:#10233c;word-break:break-all"></div>';
    lista.parentNode.insertBefore(caja, lista);

    caja.querySelector('#invCrear').addEventListener('click', async function () {
      var btn = this;
      btn.disabled = true;
      btn.textContent = 'Creando...';
      try {
        var servicio = caja.querySelector('#invServicio').value;
        var r = await fetch('/api/admin/invitaciones', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.getItem('tve_token') || '') },
          body: JSON.stringify({ servicio: servicio }),
        });
        var d = await r.json();
        if (!r.ok) throw new Error(d.error || 'No se pudo crear el enlace');
        var res = caja.querySelector('#invResultado');
        res.innerHTML = '<div style="font-weight:800;color:#1d5daf;margin-bottom:6px">Enlace listo</div><div>' + d.url + '</div>';
        var copiar = document.createElement('button');
        copiar.className = 'btn ghost';
        copiar.style.marginTop = '8px';
        copiar.textContent = 'Copiar enlace';
        copiar.onclick = async function () {
          try { await navigator.clipboard.writeText(d.url); copiar.textContent = 'Copiado'; } catch (e) {}
        };
        res.appendChild(copiar);
        var wa = document.createElement('a');
        wa.className = 'btn ghost';
        wa.style.cssText = 'margin-top:8px;margin-left:8px;display:inline-block';
        wa.href = 'https://wa.me/?text=' + encodeURIComponent('Hola, aquí llenas tus datos y envías tu foto, firma y huella: ' + d.url);
        wa.target = '_blank';
        wa.rel = 'noopener';
        wa.textContent = 'Enviar por WhatsApp';
        res.appendChild(wa);
      } catch (e) {
        caja.querySelector('#invResultado').textContent = e.message || 'No se pudo crear el enlace';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Crear enlace';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    canjear();
    abrirChat();
    setInterval(botonAdmin, 2000);
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) setTimeout(botonAdmin, 300);
  });
})();
