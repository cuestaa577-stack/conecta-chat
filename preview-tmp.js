const fs = require('fs');
const { chromium } = require('playwright');

const css = fs.readFileSync('public/styles.css', 'utf8');

const pantalla = (titulo, sub, costo, valor, pasos) => `
  <div class="flow-head"><h2>${titulo}</h2><p>${sub}</p></div>
  <div class="aviso-precio">
    <div class="aviso-item"><span class="aviso-lbl">Costo</span><span class="aviso-val">${costo}</span></div>
    <div class="aviso-sep"></div>
    <div class="aviso-item"><span class="aviso-lbl">Entrega</span><span class="aviso-val">1 a 2 horas hábiles</span></div>
    <div class="aviso-sep"></div>
    <div class="aviso-item"><span class="aviso-lbl">Formato</span><span class="aviso-val">PDF</span></div>
  </div>
  <p class="aviso-pdf">Tu documento se entrega en <b>PDF</b>: te llega al correo al aprobarse el pago y también lo descargas en la app.</p>
  <div class="precio-final"><span>Valor a pagar</span><b>${valor}</b></div>
  <div class="pasos-guia">
    <div class="pasos-titulo">Estos son los pasos</div>
    <ol class="pasos-lista">
      ${pasos.map((t,i) => `<li><span class="paso-num">${i+1}</span><span class="paso-txt">${t}</span></li>`).join('')}
    </ol>
  </div>
  <button class="btn primary">Continuar</button>`;

const pasosCM = ['Tómate la foto: para la carta médica solo necesitamos tu foto.','Revisamos tu solicitud y preparamos la carta médica.','Mira la vista previa y realiza el pago.','Sube tu comprobante y descarga tu documento.'];

const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<style>${css}
 body{background:#eef2f7;margin:0;padding:16px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
 .tel{width:360px;background:#fff;border-radius:22px;padding:16px;box-shadow:0 10px 30px rgba(11,27,58,.14);margin:0 auto}
 .barra{display:flex;align-items:center;gap:8px;font-size:12px;color:#64748b;margin-bottom:10px}
 .tabla{width:100%;border-collapse:collapse;font-size:13px;margin-top:6px}
 .tabla th{text-align:left;font-size:11px;letter-spacing:.06em;color:#64748b;text-transform:uppercase;padding:6px 4px;border-bottom:1px solid #e2e8f0}
 .tabla td{padding:7px 4px;border-bottom:1px solid #f1f5f9;color:#0f172a}
 .tabla td b{color:#1d5d9c}
 .rotulo{font-size:12px;color:#64748b;text-align:center;margin:14px 0 4px}
</style></head><body>
<div class="tel">
  <div class="barra"><b style="color:#0f172a">Gestor de trámites</b> <span style="color:#22c55e">✓</span></div>
  ${pantalla('Precio de tu trámite','Certificado médico vial','Desde COP 95.000','COP 95.000',pasosCM)}
</div>
<div class="rotulo">Así quedaría la pantalla del precio con el valor subido</div>
</body></html>`;

fs.writeFileSync('/tmp/preview.html', html);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 400, height: 900 }, deviceScaleFactor: 2 });
  await page.goto('file:///tmp/preview.html');
  await page.waitForTimeout(300);
  await page.screenshot({ path: '/app/conversations/6ab2f5ce7f5a92622914a79c/vista-precio-subido.png', fullPage: true });
  await browser.close();
  console.log('imagen lista');
})();
