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
const installPanel = $("#image-install");
const archiveInput = $("#guest-archive");
const chooseImageButton = $("#choose-image");
const downloadImageButton = $("#download-image");
const IMAGE_ARCHIVE_URL = "https://github.com/trfino4-ctrl/Android-tablet/releases/download/apex-lineageos-22.2-arm64/lineageos-22.2-arm64.zip";
const IMAGE_ARCHIVE_BYTES = 959333126;
const installMessage = $("#install-message");
const stages = ["browser", "engine", "image", "guest"];
const lines = [];
const OPFS_DIRECTORY = "apex-lineage-22.2";
const runtimeRoot = new URL("./runtime/", document.baseURI);
let activeEngine = null;
let preparedEngine = null;
let qemuHostWorker = null;
let currentGuest = null;


function describeWorkerError(event) {
  if (event && typeof event === "object") {
    const details = [];
    if (event.message) details.push(String(event.message));
    if (event.filename) details.push("dosya=" + event.filename);
    if (Number.isFinite(event.lineno)) details.push("satır=" + event.lineno);
    if (Number.isFinite(event.colno)) details.push("sütun=" + event.colno);
    if (event.error && event.error.stack) details.push(String(event.error.stack));
    return details.length ? details.join(" | ") : Object.prototype.toString.call(event);
  }
  return String(event);
}

function log(message) {
  const stamp = new Date().toLocaleTimeString("tr-TR", { hour12: false });
  lines.push("[" + stamp + "] " + String(message));
  if (lines.length > 50) lines.shift();
  logNode.textContent = lines.join("\n");
  logCount.textContent = lines.length + " satır";
}

function setStage(name, state) {
  const element = document.querySelector('[data-stage="' + name + '"]');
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

function installStatus(message) {
  if (installMessage) installMessage.textContent = message;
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
    opfs: Boolean(navigator.storage && typeof navigator.storage.getDirectory === "function"),
    serviceWorker: "serviceWorker" in navigator,
    deflateRaw: typeof DecompressionStream === "function"
  };
}

async function ensureServiceWorker() {
  if (!("serviceWorker" in navigator)) throw new Error("Bu tarayıcı APEX disk deposu için Service Worker desteklemiyor.");
  await navigator.serviceWorker.register("./sw.js", { scope: "./" });
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await Promise.race([
      new Promise((resolve) => navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true })),
      new Promise((resolve) => setTimeout(resolve, 4000))
    ]);
  }
  if (!navigator.serviceWorker.controller) {
    throw new Error("APEX yerel disk sunucusu etkinleşmedi. Sayfayı bir kez yenileyip tekrar deneyin.");
  }
}

async function readJson(path) {
  const response = await fetch(new URL(path, runtimeRoot), { cache: "no-store" });
  if (!response.ok) throw new Error(path + " HTTP " + response.status);
  return response.json();
}

async function requireAsset(url, label) {
  const response = await fetch(url, { method: "HEAD", cache: "no-store" });
  if (!response.ok) throw new Error(label + " bulunamadı (HTTP " + response.status + ").");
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

  log("QEMU-WASM ayrı Worker içinde --version testiyle doğrulanıyor.");
  const worker = new Worker(new URL("./runtime/qemu-host-worker.js", document.baseURI));
  const result = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("QEMU smoke testi zaman aşımına uğradı.")), 180000);
    worker.addEventListener("message", (event) => {
      const data = event.data || {};
      if (data.type === "LOG") log(data.message);
      if (data.type === "SMOKE_OK") {
        clearTimeout(timeout);
        resolve(data.version);
      }
      if (data.type === "ERROR") {
        clearTimeout(timeout);
        reject(new Error(data.message));
      }
    });
    worker.addEventListener("error", (event) => {
      clearTimeout(timeout);
      reject(new Error("QEMU test Worker hatası: " + describeWorkerError(event)));
    });
    worker.addEventListener("messageerror", (event) => {
      clearTimeout(timeout);
      reject(new Error("QEMU test Worker mesajı çözümlenemedi: " + describeWorkerError(event)));
    });
    worker.postMessage({ type: "SMOKE_TEST", moduleUrl: moduleUrl.href });
  }).finally(() => worker.terminate());

  log("Motor doğrulandı: " + result);
  return { moduleUrl, wasmUrl, workerUrl, firmwareUrl };
}


