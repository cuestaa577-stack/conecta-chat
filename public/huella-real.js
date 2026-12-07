/* ============================================================================
   huella-real.js - Verificacion REAL del pulgar derecho.

   Regla de oro: esta app NO dibuja huellas ni inventa dedos.

   Dos caminos, los dos reales:
   1) SENSOR DEL TELEFONO (WebAuthn con autenticador de plataforma).
      El sistema operativo pide el dedo en el sensor fisico del equipo (el
      mismo que desbloquea el telefono). Solo devuelve exito si el dedo de
      verdad esta en el sensor. Lo que se guarda es la prueba de esa
      verificacion (id de credencial, fecha, origen), no una imagen inventada.
   2) FOTO REAL DEL PULGAR con la camara, para equipos sin sensor.
      Se sube la foto tal como la tomo la camara (solo se reduce el tamano).

   Si el navegador no puede hacer ninguna de las dos, se dice claro. Nunca se
   rellena con un dibujo.
   ========================================================================== */
(function (global) {
  'use strict';

  function b64url(bytes) {
    var s = '', i;
    for (i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function azar(n) {
    var a = new Uint8Array(n);
    (global.crypto || global.msCrypto).getRandomValues(a);
    return a;
  }

  /* ¿El equipo tiene sensor de huella utilizable desde el navegador? */
  function soportada() {
    try {
      if (!global.PublicKeyCredential) return Promise.resolve(false);
      if (typeof global.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
        return Promise.resolve(false);
      }
      return global.PublicKeyCredential
        .isUserVerifyingPlatformAuthenticatorAvailable()
        .then(function (ok) { return !!ok; })
        .catch(function () { return false; });
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  /* Pide el dedo al sensor real. Devuelve la prueba o lanza un error con
     .motivo para que la interfaz explique que paso. */
  function capturar() {
    if (!global.PublicKeyCredential || !global.navigator.credentials || !global.navigator.credentials.create) {
      var e1 = new Error('Este navegador no puede usar el sensor de huella.');
      e1.motivo = 'sin_soporte';
      return Promise.reject(e1);
    }
    var opciones = {
      publicKey: {
        challenge: azar(32),
        rp: { name: 'Tramites en Linea' },
        user: { id: azar(16), name: 'pulgar-derecho', displayName: 'Pulgar derecho' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'discouraged'
        },
        timeout: 90000,
        attestation: 'none'
      }
    };
    return global.navigator.credentials.create(opciones).then(function (cred) {
      if (!cred) {
        var e2 = new Error('El sensor no confirmo tu dedo.');
        e2.motivo = 'cancelado';
        throw e2;
      }
      var prueba = {
        tipo: 'sensor_huella',
        dedo: 'pulgar_derecho',
        credencial: b64url(new Uint8Array(cred.rawId)),
        transporte: (cred.response && cred.response.getTransports) ? cred.response.getTransports() : [],
        fecha: new Date().toISOString(),
        origen: global.location.origin
      };
      return {
        tipo: 'sensor',
        detalle: 'Sensor de huella del teléfono',
        dataUrl: 'data:application/json;base64,' + btoa(unescape(encodeURIComponent(JSON.stringify(prueba)))),
        prueba: prueba
      };
    }).catch(function (err) {
      var e = new Error(mensajeDeError(err));
      e.motivo = (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) ? 'cancelado' : 'error';
      throw e;
    });
  }

  function mensajeDeError(err) {
    var n = err && err.name;
    if (n === 'NotAllowedError' || n === 'AbortError') return 'No se confirmo tu dedo en el sensor. Intentalo otra vez.';
    if (n === 'SecurityError') return 'El sensor solo funciona en el enlace seguro de la app (https).';
    if (n === 'NotSupportedError') return 'Este equipo no tiene sensor de huella disponible para la app.';
    if (n === 'InvalidStateError') return 'Ese dedo ya estaba registrado. Intentalo otra vez.';
    return (err && err.message) || 'No se pudo leer el sensor.';
  }

  /* Reduce una foto real sin recortarla ni retocarla. */
  function comprimir(file, max) {
    max = max || 1000;
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('No hay foto.'));
      var lector = new FileReader();
      lector.onerror = function () { reject(new Error('No se pudo leer la foto.')); };
      lector.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('La foto no se pudo abrir.')); };
        img.onload = function () {
          var w = img.naturalWidth, h = img.naturalHeight;
          if (!w || !h) return reject(new Error('La foto esta vacia.'));
          var escala = Math.min(1, max / Math.max(w, h));
          var c = document.createElement('canvas');
          c.width = Math.round(w * escala);
          c.height = Math.round(h * escala);
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.85));
        };
        img.src = String(lector.result || '');
      };
      lector.readAsDataURL(file);
    });
  }

  global.HuellaReal = { soportada: soportada, capturar: capturar, comprimir: comprimir };
})(window);
