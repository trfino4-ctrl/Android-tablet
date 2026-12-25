const $ = (selector) => document.querySelector(selector);
const logNode = $("#boot-log");
const logCount = $("#log-count");
const statusChip = $("#status-chip");
const statusTitle = $("#status-title");
const phaseTitle = $("#phase-title");
const phaseDetail = $("#phase-detail");
const bootMessage = $("#boot-message");
const placeholder = $("#display-placeholder");
const canvas = $("#guest-display");
const stages = ["browser", "engine", "image", "guest"];
const lines = [];

function log(message) {
  const stamp = new Date().toLocaleTimeString("tr-TR", { hour12: false });
  lines.push(`[${stamp}] ${String(message)}`);
  if (lines.length > 36) lines.shift();
  logNode.textContent = lines.join("\n");
  logCount.textContent = `${lines.length} satır`;
}

function setStage(name, state) {
  const element = document.querySelector(`[data-stage="${name}"]`);
  if (element) element.dataset.state = state;
  const index = stages.indexOf(name);
  const segments = document.querySelectorAll(".track-segment");
  segments.forEach((segment, i) => {
    segment.classList.toggle("done", i < index || (state === "done" && i === index));
    segment.classList.toggle("active", i === index && state === "active");
  });
  const progress = document.querySelector(".boot-track");
  if (progress) progress.setAttribute("aria-valuenow", String(Math.max(0, index + (state === "done" ? 1 : 0))));
}

function setStatus(title, message, state = "working") {
  statusTitle.textContent = title;
  bootMessage.textContent = message;
  statusChip.dataset.state = state;
  statusChip.textContent = state === "ok" ? "HAZIR" : state === "bad" ? "BEKLİYOR" : "BAŞLATILIYOR";
  phaseTitle.textContent = title;
  phaseDetail.textContent = message;
}

function inspectBrowser() {
  let webgl2 = false;
  try { webgl2 = Boolean(document.createElement("canvas").getContext("webgl2")); }
  catch { webgl2 = false; }
  return {
    secure: window.isSecureContext,
    wasm: typeof WebAssembly === "object" && typeof WebAssembly.instantiate === "function",
    worker: typeof Worker === "function",
    sharedMemory: typeof SharedArrayBuffer === "function",
    isolated: window.crossOriginIsolated === true,
    webgl2,
    opfs: Boolean(navigator.storage && typeof navigator.storage.getDirectory === "function")
  };
}

async function readJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error(`${path} HTTP ${response.status}`);
  return response.json();
}

async function bootGuest(engine, guest) {
  const moduleUrl = new URL(engine.entrypoint, document.baseURI);
  const moduleResponse = await fetch(moduleUrl, { method: "HEAD", cache: "no-store" });
  if (!moduleResponse.ok) throw new Error("QEMU-WASM giriş dosyası bulunamadı.");
  const wasmResponse = await fetch(new URL(engine.wasm, document.baseURI), { method: "HEAD", cache: "no-store" });
  if (!wasmResponse.ok) throw new Error("QEMU-WASM WebAssembly dosyası bulunamadı.");
  if (!Array.isArray(guest.qemuArguments) || guest.qemuArguments.length === 0) {
    throw new Error("LineageOS imajı için doğrulanmış QEMU boot argümanları henüz tanımlanmadı.");
  }
  const imported = await import(moduleUrl.href);
  const createModule = imported.default || imported;
  if (typeof createModule !== "function") throw new Error("QEMU-WASM modül başlatıcısı geçersiz.");
  placeholder.hidden = true;
  const moduleConfig = {
    canvas,
    arguments: guest.qemuArguments,
    print: (message) => log(message),
    printErr: (message) => log(`QEMU: ${message}`),
    locateFile: (filename) => new URL(filename, moduleUrl).href,
    onAbort: (reason) => log(`QEMU durduruldu: ${reason}`)
  };
  log("QEMU-WASM modülü aynı sayfada başlatılıyor.");
  await createModule(moduleConfig);
}