const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32Update(crc, bytes) {
  let value = crc;
  for (let i = 0; i < bytes.length; i++) value = crcTable[(value ^ bytes[i]) & 0xff] ^ (value >>> 8);
  return value >>> 0;
}

function safeNumber(bigValue, label) {
  const value = Number(bigValue);
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("ZIP içindeki " + label + " değeri desteklenen aralığın dışında.");
  return value;
}

async function locateZipEntries(file) {
  const tailLength = Math.min(file.size, 65557);
  const tailStart = file.size - tailLength;
  const tail = new DataView(await file.slice(tailStart).arrayBuffer());
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Seçilen dosyada geçerli ZIP son kaydı bulunamadı.");

  let entryCount = tail.getUint16(eocd + 10, true);
  let centralSize = tail.getUint32(eocd + 12, true);
  let centralOffset = tail.getUint32(eocd + 16, true);

  if (entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    const locatorAbsolute = tailStart + eocd - 20;
    const locator = new DataView(await file.slice(locatorAbsolute, locatorAbsolute + 20).arrayBuffer());
    if (locator.getUint32(0, true) !== 0x07064b50) throw new Error("ZIP64 dizin kaydı bulunamadı.");
    const zip64Offset = safeNumber(locator.getBigUint64(8, true), "ZIP64 konumu");
    const zip64 = new DataView(await file.slice(zip64Offset, zip64Offset + 56).arrayBuffer());
    if (zip64.getUint32(0, true) !== 0x06064b50) throw new Error("ZIP64 merkez dizini geçersiz.");
    entryCount = safeNumber(zip64.getBigUint64(32, true), "dosya sayısı");
    centralSize = safeNumber(zip64.getBigUint64(40, true), "dizin boyutu");
    centralOffset = safeNumber(zip64.getBigUint64(48, true), "dizin başlangıcı");
  }

  if (centralSize > 32 * 1024 * 1024) throw new Error("ZIP merkez dizini beklenenden büyük.");
  const centralBuffer = await file.slice(centralOffset, centralOffset + centralSize).arrayBuffer();
  const view = new DataView(centralBuffer);
  const decoder = new TextDecoder("utf-8");
  const found = {};
  let offset = 0;

  for (let i = 0; i < entryCount && offset + 46 <= view.byteLength; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("ZIP merkez dizin kaydı bozuk.");
    const method = view.getUint16(offset + 10, true);
    const crc = view.getUint32(offset + 16, true);
    let compressedSize = view.getUint32(offset + 20, true);
    let uncompressedSize = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    let localOffset = view.getUint32(offset + 42, true);
    const nameStart = offset + 46;
    const extraStart = nameStart + nameLength;
    const entryEnd = extraStart + extraLength + commentLength;
    if (entryEnd > view.byteLength) throw new Error("ZIP dosya kaydı sınır dışına taşıyor.");
    const name = decoder.decode(new Uint8Array(centralBuffer, nameStart, nameLength));
    const extra = new DataView(centralBuffer, extraStart, extraLength);

    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
      let e = 0;
      while (e + 4 <= extra.byteLength) {
        const tag = extra.getUint16(e, true);
        const size = extra.getUint16(e + 2, true);
        if (e + 4 + size > extra.byteLength) break;
        if (tag === 0x0001) {
          let p = e + 4;
          if (uncompressedSize === 0xffffffff) { uncompressedSize = safeNumber(extra.getBigUint64(p, true), "çıkarılmış dosya boyutu"); p += 8; }
          if (compressedSize === 0xffffffff) { compressedSize = safeNumber(extra.getBigUint64(p, true), "sıkıştırılmış dosya boyutu"); p += 8; }
          if (localOffset === 0xffffffff) { localOffset = safeNumber(extra.getBigUint64(p, true), "dosya konumu"); }
          break;
        }
        e += 4 + size;
      }
    }

    const normalized = name.replace(/\\/g, "/");
    if (/\/Data\/vda\.qcow2$/i.test(normalized) || /^vda\.qcow2$/i.test(normalized)) {
      found.vda = { name, method, crc, compressedSize, uncompressedSize, localOffset };
    } else if (/\/Data\/vdb\.qcow2$/i.test(normalized) || /^vdb\.qcow2$/i.test(normalized)) {
      found.vdb = { name, method, crc, compressedSize, uncompressedSize, localOffset };
    } else if (/\/Data\/efi_vars\.fd$/i.test(normalized) || /^efi_vars\.fd$/i.test(normalized)) {
      found.efiVars = { name, method, crc, compressedSize, uncompressedSize, localOffset };
    }
    offset = entryEnd;
  }

  const missing = ["vda", "vdb", "efiVars"].filter((key) => !found[key]);
  if (missing.length) throw new Error("LineageOS ZIP içinde gerekli dosyalar eksik: " + missing.join(", "));
  return found;
}

