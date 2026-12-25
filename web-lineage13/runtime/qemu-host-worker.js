let qemuModule = null;
let nvramTimer = null;
let saving = false;

function emit(type, payload = {}) {
  self.postMessage({ type, ...payload });
}

function emitLog(message) {
  emit("LOG", { message: String(message) });
}

function describeError(error) {
  if (error && typeof error === "object") {
    const parts = [];
    if (error.name) parts.push(String(error.name));
    if (error.message) parts.push(String(error.message));
    if (error.filename) parts.push("file=" + error.filename);
    if (Number.isFinite(error.lineno)) parts.push("line=" + error.lineno);
    if (Number.isFinite(error.colno)) parts.push("column=" + error.colno);
    if (error.error && error.error.stack) parts.push(String(error.error.stack));
    else if (error.stack) parts.push(String(error.stack));
    return parts.length ? parts.join(" | ") : Object.prototype.toString.call(error);
  }
  return String(error);
}

self.addEventListener("error", (event) => {
  emit("ERROR", { message: "QEMU worker uncaught error: " + describeError(event) });
});
self.addEventListener("unhandledrejection", (event) => {
  emit("ERROR", { message: "QEMU worker rejected promise: " + describeError(event.reason) });
});

async function createFactory(moduleUrl) {
  const namespace = await import(moduleUrl);
  const factory = namespace.default || namespace;
  if (typeof factory !== "function") throw new Error("QEMU-WASM module factory is invalid.");
  return factory;
}

async function smokeTest(moduleUrl) {
  const factory = await createFactory(moduleUrl);
  emitLog("QEMU-WASM: JavaScript modülü yüklendi; WebAssembly çalışma zamanı başlatılıyor.");

  await new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      if (error) reject(error);
      else resolve();
    };

    const startup = factory({
      mainScriptUrlOrBlob: moduleUrl.href,
      noInitialRun: true,
      print: (message) => emitLog("QEMU: " + message),
      printErr: (message) => emitLog("QEMU: " + message),
      locateFile: (filename) => new URL(filename, moduleUrl).href,
      onRuntimeInitialized: () => {
        emitLog("QEMU-WASM WebAssembly runtime initialized.");
        finish();
      },
      onAbort: (reason) => finish(new Error("QEMU-WASM abort: " + String(reason)))
    });

    Promise.resolve(startup).then(() => {
      emitLog("QEMU-WASM module factory resolved.");
      // Some Emscripten builds resolve the factory before the runtime callback.
      // Treat the resolved factory as a valid startup only if no abort occurred.
      finish();
    }).catch((error) => finish(error instanceof Error ? error : new Error(String(error))));
  });

  emit("SMOKE_OK", { version: "QEMU-WASM runtime initialized" });
  setTimeout(() => self.close(), 50);
}

async function saveNvram() {
  if (!qemuModule?.FS || saving) return;
  saving = true;
  try {
    const bytes = qemuModule.FS.readFile("/apex/guest/efi_vars.fd");
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle("apex-lineage-22.2", { create: true });
    const handle = await directory.getFileHandle("efi_vars.fd", { create: true });
    const writable = await handle.createWritable();
    await writable.write(bytes);
    await writable.close();
    emit("NVRAM_SAVED");
  } catch (error) {
    emitLog("EFI NVRAM save failed: " + (error?.message || error));
  } finally {
    saving = false;
  }
}