async function autoBoot() {
  log("APEX kendi boot yöneticisini çalıştırdı.");
  setStage("browser", "active");
  setStatus("Tarayıcı kontrol ediliyor", "WebAssembly, bellek paylaşımı, WebGL2 ve güvenli bağlantı inceleniyor.");
  const browser = inspectBrowser();
  const required = ["secure", "wasm", "worker", "sharedMemory", "isolated", "webgl2"];
  const missing = required.filter((key) => !browser[key]);
  log(`Tarayıcı: ${JSON.stringify(browser)}`);

  if (missing.length) {
    setStage("browser", "bad");
    setStatus("Tarayıcı hazır değil", `Eksik özellikler: ${missing.join(", ")}. Sayfa aynı sekmede kalır; harici bir site açılmaz.`, "bad");
    log(`Gerekli tarayıcı özellikleri eksik: ${missing.join(", ")}`);
    return;
  }

  setStage("browser", "done");
  setStage("engine", "active");
  let engine;
  let guest;
  try {
    [engine, guest] = await Promise.all([
      readJson("./runtime/engine-manifest.json"),
      readJson("./runtime/guest-image-manifest.json")
    ]);
  } catch (error) {
    setStage("engine", "bad");
    setStatus("APEX runtime manifesti bulunamadı", error.message, "bad");
    log(error.message);
    return;
  }

  if (engine.status !== "ready") {
    setStage("engine", "bad");
    setStatus("APEX motor paketi hazırlanıyor", "QEMU-WASM AArch64 motoru seçildi ve kaynak kodu sabitlendi. Derlenmiş motor henüz siteye yüklenmedi; bu nedenle sahte bir Android açılışı göstermiyoruz.", "bad");
    log(`Motor durumu: ${engine.status}. Kaynak: ${engine.source} @ ${engine.commit}`);
    setStage("image", "active");
    log(`LineageOS imaj adayı: ${guest.source} / ${guest.release}`);
    log("Otomatik boot akışı hazır; motor ve misafir imajı yayınlanınca aynı sayfada devam edecek.");
    return;
  }

  setStage("engine", "done");
  setStage("image", "active");
  if (guest.status !== "ready") {
    setStage("image", "bad");
    setStatus("LineageOS imajı hazırlanıyor", "Android 15 / LineageOS 22.2 için QEMU virt ARM64 imajı seçildi. İmaj henüz APEX boot formatına yerleştirilmedi.", "bad");
    log(`İmaj durumu: ${guest.status}. Kaynak: ${guest.source} / ${guest.release}`);
    return;
  }

  setStage("image", "done");
  setStage("guest", "active");
  setStatus("LineageOS başlatılıyor", "QEMU-WASM motoru ve yerel sistem imajı yükleniyor.");
  try {
    await bootGuest(engine, guest);
    setStage("guest", "done");
    statusChip.dataset.state = "ok";
    statusChip.textContent = "ÇALIŞIYOR";
    statusTitle.textContent = "QEMU başlatıcısı çalıştı";
    bootMessage.textContent = "QEMU-WASM modülü başladı. Android ana ekranı ve kullanıcı girişi ayrıca doğrulanmalıdır.";
    log("QEMU modül başlatıcısı tamamlandı; guest boot doğrulaması henüz yapılmadı.");
  } catch (error) {
    setStage("guest", "bad");
    setStatus("Boot sırasında hata", error instanceof Error ? error.message : String(error), "bad");
    log(error instanceof Error ? error.stack || error.message : String(error));
  }
}

document.addEventListener("DOMContentLoaded", () => {
  autoBoot().catch((error) => {
    setStatus("APEX boot yöneticisi hata verdi", error instanceof Error ? error.message : String(error), "bad");
    log(error instanceof Error ? error.stack || error.message : String(error));
  });
}, { once: true });