async function extractZipEntry(file, entry, directory, outputName, progressLabel) {
  if (entry.method !== 0 && entry.method !== 8) throw new Error(outputName + " için desteklenmeyen ZIP sıkıştırma yöntemi: " + entry.method);
  const localHeader = new DataView(await file.slice(entry.localOffset, entry.localOffset + 30).arrayBuffer());
  if (localHeader.getUint32(0, true) !== 0x04034b50) throw new Error(outputName + " yerel ZIP başlığı bozuk.");
  const localNameLength = localHeader.getUint16(26, true);
  const localExtraLength = localHeader.getUint16(28, true);
  const dataStart = entry.localOffset + 30 + localNameLength + localExtraLength;
  const dataEnd = dataStart + entry.compressedSize;
  const compressed = file.slice(dataStart, dataEnd);
  let stream = compressed.stream();
  if (entry.method === 8) {
    try { stream = stream.pipeThrough(new DecompressionStream("deflate-raw")); }
    catch { throw new Error("Bu tarayıcı ZIP deflate-raw açmayı desteklemiyor."); }
  }

  const target = await directory.getFileHandle(outputName, { create: true });
  const writable = await target.createWritable();
  const writer = writable.getWriter();
  const reader = stream.getReader();
  let written = 0;
  let crc = 0xffffffff;

  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      const chunk = result.value;
      written += chunk.byteLength;
      crc = crc32Update(crc, chunk);
      await writer.write(chunk);
      installStatus(progressLabel + ": " + (written / 1048576).toFixed(0) + " / " + (entry.uncompressedSize / 1048576).toFixed(0) + " MB");
    }
    await writer.close();
  } catch (error) {
    try { await writer.abort(); } catch {}
    try { await directory.removeEntry(outputName); } catch {}
    throw error;
  }

  const actualCrc = (crc ^ 0xffffffff) >>> 0;
  if (written !== entry.uncompressedSize || actualCrc !== entry.crc) {
    try { await directory.removeEntry(outputName); } catch {}
    throw new Error(outputName + " doğrulaması başarısız (boyut/CRC32 uyuşmuyor).");
  }
  log(outputName + " çıkarıldı ve ZIP CRC32 kontrolünden geçti.");
}

async function installGuestArchive(file) {
  if (!file || !/\.zip$/i.test(file.name)) throw new Error("LineageOS .zip arşivini seçmelisin.");
  if (!navigator.storage || typeof navigator.storage.getDirectory !== "function") {
    throw new Error("Tarayıcı OPFS özel disk depolamasını desteklemiyor.");
  }
  if (typeof DecompressionStream !== "function") throw new Error("Tarayıcı ZIP açma API'sini desteklemiyor.");

  const directoryEntries = await locateZipEntries(file);
  const needed = directoryEntries.vda.uncompressedSize + directoryEntries.vdb.uncompressedSize + directoryEntries.efiVars.uncompressedSize;
  const estimate = await navigator.storage.estimate();
  const free = (estimate.quota || 0) - (estimate.usage || 0);
  if (estimate.quota && needed * 1.05 > free) {
    throw new Error("Cihazın APEX özel depolama alanı yetersiz. Gerekli yaklaşık " + (needed / 1073741824).toFixed(2) + " GB, boş " + (free / 1073741824).toFixed(2) + " GB.");
  }
  try { await navigator.storage.persist(); } catch {}

  const root = await navigator.storage.getDirectory();
  const directory = await root.getDirectoryHandle(OPFS_DIRECTORY, { create: true });
  installPanel.hidden = true;
  setStage("image", "active");
  setStatus("LineageOS arşivi çıkarılıyor", "Sanal diskler cihazın özel tarayıcı depolamasına akış halinde yazılıyor.");
  log("ZIP arşivi bulundu: vda, vdb ve EFI NVRAM dosyaları çıkarılıyor.");

  await extractZipEntry(file, directoryEntries.vda, directory, "vda.qcow2", "Sistem diski");
  await extractZipEntry(file, directoryEntries.vdb, directory, "vdb.qcow2", "Veri diski");
  await extractZipEntry(file, directoryEntries.efiVars, directory, "efi_vars.fd", "EFI ayarları");
  log("LineageOS sanal diskleri hazır. ZIP kaynak dosyası APEX tarafından saklanmadı.");
  installStatus("Diskler hazır; Android otomatik başlatılıyor.");
}

