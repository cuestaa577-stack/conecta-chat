/* ============================================================================
   FotoTramite: prepara la foto del tramite (recorte + fondo blanco).

   Antes el fondo se quitaba "por color": se borraba todo lo parecido a la
   pared. Eso fallaba con sombras, paredes manchadas, ropa clara, sombreros y
   pelo: aparecian manchas blancas dentro de la persona y se le comia la
   cabeza o los hombros.

   Ahora se usa un modelo de segmentacion de personas (MediaPipe Selfie
   Segmenter) que devuelve una mascara de la persona. Con esa mascara se pinta
   el fondo de blanco. Si el modelo no carga (sin internet, telefono viejo),
   la foto se entrega TAL CUAL, nunca rota ni recortada: es mejor una foto
   normal que una foto con la cara comida.
   ========================================================================== */
(function () {
  "use strict";

  var CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
  var MODELO =
    "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite";

  var estado = "inicio"; // inicio | cargando | listo | fallo
  var modelo = null;
  var esperando = null;

  /* Carga el modelo una sola vez. Devuelve el modelo o null. */
  function cargar() {
    if (estado === "listo") return Promise.resolve(modelo);
    if (estado === "fallo") return Promise.resolve(null);
    if (esperando) return esperando;
    estado = "cargando";
    esperando = (async function () {
      try {
        var vision = await import(CDN);
        var fileset = await vision.FilesetResolver.forVisionTasks(CDN + "/wasm");
        var opciones = function (delegate) {
          return {
            baseOptions: { modelAssetPath: MODELO, delegate: delegate },
            runningMode: "IMAGE",
            outputCategoryMask: false,
            outputConfidenceMasks: true,
          };
        };
        try {
          modelo = await vision.ImageSegmenter.createFromOptions(fileset, opciones("GPU"));
        } catch (e) {
          modelo = await vision.ImageSegmenter.createFromOptions(fileset, opciones("CPU"));
        }
        estado = "listo";
        return modelo;
      } catch (e) {
        estado = "fallo";
        modelo = null;
        return null;
      } finally {
        esperando = null;
      }
    })();
    return esperando;
  }

  /* Desenfocado rapido (caja deslizante) para suavizar el borde de la mascara. */
  function cajaH(src, dst, w, h, r) {
    var inv = 1 / (2 * r + 1);
    for (var y = 0; y < h; y++) {
      var off = y * w;
      var acc = 0;
      for (var x = -r; x <= r; x++) acc += src[off + Math.min(w - 1, Math.max(0, x))];
      for (var x2 = 0; x2 < w; x2++) {
        dst[off + x2] = acc * inv;
        acc += src[off + Math.min(w - 1, x2 + r + 1)] - src[off + Math.max(0, x2 - r)];
      }
    }
  }
  function caja(src, w, h, r) {
    var t = new Float32Array(w * h);
    var o = new Float32Array(w * h);
    cajaH(src, t, w, h, r);
    var inv = 1 / (2 * r + 1);
    for (var x = 0; x < w; x++) {
      var acc = 0;
      for (var y = -r; y <= r; y++) acc += t[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (var y2 = 0; y2 < h; y2++) {
        o[y2 * w + x] = acc * inv;
        acc += t[Math.min(h - 1, y2 + r + 1) * w + x] - t[Math.max(0, y2 - r) * w + x];
      }
    }
    return o;
  }

  /* Devuelve un canvas NUEVO con la persona sobre fondo blanco.
     null si no se pudo separar (mejor dejar la foto original). */
  async function quitarFondo(origen) {
    var m = await cargar();
    if (!m) return null;

    var w = origen.width;
    var h = origen.height;
    if (!w || !h) return null;

    var res = null;
    try {
      res = m.segment(origen);
    } catch (e) {
      return null;
    }
    var mascara = res && res.confidenceMasks && res.confidenceMasks[0];
    if (!mascara) return null;

    var mw = mascara.width;
    var mh = mascara.height;
    var n = mw * mh;
    var conf;
    try {
      conf = mascara.getAsFloat32Array();
    } catch (e) {
      return null;
    }

    /* Mascara suavizada: 0 = fondo, 1 = persona. */
    var suave = caja(conf, mw, mh, 2);
    var alfaM = new Float32Array(n);
    var persona = 0;
    for (var p = 0; p < n; p++) {
      var t = (suave[p] - 0.5) / 0.16;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var a = t * t * (3 - 2 * t);
      alfaM[p] = a;
      if (a > 0.5) persona++;
    }
    try {
      mascara.close && mascara.close();
    } catch (e) {}

    /* Si no hay persona o "la persona" es toda la foto, no sirve. */
    if (!persona || persona > n * 0.985) return null;

    /* Llevamos la mascara al tamano real de la foto. */
    var chico = document.createElement("canvas");
    chico.width = mw;
    chico.height = mh;
    var cctx = chico.getContext("2d");
    var mi = cctx.createImageData(mw, mh);
    for (var p2 = 0; p2 < n; p2++) {
      var g = Math.round(alfaM[p2] * 255);
      var j = p2 * 4;
      mi.data[j] = g;
      mi.data[j + 1] = g;
      mi.data[j + 2] = g;
      mi.data[j + 3] = 255;
    }
    cctx.putImageData(mi, 0, 0);

    var grande = document.createElement("canvas");
    grande.width = w;
    grande.height = h;
    var gctx = grande.getContext("2d", { willReadFrequently: true });
    gctx.imageSmoothingEnabled = true;
    gctx.imageSmoothingQuality = "high";
    gctx.drawImage(chico, 0, 0, mw, mh, 0, 0, w, h);
    var gd = gctx.getImageData(0, 0, w, h).data;

    var alfa = new Float32Array(w * h);
    for (var p3 = 0; p3 < w * h; p3++) alfa[p3] = gd[p3 * 4] / 255;
    alfa = caja(alfa, w, h, 1);

    var ctx = origen.getContext("2d", { willReadFrequently: true });
    var src = ctx.getImageData(0, 0, w, h);
    var d = src.data;

    for (var p4 = 0; p4 < w * h; p4++) {
      var af = alfa[p4];
      if (af < 0.03) af = 0;
      else if (af > 0.97) af = 1;
      var k = p4 * 4;
      if (af === 0) {
        d[k] = 255;
        d[k + 1] = 255;
        d[k + 2] = 255;
        continue;
      }
      var inv = 1 - af;
      d[k] = d[k] * af + 255 * inv;
      d[k + 1] = d[k + 1] * af + 255 * inv;
      d[k + 2] = d[k + 2] * af + 255 * inv;
    }

    var salida = document.createElement("canvas");
    salida.width = w;
    salida.height = h;
    salida.getContext("2d").putImageData(src, 0, 0);
    return salida;
  }

  window.FotoTramite = {
    cargar: cargar,
    quitarFondo: quitarFondo,
    estado: function () {
      return estado;
    },
  };
})();
