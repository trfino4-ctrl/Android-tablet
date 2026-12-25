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

function inspectWebGL2() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { powerPreference: "high-performance" });
    if (!gl) return null;
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = debug
      ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    return { renderer: String(renderer || "WebGL2 destekli GPU") };
  } catch {
    return null;
  }
}

function supportsJSPI() {
  return typeof WebAssembly?.Suspending === "function"
    && typeof WebAssembly?.promising === "function";
}

async function inspectDevice() {
  probeButton.disabled = true;
  probeButton.textContent = "Kontrol ediliyor…";
  copyButton.disabled = true;
  checksRoot.replaceChildren();

  const wasm = typeof WebAssembly === "object"
    && typeof WebAssembly.compile === "function"
    && typeof WebAssembly.instantiate === "function";
  const jspi = supportsJSPI();
  const webgl = inspectWebGL2();
  const opfs = Boolean(navigator.storage
    && typeof navigator.storage.getDirectory === "function");
  const secure = window.isSecureContext;
  const cpus = Number(navigator.hardwareConcurrency || 0);
  const memory = Number(navigator.deviceMemory || 0);

  const items = [
    { name: "WebAssembly", detail: "WASM modül desteği", ok: wasm, required: true },
    { name: "JSPI", detail: "WASM ↔ JavaScript çağrı köprüsü", ok: jspi, required: true },
    { name: "WebGL 2", detail: webgl?.renderer || "Grafik bağlamı açılamadı", ok: Boolean(webgl), required: true },
    { name: "OPFS", detail: "Kalıcı tarayıcı dosya sistemi", ok: opfs, required: false },
    { name: "HTTPS", detail: "Güvenli tarayıcı bağlamı", ok: secure, required: true }
  ];

  for (const item of items) {
    const state = item.ok ? "ok" : (item.required ? "bad" : "optional");
    const result = item.ok ? "HAZIR" : (item.required ? "GEREKLİ" : "İSTEĞE BAĞLI");
    addCheck(item.name, item.detail, state, result);
  }

  $("#cpu-value").textContent = cpus ? String(cpus) : "Bilinmiyor";
  $("#memory-value").textContent = memory ? `Yaklaşık ${memory} GB` : "Tarayıcı bildirmiyor";
  $("#gpu-value").textContent = webgl?.renderer || "Bulunamadı";

  const ready = items.filter(item => item.required).every(item => item.ok);
  statusChip.dataset.state = ready ? "ok" : "warn";
  statusChip.textContent = ready ? "Temel özellikler hazır" : "Eksik özellik var";

  lastReport = {
    product: "APEX Web Android 15",
    target: "Android 15 / LineageOS 22.2 / ARM64",
    checkedAt: new Date().toISOString(),
    userAgent: navigator.userAgent,
    secureContext: secure,
    webAssembly: wasm,
    jspi,
    webgl2: Boolean(webgl),
    webglRenderer: webgl?.renderer || null,
    opfs,
    hardwareConcurrency: cpus || null,
    deviceMemoryGiB: memory || null,
    requiredFeaturesReady: ready,
    runtimeProvider: "WasmDroid / Unkernel",
    runtimeLaunchUrl: "https://wasmdroid.dev/"
  };
  copyButton.disabled = false;
  probeButton.disabled = false;
  probeButton.textContent = "Yeniden kontrol et";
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
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