function qemuGuestArguments() {
  return [
    "-machine", "virt,gic-version=max",
    "-cpu", "max",
    "-smp", "2",
    "-m", "2048",
    "-drive", "if=pflash,unit=0,file=/apex/firmware/edk2-aarch64-code.fd,format=raw,readonly=on",
    "-drive", "if=pflash,unit=1,file=/apex/guest/efi_vars.fd,format=raw",
    "-device", "virtio-blk-pci,drive=vda,bootindex=0",
    "-drive", "file=/apex/guest/vda.qcow2,if=none,id=vda,format=qcow2,discard=unmap,detect-zeroes=unmap,snapshot=on",
    "-device", "virtio-blk-pci,drive=vdb,bootindex=1",
    "-drive", "file=/apex/guest/vdb.qcow2,if=none,id=vdb,format=qcow2,discard=unmap,detect-zeroes=unmap,snapshot=on",
    "-device", "virtio-gpu-pci",
    "-display", "sdl,gl=off",
    "-device", "qemu-xhci,id=usb-bus",
    "-device", "usb-tablet,bus=usb-bus.0",
    "-device", "usb-mouse,bus=usb-bus.0",
    "-device", "usb-kbd,bus=usb-bus.0",
    "-device", "virtio-net-pci,netdev=net0",
    "-netdev", "user,id=net0",
    "-device", "virtio-serial",
    "-device", "virtio-rng-pci"
  ];
}

async function readLocalGuest(guest) {
  if (!navigator.storage || typeof navigator.storage.getDirectory !== "function") return null;
  try {
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle(OPFS_DIRECTORY);
    const [vda, vdb, efiVars] = await Promise.all([
      directory.getFileHandle("vda.qcow2").then((h) => h.getFile()),
      directory.getFileHandle("vdb.qcow2").then((h) => h.getFile()),
      directory.getFileHandle("efi_vars.fd").then((h) => h.getFile())
    ]);
    if (!vda.size || !vdb.size || !efiVars.size) return null;
    return {
      ...guest,
      status: "ready",
      files: { vda: "./guest/vda.qcow2", vdb: "./guest/vdb.qcow2", efiVars: "./guest/efi_vars.fd" },
      qemuArguments: qemuGuestArguments(),
      bootVerified: false
    };
  } catch {
    return null;
  }
}

function persistNvram() {
  if (!qemuHostWorker) return;
  qemuHostWorker.postMessage({ type: "SAVE_NVRAM" });
}