async function boot(data) {
  if (typeof XMLHttpRequest !== "function") {
    throw new Error("The QEMU host worker does not provide XMLHttpRequest for lazy disk access.");
  }
  if (typeof OffscreenCanvas !== "function" || !(data.canvas instanceof OffscreenCanvas)) {
    throw new Error("OffscreenCanvas was not transferred to the QEMU worker.");
  }

  const [firmwareResponse, efiResponse] = await Promise.all([
    fetch(data.firmwareUrl, { cache: "force-cache" }),
    fetch(data.efiVarsUrl, { cache: "no-store" })
  ]);
  if (!firmwareResponse.ok) throw new Error("AArch64 UEFI firmware download failed: HTTP " + firmwareResponse.status);
  if (!efiResponse.ok) throw new Error("EFI NVRAM download failed: HTTP " + efiResponse.status);

  const firmwareBytes = new Uint8Array(await firmwareResponse.arrayBuffer());
  const efiVarsBytes = new Uint8Array(await efiResponse.arrayBuffer());
  if (firmwareBytes.byteLength < 1024 * 1024 || efiVarsBytes.byteLength < 4096) {
    throw new Error("UEFI firmware or EFI variables file is empty or truncated.");
  }

  const factory = await createFactory(data.moduleUrl);
  emitLog("QEMU host worker: preparing UEFI and read-only base disks.");
  qemuModule = await factory({
    mainScriptUrlOrBlob: data.moduleUrl,
    canvas: data.canvas,
    arguments: data.qemuArguments,
    // GLib/QEMU otherwise defaults to /var/tmp, which is not guaranteed in Emscripten FS.
    // Force all temporary-file consumers to the writable /tmp directory.
    ENV: { TMPDIR: "/tmp", TMP: "/tmp", TEMP: "/tmp" },
    print: (message) => emitLog(message),
    printErr: (message) => emitLog("QEMU: " + message),
    locateFile: (filename) => new URL(filename, data.moduleUrl).href,
    onAbort: (reason) => emit("ERROR", { message: "QEMU aborted: " + String(reason) }),
    onExit: (status) => emit("GUEST_EXIT", { status: Number(status) }),
    preRun: (module) => {
      // QEMU creates temporary copy-on-write overlays under /var/tmp when snapshot=on.
      // Emscripten does not guarantee this directory exists in its virtual filesystem.
      module.FS_createPath("/", "var", true, true);
      module.FS_createPath("/var", "tmp", true, true);
      module.FS_createPath("/", "tmp", true, true);
      module.ENV = module.ENV || {};
      module.ENV.TMPDIR = "/tmp";
      module.ENV.TMP = "/tmp";
      module.ENV.TEMP = "/tmp";
      module.FS_createPath("/", "apex", true, true);
      module.FS_createPath("/apex", "firmware", true, true);
      module.FS_createPath("/apex", "guest", true, true);

      module.FS_createDataFile(
        "/apex/firmware",
        "edk2-aarch64-code.fd",
        firmwareBytes,
        true,
        false,
        true
      );
      module.FS_createDataFile(
        "/apex/guest",
        "efi_vars.fd",
        efiVarsBytes,
        true,
        true,
        true
      );

      // FS_createLazyFile uses synchronous Range XHR. Disk images stay on OPFS
      // and are fetched in chunks as QEMU reads them. vda may be raw .img or qcow2.
      const vdaFileName = data.vdaFileName === "vda.img" ? "vda.img" : "vda.qcow2";
      module.FS_createLazyFile("/apex/guest", vdaFileName, data.vdaUrl, true, false);
      module.FS_createLazyFile("/apex/guest", "vdb.qcow2", data.vdbUrl, true, false);
      emitLog("Guest disks mounted as lazy byte-range files.");
    }
  });

  emit("STARTED");
  emitLog("QEMU guest main process has started. Android boot is not yet confirmed.");
  if (nvramTimer) clearInterval(nvramTimer);
  nvramTimer = setInterval(() => { void saveNvram(); }, 20000);
  self.addEventListener("pagehide", () => { void saveNvram(); }, { once: true });
}

self.addEventListener("message", async (event) => {
  const data = event.data || {};
  try {
    if (data.type === "SMOKE_TEST") {
      await smokeTest(data.moduleUrl);
    } else if (data.type === "BOOT") {
      await boot(data);
    } else if (data.type === "SAVE_NVRAM") {
      await saveNvram();
    } else if (data.type === "STOP") {
      await saveNvram();
      if (nvramTimer) clearInterval(nvramTimer);
      qemuModule?.PThread?.terminateAllThreads?.();
      self.close();
    }
  } catch (error) {
    emit("ERROR", { message: describeError(error) });
  }
});
