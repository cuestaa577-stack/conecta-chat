// Prueba el modulo FotoTramite con una foto real.
const { chromium } = require("playwright");
const fs = require("fs");

(async () => {
  const foto = process.argv[2];
  const salida = process.argv[3] || "/workspace/salida-modulo.jpg";
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage();
  const errores = [];
  pagina.on("pageerror", (e) => errores.push(String(e.message)));
  await pagina.goto("http://localhost:8099/", { waitUntil: "load" });
  const b64 = fs.readFileSync(foto).toString("base64");
  const r = await pagina.evaluate(async (b64) => {
    const img = new Image();
    await new Promise((ok, mal) => { img.onload = ok; img.onerror = mal; img.src = "data:image/png;base64," + b64; });
    const c = document.createElement("canvas");
    c.width = 720; c.height = 720;
    c.getContext("2d").drawImage(img, 0, 0, 720, 720);
    const t0 = performance.now();
    const out = await window.FotoTramite.quitarFondo(c);
    return { ms: Math.round(performance.now() - t0), ok: !!out, estado: window.FotoTramite.estado(), url: out ? out.toDataURL("image/jpeg", 0.92) : "" };
  }, b64);
  if (r.url) fs.writeFileSync(salida, Buffer.from(r.url.split(",")[1], "base64"));
  console.log(JSON.stringify({ ms: r.ms, ok: r.ok, estado: r.estado, errores }, null, 2));
  await navegador.close();
})();