async function bootGuest(engine, guest, prepared) {
  if (!guest.files || !guest.files.vda || !guest.files.vdb || !guest.files.efiVars) {
    throw new Error("LineageOS sistem/veri diskleri veya EFI değişken diski bulunamadı.");
  }
  if (typeof canvas.transferControlToOffscreen !== "function") {
    throw new Error("Bu tarayıcı OffscreenCanvas desteklemiyor; QEMU ana iş parçacığını kilitlemeden çalıştıramıyor.");
  }
  const vdaUrl = new URL(guest.files.vda, runtimeRoot);
  const vdbUrl = new URL(guest.files.vdb, runtimeRoot);
  const efiVarsUrl = new URL(guest.files.efiVars, runtimeRoot);
  await Promise.all([
    requireAsset(vdaUrl, "LineageOS sistem diski"),
    requireAsset(vdbUrl, "LineageOS veri diski"),
    requireAsset(efiVarsUrl, "EFI değişken diski")
  ]);

  const offscreen = canvas.transferControlToOffscreen();
  qemuHostWorker = new Worker(new URL("./runtime/qemu-host-worker.js", document.baseURI));
  qemuHostWorker.addEventListener("message", (event) => {
    const data = event.data || {};
    if (data.type === "LOG") log(data.message);
    if (data.type === "NVRAM_SAVED") log("EFI değişkenleri OPFS'ye kaydedildi.");
    if (data.type === "ERROR") {
      log("QEMU Worker hatası: " + data.message);
      setStage("guest", "bad");
      setStatus("QEMU guest hatası", data.message, "bad");
    }
  });
  qemuHostWorker.addEventListener("error", (event) => {
    const detail = describeWorkerError(event);
    log("QEMU Worker: " + detail);
    setStage("guest", "bad");
    setStatus("QEMU Worker başlatılamadı", detail, "bad");
  });
  qemuHostWorker.addEventListener("messageerror", (event) => {
    const detail = describeWorkerError(event);
    log("QEMU Worker mesaj hatası: " + detail);
    setStage("guest", "bad");
    setStatus("QEMU Worker mesaj hatası", detail, "bad");
  });
  placeholder.hidden = true;
  log("QEMU ayrı Worker içinde başlatılıyor; sanal diskler aralık istekleriyle okunacak.");

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("QEMU guest başlatma mesajı zaman aşımına uğradı.")), 120000);
    const onMessage = (event) => {
      const data = event.data || {};
      if (data.type === "STARTED") {
        clearTimeout(timeout);
        qemuHostWorker.removeEventListener("message", onMessage);
        resolve();
      }
      if (data.type === "ERROR") {
        clearTimeout(timeout);
        qemuHostWorker.removeEventListener("message", onMessage);
        reject(new Error(data.message));
      }
    };
    qemuHostWorker.addEventListener("message", onMessage);
    qemuHostWorker.postMessage({
      type: "BOOT",
      moduleUrl: prepared.moduleUrl.href,
      firmwareUrl: prepared.firmwareUrl.href,
      vdaUrl: vdaUrl.href,
      vdbUrl: vdbUrl.href,
      efiVarsUrl: efiVarsUrl.href,
      qemuArguments: guest.qemuArguments,
      canvas: offscreen
    }, [offscreen]);
  });

  window.addEventListener("pagehide", persistNvram, { once: true });
  log("QEMU guest işlemi başlatıldı; Android açılış mesajları bekleniyor.");
}


async function showImageInstall() {
  installPanel.hidden = false;
  setStage("image", "bad");
  setStatus("QEMU motoru hazır · LineageOS arşivi gerekli", "Resmi LineageOS sanal makine ZIP dosyası ilk kurulumda bir kez seçilmeli. Sonraki açılışlarda diskler otomatik bulunur.", "bad");
  installStatus("İndirdiğin UTM-VM-lineage-22.2 ARM64 ZIP dosyasını seç.");
}

async function startGuestFromStorage(guest) {
  currentGuest = guest;
  installPanel.hidden = true;
  setStage("image", "done");
  setStage("guest", "active");
  setStatus("LineageOS 22.2 başlatılıyor", "QEMU-WASM, UEFI ve yerel sanal diskler hazırlanıyor.");
  try {
    await bootGuest(activeEngine, guest, preparedEngine);
    setStage("guest", "active");
    statusChip.dataset.state = "working";
    statusChip.textContent = "BOOT SÜRÜYOR";
    statusTitle.textContent = "QEMU guest başlatıldı";
    bootMessage.textContent = "QEMU ana işlemi başladı. Android çekirdeğinin ve ana ekranının açıldığı henüz doğrulanmadı.";
  } catch (error) {
    setStage("guest", "bad");
    setStatus("Android boot sırasında hata", error instanceof Error ? error.message : String(error), "bad");
    log(error instanceof Error ? error.stack || error.message : String(error));
  }
}


