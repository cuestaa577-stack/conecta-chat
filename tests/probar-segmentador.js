// Prueba el segmentador de personas (MediaPipe) dentro de la app.
const { chromium } = require("playwright");
const fs = require("fs");

(async () => {
  const foto = process.argv[2];
  const salida = process.argv[3] || "/workspace/salida-segmentada.jpg";
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  const errores = [];
  pagina.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  pagina.on("pageerror", (e) => errores.push("pageerror: " + e.message));
  await pagina.goto("http://localhost:8099/", { waitUntil: "load" });
  await pagina.waitForTimeout(2000);
  const b64 = fs.readFileSync(foto).toString("base64");
  const r = await pagina.evaluate(async (b64) => {
    const img = new Image();
    await new Promise((ok, mal) => { img.onload = ok; img.onerror = mal; img.src = "data:image/png;base64," + b64; });
    const c = document.getElementById("reqFotoCanvas");
    c.width = 720; c.height = 720;
    c.getContext("2d").drawImage(img, 0, 0, 720, 720);
    const t0 = performance.now();
    const ok = await App.reqAplicarFondo(true);
    return { ms: Math.round(performance.now() - t0), ok, nota: (document.getElementById("reqFotoNota") || {}).textContent };
  }, b64);
  const dataUrl = await pagina.evaluate(() => document.getElementById("reqFotoCanvas").toDataURL("image/jpeg", 0.92));
  fs.writeFileSync(salida, Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log(JSON.stringify({ ...r, errores: errores.slice(0, 10) }, null, 2));
  await navegador.close();
})();
