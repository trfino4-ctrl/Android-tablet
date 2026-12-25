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
  lines.push(\`[\${stamp}] \${String(message)}\`);
  if (lines.length > 50) lines.shift();
  logNode.textContent = lines.join("\\n");
  logCount.textContent = \`\${lines.length} satır\`;
}

function setStage(name, state) {
  const element = document.querySelector(\`[data-stage="\${name}"]\`);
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
  let canvas2d = false;
  try { canvas2d = Boolean(document.createElement("canvas").getContext("2d")); }
  catch { canvas2d = false; }
  return {
    secure: window.isSecureContext,
    wasm: typeof WebAssembly === "object" && typeof WebAssembly.instantiate === "function",
    worker: typeof Worker === "function",
    sharedMemory: typeof SharedArrayBuffer === "function",
    isolated: window.crossOriginIsolated === true,
    canvas2d,
    opfs: Boolean(navigator.storage && typeof navigator.storage.getDirectory === "function")
  };
}

const runtimeRoot = new URL("./runtime/", document.baseURI);

async function readJson(path) {
  const response = await fetch(new URL(path, runtimeRoot), { cache: "no-store" });
  if (!response.ok) throw new Error(\`\${path} HTTP \${response.status}\`);
  return response.json();
}

async function requireAsset(url, label) {
  const response = await fetch(url, { method: "HEAD", cache: "no-store" });
  if (!response.ok) throw new Error(\`\${label} bulunamadı (HTTP \${response.status}).\`);
  return url;
}

function moduleFactory(moduleUrl) {
  return import(moduleUrl.href).then((moduleNamespace) => {
    const factory = moduleNamespace.default || moduleNamespace;
    if (typeof factory !== "function") throw new Error("QEMU-WASM modül başlatıcısı geçersiz.");
    return factory;
  });
}

async function smokeTestEngine(engine) {
  const moduleUrl = new URL(engine.entrypoint, runtimeRoot);
  const wasmUrl = new URL(engine.wasm, runtimeRoot);
  const workerUrl = new URL(engine.worker, runtimeRoot);
  const firmwareUrl = new URL(engine.firmware, runtimeRoot);

  await Promise.all([
    requireAsset(moduleUrl, "QEMU JavaScript"),
    requireAsset(wasmUrl, "QEMU WebAssembly"),
    requireAsset(workerUrl, "QEMU pthread worker"),
    requireAsset(firmwareUrl, "AArch64 UEFI firmware")
  ]);

  const firmwareResponse = await fetch(firmwareUrl, { cache: "force-cache" });
  if (!firmwareResponse.ok) throw new Error("UEFI firmware indirilemedi.");
  const firmwareBytes = await firmwareResponse.arrayBuffer();
  if (firmwareBytes.byteLength < 1024 * 1024) throw new Error("UEFI firmware boyutu beklenenden küçük.");

  const factory = await moduleFactory(moduleUrl);
  const smokeOutput = [];
  log("QEMU-WASM modül fabrikası yükleniyor; pthread worker havuzu hazırlanıyor.");

  const module = await factory({
    canvas,
    arguments: ["--version"],
    print: (message) => { smokeOutput.push(String(message)); log(message); },
    printErr: (message) => log(\`QEMU: \${message}\`),
    locateFile: (filename) => new URL(filename, moduleUrl).href,
    onAbort: (reason) => log(\`QEMU abort: \${reason}\`),
    onExit: (code) => log(\`QEMU test süreci çıkış kodu: \${code}\`)
  });

  await new Promise((resolve) => setTimeout(resolve, 250));
  const versionLine = smokeOutput.find((line) => /QEMU emulator version/i.test(line));
  if (!versionLine) {
    module.PThread?.terminateAllThreads?.();
    throw new Error("QEMU modülü yüklendi ancak --version doğrulaması alınamadı.");
  }
  module.PThread?.terminateAllThreads?.();
  log(\`Motor doğrulandı: \${versionLine}\`);
  return { moduleUrl, wasmUrl, workerUrl, firmwareUrl, firmwareBytes };
}

async function bootGuest(engine, guest, prepared) {
  if (!guest.files || !guest.files.vda || !guest.files.vdb) {
    throw new Error("LineageOS arşivinden vda.qcow2 ve vdb.qcow2 diskleri henüz APEX'e çıkarılmadı.");
  }
  if (!Array.isArray(guest.qemuArguments) || guest.qemuArguments.length === 0) {
    throw new Error("LineageOS için doğrulanmış QEMU başlatma parametreleri bulunmuyor.");
  }

  const [vdaUrl, vdbUrl] = await Promise.all([
    requireAsset(new URL(guest.files.vda, runtimeRoot), "LineageOS sistem diski vda"),
    requireAsset(new URL(guest.files.vdb, runtimeRoot), "LineageOS veri diski vdb")
  ]);
  const factory = await moduleFactory(prepared.moduleUrl);
  placeholder.hidden = true;

  const qemuModule = await factory({
    canvas,
    arguments: guest.qemuArguments,
    print: (message) => log(message),
    printErr: (message) => log(\`QEMU: \${message}\`),
    locateFile: (filename) => new URL(filename, prepared.moduleUrl).href,
    preRun: (module) => {
      module.FS_createPath("/", "apex", true, true);
      module.FS_createPath("/apex", "firmware", true, true);
      module.FS_createPath("/apex", "guest", true, true);
      module.FS_createDataFile(
        "/apex/firmware",
        "edk2-aarch64-code.fd",
        new Uint8Array(prepared.firmwareBytes),
        true,
        false,
        true
      );
      module.FS_createLazyFile("/apex/guest", "vda.qcow2", vdaUrl.href, true, false);
      module.FS_createLazyFile("/apex/guest", "vdb.qcow2", vdbUrl.href, true, false);
    },
    onAbort: (reason) => log(\`QEMU abort: \${reason}\`)
  });

  log("QEMU başlatıldı; LineageOS açılış çıktısı bekleniyor.");
  return qemuModule;
}

async function autoBoot() {
  log("APEX kendi boot yöneticisini çalıştırdı.");
  setStage("browser", "active");
  setStatus("Tarayıcı kontrol ediliyor", "WebAssembly, paylaşımlı bellek, Worker ve güvenli bağlantı inceleniyor.");
  const browser = inspectBrowser();
  const required = ["secure", "wasm", "worker", "sharedMemory", "isolated", "canvas2d"];
  const missing = required.filter((key) => !browser[key]);
  log(\`Tarayıcı: \${JSON.stringify(browser)}\`);

  if (missing.length) {
    setStage("browser", "bad");
    setStatus("Tarayıcı hazır değil", \`Eksik özellikler: \${missing.join(", ")}. QEMU-WASM için HTTPS ve COOP/COEP izolasyonu gerekiyor.\`, "bad");
    log(\`Gerekli tarayıcı özellikleri eksik: \${missing.join(", ")}\`);
    return;
  }

  setStage("browser", "done");
  setStage("engine", "active");
  let engine;
  let guest;
  try {
    [engine, guest] = await Promise.all([
      readJson("engine-manifest.json"),
      readJson("guest-image-manifest.json")
    ]);
  } catch (error) {
    setStage("engine", "bad");
    setStatus("APEX runtime manifesti bulunamadı", error.message, "bad");
    log(error.message);
    return;
  }

  if (engine.status !== "compiled") {
    setStage("engine", "bad");
    setStatus("QEMU-WASM derlemesi bekleniyor", \`Motorun derleme durumu: \${engine.status}. Otomatik Android açılışı bu aşamada başlatılmadı.\`, "bad");
    log(\`Motor durumu: \${engine.status}\`);
    return;
  }

  let prepared;
  try {
    setStatus("QEMU-WASM motoru test ediliyor", "Motor, worker dosyası ve AArch64 UEFI firmware kontrol ediliyor.");
    prepared = await smokeTestEngine(engine);
    setStage("engine", "done");
  } catch (error) {
    setStage("engine", "bad");
    setStatus("QEMU motor testi başarısız", error instanceof Error ? error.message : String(error), "bad");
    log(error instanceof Error ? error.stack || error.message : String(error));
    return;
  }

  setStage("image", "active");
  if (guest.status !== "ready") {
    setStage("image", "bad");
    setStatus("QEMU motoru hazır · LineageOS diski bekleniyor", "QEMU-WASM ve AArch64 UEFI firmware doğrulandı. Android 15 arşivi henüz vda.qcow2 / vdb.qcow2 disklerine çıkarılıp APEX'e bağlanmadı; bu yüzden misafir sistemi başlatmıyoruz.", "bad");
    log(\`LineageOS imajı: \${guest.source} / \${guest.release} · \${guest.status}\`);
    log("Motorun --version testi başarılı; gerçek Android boot henüz doğrulanmadı.");
    return;
  }

  setStage("image", "done");
  setStage("guest", "active");
  setStatus("LineageOS başlatılıyor", "QEMU-WASM motoru, UEFI ve sanal diskler hazırlanıyor.");
  try {
    await bootGuest(engine, guest, prepared);
    setStage("guest", "done");
    statusChip.dataset.state = "ok";
    statusChip.textContent = "ÇALIŞIYOR";
    statusTitle.textContent = "QEMU başlatıldı";
    bootMessage.textContent = "QEMU guest çalışıyor; Android ana ekranı ayrıca doğrulanmalıdır.";
    log("QEMU guest çalıştırıldı; Android ana ekranı henüz doğrulanmış değildir.");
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
