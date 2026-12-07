const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto("http://localhost:8099/", { waitUntil: "load" });
  const r = await p.evaluate(async () => {
    try {
      const base = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
      const vision = await import(base);
      const fileset = await vision.FilesetResolver.forVisionTasks(base + "/wasm");
      let modelo, del = "GPU";
      try {
        modelo = await vision.ImageSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite", delegate: "GPU" }, runningMode: "IMAGE", outputCategoryMask: false, outputConfidenceMasks: true });
      } catch (e) { del = "CPU"; modelo = await vision.ImageSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite", delegate: "CPU" }, runningMode: "IMAGE", outputCategoryMask: false, outputConfidenceMasks: true }); }
      return { ok: true, del };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });
  console.log(JSON.stringify(r));
  await b.close();
})();
