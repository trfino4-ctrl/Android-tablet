const CACHE_NAME = "apex-lineageos-22-2-shell-v25";
const SHELL_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js?build=25",
  "./runtime/qemu-host-worker.js?build=25",
  "./manifest.webmanifest",
  "./runtime/engine-manifest.json",
  "./runtime/guest-image-manifest.json"
];
const OPFS_DIRECTORY = "apex-lineage-22.2";

async function serveGuestAsset(request, url) {
  const filename = url.pathname.endsWith("/vda.img") ? "vda.img"
    : url.pathname.endsWith("/vda.qcow2") ? "vda.qcow2"
    : url.pathname.endsWith("/vdb.qcow2") ? "vdb.qcow2"
    : url.pathname.endsWith("/efi_vars.fd") ? "efi_vars.fd" : null;
  if (!filename) return null;

  const root = await self.navigator.storage.getDirectory();
  const directory = await root.getDirectoryHandle(OPFS_DIRECTORY);
  const handle = await directory.getFileHandle(filename);
  const file = await handle.getFile();
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
    "Content-Type": "application/octet-stream",
    "Content-Length": String(file.size),
    "Last-Modified": new Date(file.lastModified).toUTCString()
  });

  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  const range = request.headers.get("Range");
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + file.size } });
    let start = match[1] ? Number(match[1]) : 0;
    let end = match[2] ? Number(match[2]) : file.size - 1;
    if (!match[1] && match[2]) {
      const suffix = Number(match[2]);
      start = Math.max(0, file.size - suffix);
      end = file.size - 1;
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= file.size || end < start) {
      return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + file.size } });
    }
    end = Math.min(end, file.size - 1);
    headers.set("Content-Length", String(end - start + 1));
    headers.set("Content-Range", "bytes " + start + "-" + end + "/" + file.size);
    return new Response(file.slice(start, end + 1), { status: 206, headers });
  }
  return new Response(file, { status: 200, headers });
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith("apex-") && key !== CACHE_NAME).map((key) => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if ((request.method === "GET" || request.method === "HEAD") && url.pathname.includes("/runtime/guest/")) {
    event.respondWith(
      serveGuestAsset(request, url).then((response) => response || fetch(request)).catch(() =>
        new Response("APEX guest disk is not installed.", { status: 404, headers: { "Content-Type": "text/plain" } })
      )
    );
    return;
  }

  if (request.method !== "GET") return;

  // Always prefer the published shell over an older offline cache. This prevents
  // a stale app.js/worker from silently booting with obsolete QEMU arguments.
  const shellPaths = new Set(["/", "/index.html", "/app.js", "/styles.css", "/runtime/qemu-host-worker.js"]);
  if (request.mode === "navigate" || shellPaths.has(url.pathname)) {
    event.respondWith(
      fetch(request, { cache: "no-store" }).then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response("APEX shell asset is unavailable while offline.", {
          status: 503,
          headers: { "Content-Type": "text/plain" }
        });
      })
    );
    return;
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
});
