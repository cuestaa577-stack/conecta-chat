/* ============================================================================
   chat-extras.js - Dos ayudas dentro de la conversacion:

   1. Un iconito de copiar en cada mensaje, para llevarse los datos (nombre,
      cedula, valor) sin tener que seleccionar el texto con el dedo.
   2. Arrastrar el mensaje hacia la derecha (como en WhatsApp) para responder
      citando lo que dijo la otra persona.

   Va aparte del codigo principal: solo decora lo que ya esta pintado en la
   conversacion, sin tocar el envio ni la base de datos.
   ========================================================================== */
(function () {
  "use strict";

  var cita = null; // { autor, texto }

  /* ---------------------------- copiar ---------------------------- */
  function textoDeBurbuja(b) {
    var copia = b.cloneNode(true);
    copia.querySelectorAll(".meta, .estado-msg, .chat-copy").forEach(function (n) {
      n.remove();
    });
    return String(copia.textContent || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }

  function copiar(t) {
    var listo = function () {
      if (window.App && App.toast) { try { App.toast("Copiado"); } catch (e) {} }
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(listo, function () { copiarViejo(t); listo(); });
        return;
      }
    } catch (e) {}
    copiarViejo(t);
    listo();
  }

  function copiarViejo(t) {
    try {
      var ta = document.createElement("textarea");
      ta.value = t;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    } catch (e) {}
  }

  /* ------------------------ arrastrar para responder ------------------------ */
  function prepararArrastre(b, texto) {
    var x0 = 0, dx = 0, activo = false, puntero = false;

    function empezar(x) {
      x0 = x; dx = 0; activo = true;
      b.style.transition = "none";
    }
    function mover(x) {
      if (!activo) return;
      dx = x - x0;
      if (dx < 0) dx = 0;
      if (dx > 84) dx = 84;
      b.style.transform = dx > 3 ? "translateX(" + dx + "px)" : "";
    }
    function soltar() {
      if (!activo) return;
      activo = false;
      b.style.transition = "transform .18s ease";
      b.style.transform = "";
      if (dx > 54) {
        var mio = b.classList.contains("mine");
        ponerCita(mio ? "Yo" : (window.__nombreOtro || "Gestor de trámites"), texto);
      }
      dx = 0;
    }

    b.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) return;
      empezar(e.touches[0].clientX);
    }, { passive: true });
    b.addEventListener("touchmove", function (e) {
      mover(e.touches[0].clientX);
    }, { passive: true });
    b.addEventListener("touchend", soltar);
    b.addEventListener("touchcancel", soltar);

    /* Con raton, para probar en el computador. */
    b.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button === 0) { puntero = true; empezar(e.clientX); }
    });
    b.addEventListener("pointermove", function (e) {
      if (puntero) mover(e.clientX);
    });
    b.addEventListener("pointerup", function () { if (puntero) { puntero = false; soltar(); } });
  }

  /* -------------------------- barra de respuesta -------------------------- */
  function barra() {
    var bar = document.getElementById("replyBar");
    if (bar) return bar;
    var entrada = document.querySelector(".chat-input");
    if (!entrada || !entrada.parentNode) return null;
    bar = document.createElement("div");
    bar.id = "replyBar";
    bar.className = "reply-bar hidden";
    bar.innerHTML = '<span class="rb-linea"></span>' +
      '<div class="rb-txt"><b class="rb-autor"></b><span class="rb-cita"></span></div>' +
      '<button type="button" class="rb-x" aria-label="Cancelar respuesta">' +
      '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg></button>';
    bar.querySelector(".rb-x").addEventListener("click", limpiarCita);
    entrada.parentNode.insertBefore(bar, entrada);
    return bar;
  }

  function recortar(t, n) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    return t.length > n ? t.slice(0, n - 1) + "…" : t;
  }

  function ponerCita(autor, texto) {
    cita = { autor: autor, texto: recortar(texto, 160) };
    var bar = barra();
    if (!bar) return;
    bar.querySelector(".rb-autor").textContent = autor;
    bar.querySelector(".rb-cita").textContent = cita.texto;
    bar.classList.remove("hidden");
    var caja = document.getElementById("chatText");
    if (caja) { try { caja.focus(); } catch (e) {} }
  }

  function limpiarCita() {
    cita = null;
    var bar = document.getElementById("replyBar");
    if (bar) bar.classList.add("hidden");
  }

  /* Antes de enviar se pone la cita al principio del mensaje. */
  function aplicarCita() {
    if (!cita) return;
    var caja = document.getElementById("chatText");
    if (!caja) { limpiarCita(); return; }
    var texto = String(caja.value || "");
    var prefijo = "«" + cita.autor + ": " + cita.texto + "» ";
    if (texto.indexOf(prefijo) !== 0) caja.value = prefijo + texto;
    limpiarCita();
  }

  function engancharEnvio() {
    document.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && e.target && e.target.id === "chatText") aplicarCita();
    }, true);
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (t && t.closest && t.closest("#chatSend")) aplicarCita();
    }, true);
  }

  /* ---------------------------- decorar burbujas ---------------------------- */
  function decorar(b) {
    if (!b || b.dataset.extras === "1") return;
    var texto = textoDeBurbuja(b);
    if (!texto) return;
    b.dataset.extras = "1";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chat-copy";
    btn.title = "Copiar";
    btn.setAttribute("aria-label", "Copiar mensaje");
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="8.6" y="8.6" width="10.8" height="10.8" rx="2.2"/>' +
      '<path d="M5.6 15.4H5a1.6 1.6 0 01-1.6-1.6V5A1.6 1.6 0 015 3.4h8.8A1.6 1.6 0 0115.4 5v.6"/></svg>';
    btn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      copiar(texto);
    });
    /* El boton va FUERA de la burbuja, al lado: asi no tapa el texto del
       mensaje. Se muestra solo cuando la persona toca el mensaje. */
    var fila = b.parentElement;
    if (fila && fila.classList && fila.classList.contains("msg-row")) {
      if (b.classList.contains("mine")) fila.insertBefore(btn, b);
      else fila.appendChild(btn);
    } else {
      b.appendChild(btn);
    }
    b.addEventListener("click", function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest(".chat-copy")) return;
      var cont = b.parentElement;
      if (!cont || !cont.classList) return;
      var abierto = cont.classList.contains("acciones");
      document.querySelectorAll(".msg-row.acciones").forEach(function (x) { x.classList.remove("acciones"); });
      if (!abierto) cont.classList.add("acciones");
    });
    prepararArrastre(b, texto);
  }

  function revisar() {
    var cuerpo = document.getElementById("chatBody");
    if (!cuerpo) return;
    cuerpo.querySelectorAll(".bubble").forEach(decorar);
  }

  function iniciar() {
    engancharEnvio();
    var cuerpo = document.getElementById("chatBody");
    if (cuerpo) {
      new MutationObserver(revisar).observe(cuerpo, { childList: true, subtree: true });
    }
    revisar();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