async function downloadAndInstallGuest() {
  if (!navigator.storage || typeof navigator.storage.getDirectory !== "function") {
    throw new Error("Tarayıcı OPFS özel disk depolamasını desteklemiyor.");
  }
  if (typeof DecompressionStream !== "function") {
    throw new Error("Tarayıcı ZIP açma API'sini desteklemiyor.");
  }

  const root = await navigator.storage.getDirectory();
  const tempName = "lineage-22.2-arm64-download.zip";
  let completed = false;
  installPanel.hidden = false;
  setStage("image", "active");
  setStatus("LineageOS imajı indiriliyor", "Yaklaşık 959 MB dosya doğrudan cihazın yerel depolamasına aktarılıyor.");
  installStatus("Bağlantı kuruluyor…");

  try {
    const estimate = await navigator.storage.estimate();
    const free = (estimate.quota || 0) - (estimate.usage || 0);
    if (estimate.quota && IMAGE_ARCHIVE_BYTES * 1.1 > free) {
      throw new Error("İmajı indirmek için cihazın tarayıcı depolamasında yeterli boş alan yok. Gerekli indirme alanı yaklaşık 1 GB.");
    }

    const response = await fetch(IMAGE_ARCHIVE_URL, { mode: "cors", cache: "no-store" });
    if (!response.ok) throw new Error("LineageOS indirme sunucusu HTTP " + response.status + " yanıtı verdi.");
    if (!response.body || typeof response.body.getReader !== "function") {
      throw new Error("Tarayıcı indirme akışını desteklemiyor; ZIP dosyasını bağlantıdan indirip elle seçebilirsin.");
    }

    const expected = Number(response.headers.get("content-length")) || IMAGE_ARCHIVE_BYTES;
    const handle = await root.getFileHandle(tempName, { create: true });
    const writable = await handle.createWritable();
    const reader = response.body.getReader();
    let received = 0;

    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        received += part.value.byteLength;
        await writable.write(part.value);
        installStatus("İmaj indiriliyor: " + (received / 1048576).toFixed(0) + " / " + (expected / 1048576).toFixed(0) + " MB");
      }
      await writable.close();
    } catch (error) {
      try { await writable.abort(); } catch {}
      throw error;
    }

    if (received !== IMAGE_ARCHIVE_BYTES) {
      throw new Error("İndirilen ZIP boyutu doğrulanamadı. Beklenen " + IMAGE_ARCHIVE_BYTES + " bayt, alınan " + received + " bayt.");
    }

    const archive = await handle.getFile();
    log("LineageOS arşivi indirildi (" + received + " bayt); ZIP içeriği doğrulanıyor.");
    await installGuestArchive(archive);
    const guest = await readLocalGuest(activeEngine);
    if (!guest) throw new Error("Çıkarılan sanal diskler OPFS içinde doğrulanamadı.");
    completed = true;
    await startGuestFromStorage(guest);
  } finally {
    try { await root.removeEntry(tempName); } catch {}
    if (!completed) installPanel.hidden = false;
    if (downloadImageButton) downloadImageButton.disabled = false;
    if (chooseImageButton) chooseImageButton.disabled = false;
  }
}

async function onArchiveSelected() {
  const file = archiveInput.files && archiveInput.files[0];
  if (!file) return;
  if (chooseImageButton) chooseImageButton.disabled = true;
  try {
    await installGuestArchive(file);
    const guest = await readLocalGuest(activeEngine);
    if (!guest) throw new Error("Çıkarılan sanal diskler OPFS içinde doğrulanamadı.");
    await startGuestFromStorage(guest);
  } catch (error) {
    installPanel.hidden = false;
    installStatus(error instanceof Error ? error.message : String(error));
    setStatus("LineageOS ilk kurulum hatası", error instanceof Error ? error.message : String(error), "bad");
    log(error instanceof Error ? error.stack || error.message : String(error));
  } finally {
    if (chooseImageButton) chooseImageButton.disabled = false;
    archiveInput.value = "";
  }
}

