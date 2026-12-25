const $ = (selector) => document.querySelector(selector);

const checksRoot = $("#checks");
const statusChip = $("#overall-status");
const probeButton = $("#probe-button");
const copyButton = $("#copy-button");

let lastReport = null;

function addCheck(name, detail, state, result) {
  const row = document.createElement("div");
  row.className = "check-row";

  const label = document.createElement("div");
  label.className = "check-label";
  label.textContent = name;

  const sub = document.createElement("span");
  sub.className = "check-detail";
  sub.textContent = detail;
  label.append(sub);

  const status = document.createElement("span");
  status.className = "check-result";
  status.dataset.state = state;
  status.textContent = result;

  row.append(label, status);
  checksRoot.append(row);
}

function hasWebGL2() {
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", { powerPreference: "high-performance" });
    if (!context) return false;
    const renderer = context.getParameter(context.RENDERER) || "WebGL2 renderer";
    const version = context.getParameter(context.VERSION) || "WebGL2";
    const debug = context.getExtension("WEBGL_debug_renderer_info");
    const gpu = debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : renderer;
    return { available: true, gpu: String(gpu), version: String(version) };
  } catch {
    return false;
  }
}

function hasJSPI() {
  return typeof WebAssembly === "object"
    && typeof WebAssembly.Suspending === "function"
    && typeof WebAssembly.promising === "function";
}

async function checkOPFS() {
  return Boolean(navigator.storage && typeof navigator.storage.getDirectory === "function");
}

async function inspectDevice() {
  probeButton.disabled = true;
  probeButton.textContent = "Kontrol ediliyor…";
  copyButton.disabled = true;
  checksRoot.replaceChildren();

  const wasm = typeof WebAssembly === "object"
    && typeof WebAssembly.compile === "function"
    && typeof WebAssembly.instantiate === "function";
  const jspi = hasJSPI();
  const webgl = hasWebGL2();
  const isolated = self.crossOriginIsolated === true
    && typeof SharedArrayBuffer === "function";
  const opfs = await checkOPFS();
  const secure = window.isSecureContext;
  const cpus = Number(navigator.hardwareConcurrency || 0);
  const memory = Number(navigator.deviceMemory || 0);

  const items = [
    { name: "WebAssembly", detail: "WASM modülleri", ok: wasm, required: true },
    { name: "JSPI", detail: "WebAssembly ve JavaScript arasında askıya alınabilir çağrılar", ok: jspi, required: true },
    { name: "WebGL 2", detail: webgl ? webgl.gpu : "Grafik bağlamı açılamadı", ok: Boolean(webgl), required: true },
    { name: "Paylaşımlı bellek", detail: "COOP/COEP + SharedArrayBuffer", ok: isolated, required: true },
    { name: "Kalıcı tarayıcı depolaması", detail: "OPFS disk alanı", ok: opfs, required: false },
    { name: "Güvenli bağlantı", detail: "HTTPS veya localhost", ok: secure, required: true }
  ];

  for (const item of items) {
    const state = item.ok ? "ok" : (item.required ? "bad" : "optional");
    const result = item.ok ? "HAZIR" : (item.required ? "GEREKLİ" : "İSTEĞE BAĞLI");
    addCheck(item.name, item.detail, state, result);
  }

  $("#cpu-value").textContent = cpus ? String(cpus) : "Bilinmiyor";
  $("#memory-value").textContent = memory ? `Yaklaşık ${memory} GB` : "Tarayıcı bildirmiyor";
  $("#secure-value").textContent = secure ? "HTTPS" : "Güvenli değil";

  const ready = items.filter(item => item.required).every(item => item.ok);
  statusChip.dataset.state = ready ? "ok" : "warn";
  statusChip.textContent = ready ? "Tarayıcı hazır" : "Eksik özellik var";

  const report = {
    product: "APEX Web LineageOS 20",
    target: "Android 13 / LineageOS 20.0 / ARM64",
    checkedAt: new Date().toISOString(),
    userAgent: navigator.userAgent,
    secureContext: secure,
    crossOriginIsolated: isolated,
    sharedArrayBuffer: typeof SharedArrayBuffer === "function",
    webAssembly: wasm,
    jspi,
    webgl2: Boolean(webgl),
    webglRenderer: webgl ? webgl.gpu : null,
    opfs,
    hardwareConcurrency: cpus || null,
    deviceMemoryGiB: memory || null,
    requiredFeaturesReady: ready,
    android13RuntimeImageReady: false
  };

  lastReport = report;
  copyButton.disabled = false;
  probeButton.disabled = false;
  probeButton.textContent = "Yeniden kontrol et";

  const note = $("#boot-note");
  if (!ready) {
    note.textContent = "Tarayıcıda eksik özellikler var. Uyumlu ve güvenli barındırma ayarlarıyla tekrar kontrol et.";
  } else {
    note.textContent = "Tarayıcı özellikleri uygun. Android 13 imajı henüz hazır olmadığı için başlatma kilitli.";
  }
}

probeButton.addEventListener("click", () => {
  inspectDevice().catch((error) => {
    statusChip.dataset.state = "warn";
    statusChip.textContent = "Kontrol hatası";
    checksRoot.textContent = error instanceof Error ? error.message : "Bilinmeyen hata";
    probeButton.disabled = false;
    probeButton.textContent = "Tekrar dene";
  });
});

copyButton.addEventListener("click", async () => {
  if (!lastReport) return;
  try {
    await navigator.clipboard.writeText(JSON.stringify(lastReport, null, 2));
    copyButton.textContent = "Kopyalandı";
  } catch {
    copyButton.textContent = "Kopyalama izni yok";
  }
});

if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // The app remains usable without the optional offline shell cache.
    });
  });
}
