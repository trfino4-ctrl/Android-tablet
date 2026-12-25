const $ = (selector) => document.querySelector(selector);

const checksRoot = $("#checks");
const statusChip = $("#overall-status");
const probeButton = $("#probe-button");
const copyButton = $("#copy-button");
const assetStatus = $("#asset-status");
const assetCheckButton = $("#asset-check-button");
const assetProgressBar = $("#asset-progress-bar");
const assetProgressText = $("#asset-progress-text");
const assetProgressPercent = $("#asset-progress-percent");
const assetProgress = $(".asset-progress");
const assetNote = $("#asset-note");
let runtimeManifest = null;

function setAssetProgress(done, total, message) {
  const percent = total > 0 ? Math.min(100, Math.round(done / total * 100)) : 0;
  assetProgressBar.style.width = `${percent}%`;
  assetProgress.setAttribute("aria-valuenow", String(percent));
  assetProgressText.textContent = message;
  assetProgressPercent.textContent = `${percent}%`;
}

function validAssetManifest(manifest) {
  if (!manifest || manifest.schema !== "apex-runtime-assets/v1"
      || typeof manifest.release !== "string" || !Array.isArray(manifest.assets)
      || manifest.assets.length === 0) return false;
  return manifest.assets.every((asset) =>
    typeof asset.id === "string" && /^[a-z0-9._-]+$/i.test(asset.id)
    && typeof asset.url === "string" && asset.url.startsWith("/")
    && Number.isSafeInteger(asset.size) && asset.size > 0
    && Array.isArray(asset.chunks) && asset.chunks.length > 0
    && asset.chunks.every((chunk) => Number.isSafeInteger(chunk.offset)
      && Number.isSafeInteger(chunk.length) && chunk.offset >= 0
      && chunk.length > 0 && chunk.offset + chunk.length <= asset.size
      && /^[a-f0-9]{64}$/i.test(chunk.sha256))
  );
}

async function hashHex(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function getRuntimeFile(root, release, id) {
  const product = await root.getDirectoryHandle("apex-lineage13", { create: true });
  const version = await product.getDirectoryHandle(release, { create: true });
  return version.getFileHandle(`${id}.bin`, { create: true });
}

async function prepareRuntimeChunk(asset, chunk, fileHandle, signal) {
  const file = await fileHandle.getFile();
  if (file.size >= chunk.offset + chunk.length) {
    const cached = await file.slice(chunk.offset, chunk.offset + chunk.length).arrayBuffer();
    if (await hashHex(cached) === chunk.sha256.toLowerCase()) return "cached";
  }

  const url = new URL(asset.url, location.href);
  if (url.origin !== location.origin) throw new Error(`Harici dosya kaynağı reddedildi: ${asset.id}`);
  const end = chunk.offset + chunk.length - 1;
  const response = await fetch(url, {
    headers: { Range: `bytes=${chunk.offset}-${end}` },
    cache: "no-store",
    signal
  });
  if (!(response.status === 206 || (response.status === 200 && chunk.offset === 0 && chunk.length === asset.size))) {
    throw new Error(`${asset.id}: sunucu byte-range isteğini kabul etmedi (HTTP ${response.status}).`);
  }
  if (response.status === 206) {
    const expectedRange = `bytes ${chunk.offset}-${end}/${asset.size}`;
    if (response.headers.get("Content-Range") !== expectedRange) {
      throw new Error(`${asset.id}: sunucunun Content-Range başlığı beklenen aralıkla eşleşmiyor.`);
    }
  }
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== chunk.length) throw new Error(`${asset.id}: parça boyutu uyuşmuyor.`);
  if (await hashHex(bytes) !== chunk.sha256.toLowerCase()) throw new Error(`${asset.id}: SHA-256 doğrulaması başarısız.`);
  const writable = await fileHandle.createWritable({ keepExistingData: true });
  try {
    await writable.seek(chunk.offset);
    await writable.write(bytes);
  } finally {
    await writable.close();
  }
  return "downloaded";
}

