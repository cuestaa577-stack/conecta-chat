// Prueba local del flujo de foto: abre requisitos, toma una foto y captura.
const { chromium } = require("playwright");
const fs = require("fs");

(async () => {
  const foto = process.argv[2] || "/workspace/generated_images/generated_image_19d7b0a5-4b98-40ec-a4cc-6474cb3dcf03_0.png";
  const salida = process.argv[3] || "/workspace/salida-foto.jpg";
  const captura = process.argv[4] || "/workspace/captura-requisitos.png";
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
  const errores = [];
  pagina.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  pagina.on("pageerror", (e) => errores.push("pageerror: " + e.message));
  await pagina.goto("http://localhost:8099/", { waitUntil: "load" });
  await pagina.waitForTimeout(2000);

  await pagina.evaluate(() => App.abrirRequisitos());
  const b64 = fs.readFileSync(foto).toString("base64");
  const resultado = await pagina.evaluate(async (b64) => {
    const img = new Image();
    await new Promise((ok, mal) => { img.onload = ok; img.onerror = mal; img.src = "data:image/png;base64," + b64; });
    const t0 = performance.now();
    await App.reqTomarFoto(img);
    const ms = Math.round(performance.now() - t0);
    const nota = (document.getElementById("reqFotoNota") || {}).textContent || "";
    const chip = (document.getElementById("reqFotoEstado") || {}).textContent || "";
    const boton = (document.getElementById("reqBtnFondo") || {}).textContent || "";
    const oculto = (document.getElementById("reqBtnFondo") || {}).hidden;
    return { ms, nota, chip, boton, oculto };
  }, b64);
  await pagina.waitForTimeout(400);
  await pagina.evaluate(() => {
    const s = document.getElementById("reqSheet");
    s && s.classList.remove("hidden");
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    const chat = document.getElementById("chatView");
    chat && chat.classList.add("active");
    window.scrollTo(0, 0);
  });
  await pagina.waitForTimeout(300);
  await pagina.screenshot({ path: captura, fullPage: false });
  const dataUrl = await pagina.evaluate(() => document.getElementById("reqFotoBlanca").src || "");
  if (dataUrl) fs.writeFileSync(salida, Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log(JSON.stringify({ ...resultado, errores: errores.slice(0, 8) }, null, 2));
  await navegador.close();
})();