async function autoBoot() {
  log("APEX kendi boot yöneticisini çalıştırdı.");
  try {
    await ensureServiceWorker();
    log("APEX yerel disk sunucusu aktif.");
  } catch (error) {
    setStage("browser", "bad");
    setStatus("APEX yerel depolaması başlatılamadı", error.message, "bad");
    log(error.message);
    return;
  }

  setStage("browser", "active");
  setStatus("Tarayıcı kontrol ediliyor", "WebAssembly, paylaşımlı bellek, Worker ve OPFS depolaması inceleniyor.");
  const browser = inspectBrowser();
  const required = ["secure", "wasm", "worker", "sharedMemory", "isolated", "canvas2d", "opfs", "deflateRaw"];
  const missing = required.filter((key) => !browser[key]);
  log("Tarayıcı: " + JSON.stringify(browser));
  if (missing.length) {
    setStage("browser", "bad");
    setStatus("Tarayıcı hazır değil", "Eksik özellikler: " + missing.join(", ") + ". QEMU-WASM için HTTPS ve COOP/COEP izolasyonu gerekiyor.", "bad");
    log("Gerekli tarayıcı özellikleri eksik: " + missing.join(", "));
    return;
  }

  setStage("browser", "done");
  setStage("engine", "active");
  let engine;
  let guest;
  try {
    [engine, guest] = await Promise.all([readJson("engine-manifest.json"), readJson("guest-image-manifest.json")]);
  } catch (error) {
    setStage("engine", "bad");
    setStatus("APEX runtime manifesti bulunamadı", error.message, "bad");
    log(error.message);
    return;
  }

  if (engine.status !== "compiled") {
    log("Manifest durum etiketi: " + engine.status + " · dosya kontrolleri gerçek paketi doğrulayacak.");
  }

  try {
    setStatus("QEMU-WASM motoru test ediliyor", "Motor, pthread worker dosyası ve AArch64 UEFI firmware kontrol ediliyor.");
    preparedEngine = await smokeTestEngine(engine);
    activeEngine = engine;
    setStage("engine", "done");
  } catch (error) {
    setStage("engine", "bad");
    setStatus("QEMU motor testi başarısız", error instanceof Error ? error.message : String(error), "bad");
    log(error instanceof Error ? error.stack || error.message : String(error));
    return;
  }

  const storedGuest = await readLocalGuest(guest);
  if (!storedGuest) {
    installPanel.hidden = false;
    setStage("image", "active");
    setStatus("LineageOS imajı otomatik hazırlanıyor", "APEX, imajı GitHub deposundan indirip yerel sanal disklere kuruyor.");
    installStatus("İlk açılış: yaklaşık 959 MB imaj indiriliyor…");
    try {
      await downloadAndInstallGuest();
    } catch (error) {
      await showImageInstall();
      installStatus((error instanceof Error ? error.message : String(error)) + " Otomatik indirme tamamlanamadı; ZIP'i elle seçebilirsin.");
      setStatus("LineageOS otomatik kurulamadı", error instanceof Error ? error.message : String(error), "bad");
      log(error instanceof Error ? error.stack || error.message : String(error));
    }
    return;
  }
  await startGuestFromStorage(storedGuest);
}

if (chooseImageButton) chooseImageButton.addEventListener("click", () => archiveInput.click());
if (downloadImageButton) downloadImageButton.addEventListener("click", async () => {
  downloadImageButton.disabled = true;
  if (chooseImageButton) chooseImageButton.disabled = true;
  try { await downloadAndInstallGuest(); }
  catch (error) {
    installPanel.hidden = false;
    installStatus((error instanceof Error ? error.message : String(error)) + " İstersen ZIP bağlantısını kullanıp dosyayı elle seçebilirsin.");
    setStatus("LineageOS imajı indirilemedi", error instanceof Error ? error.message : String(error), "bad");
    log(error instanceof Error ? error.stack || error.message : String(error));
  } finally {
    if (downloadImageButton) downloadImageButton.disabled = false;
    if (chooseImageButton) chooseImageButton.disabled = false;
  }
});
if (archiveInput) archiveInput.addEventListener("change", () => { void onArchiveSelected(); });
document.addEventListener("DOMContentLoaded", () => {
  autoBoot().catch((error) => {
    setStatus("APEX boot yöneticisi hata verdi", error instanceof Error ? error.message : String(error), "bad");
    log(error instanceof Error ? error.stack || error.message : String(error));
  });
}, { once: true });