async function checkRuntimePackage() {
  assetCheckButton.disabled = true;
  assetStatus.dataset.state = "idle";
  assetStatus.textContent = "Kontrol ediliyor";
  setAssetProgress(0, 0, "Manifest ve dosya listesi kontrol ediliyor…");
  try {
    const response = await fetch("./runtime-manifest.json", { cache: "no-store" });
    if (response.status === 404) {
      runtimeManifest = null;
      assetStatus.dataset.state = "warn";
      assetStatus.textContent = "Paket henüz yok";
      assetNote.textContent = "LineageOS imajı ve Unkernel Android 13 paketi henüz yayınlanmadı. Dosyalar hazır olmadan başlatma açılmayacak.";
      setAssetProgress(0, 0, "Android 13 runtime-manifest.json bulunamadı.");
      return;
    }
    if (!response.ok) throw new Error(`Manifest alınamadı (HTTP ${response.status}).`);
    const manifest = await response.json();
    if (!validAssetManifest(manifest)) throw new Error("Runtime manifest şeması geçersiz veya eksik.");
    runtimeManifest = manifest;
    const startupChunks = manifest.assets.reduce((sum, asset) => sum + asset.chunks.filter(chunk => chunk.preload === true).length, 0);
    if (!startupChunks) throw new Error("Manifest içinde açılış için işaretlenmiş parça yok.");
    assetStatus.dataset.state = "ok";
    assetStatus.textContent = "Paket bulundu";
    assetNote.textContent = `${manifest.assets.length} dosya ve ${startupChunks} açılış parçası tanımlandı. Hazırlamak için düğmeye tekrar bas.`;
    assetCheckButton.textContent = "Açılış dosyalarını hazırla";
    setAssetProgress(0, startupChunks, "Manifest doğrulandı; OPFS hazırlığı bekliyor.");
  } catch (error) {
    runtimeManifest = null;
    assetStatus.dataset.state = "warn";
    assetStatus.textContent = "Kontrol başarısız";
    assetNote.textContent = error instanceof Error ? error.message : "Bilinmeyen paket hatası.";
    setAssetProgress(0, 0, "Paket doğrulanamadı.");
  } finally {
    assetCheckButton.disabled = false;
  }
}

async function prepareRuntimePackage() {
  if (!runtimeManifest) return checkRuntimePackage();
  if (!navigator.storage?.getDirectory) {
    assetStatus.dataset.state = "warn";
    assetStatus.textContent = "OPFS desteklenmiyor";
    assetNote.textContent = "Bu tarayıcı kalıcı dosya sistemi sunmuyor; Android imajı güvenli biçimde önbelleğe alınamaz.";
    return;
  }
  assetCheckButton.disabled = true;
  assetCheckButton.textContent = "Dosyalar hazırlanıyor…";
  const chunks = runtimeManifest.assets.flatMap(asset =>
    asset.chunks.filter(chunk => chunk.preload === true).map(chunk => ({ asset, chunk }))
  );
  let done = 0, cached = 0, downloaded = 0;
  const controller = new AbortController();
  try {
    if (typeof navigator.storage.persist === "function") {
      try { await navigator.storage.persist(); } catch { /* Persistence is best-effort. */ }
    }
    const root = await navigator.storage.getDirectory();
    for (const { asset, chunk } of chunks) {
      const file = await getRuntimeFile(root, runtimeManifest.release, asset.id);
      const result = await prepareRuntimeChunk(asset, chunk, file, controller.signal);
      if (result === "cached") cached++; else downloaded++;
      done++;
      setAssetProgress(done, chunks.length, `${asset.id}: ${done}/${chunks.length} parça doğrulandı.`);
    }
    assetStatus.dataset.state = "ok";
    assetStatus.textContent = "Açılış parçaları hazır";
    assetNote.textContent = `${downloaded} yeni parça indirildi, ${cached} parça önbellekten doğrulandı. Tam Android başlatma entegrasyonu henüz etkin değil.`;
    assetCheckButton.textContent = "Dosyaları yeniden doğrula";
  } catch (error) {
    assetStatus.dataset.state = "warn";
    assetStatus.textContent = "Hazırlama durdu";
    assetNote.textContent = error instanceof Error ? error.message : "Dosya hazırlama hatası.";
    assetCheckButton.textContent = "Tekrar dene";
  } finally {
    assetCheckButton.disabled = false;
  }
}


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

assetCheckButton.addEventListener("click", () => {
  (runtimeManifest ? prepareRuntimePackage() : checkRuntimePackage()).catch((error) => {
    assetStatus.dataset.state = "warn";
    assetStatus.textContent = "Hazırlama hatası";
    assetNote.textContent = error instanceof Error ? error.message : "Bilinmeyen hata.";
    assetCheckButton.disabled = false;
  });
});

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
