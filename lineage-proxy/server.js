import http from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const PORT = Number(process.env.PORT || 10000);
const IMAGE_URL = "https://github.com/trfino4-ctrl/Android-tablet/releases/download/apex-lineageos-22.2-arm64/lineageos-22.2-arm64.zip";
const ALLOWED_ORIGIN = "https://apex-web-android15.onrender.com";

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range, Content-Type",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, ETag",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  const cors = corsHeaders(origin);
  for (const [key, value] of Object.entries(cors)) res.setHeader(key, value);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname === "/healthz") {
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ ok: true, service: "apex-lineage-image-proxy" }));
    return;
  }

  if (url.pathname !== "/lineageos.zip" || !["GET", "HEAD"].includes(req.method || "")) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  try {
    const headers = new Headers();
    if (req.headers.range) headers.set("Range", req.headers.range);
    if (req.headers["if-range"]) headers.set("If-Range", String(req.headers["if-range"]));

    const upstream = await fetch(IMAGE_URL, {
      method: req.method,
      headers,
      redirect: "follow",
      cache: "no-store"
    });

    if (!upstream.ok && upstream.status !== 206 && upstream.status !== 416) {
      const body = await upstream.text().catch(() => "");
      res.writeHead(upstream.status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      res.end("Upstream image fetch failed: HTTP " + upstream.status + (body ? " " + body.slice(0, 300) : ""));
      return;
    }

    const outgoing = {
      ...cors,
      "Content-Type": upstream.headers.get("content-type") || "application/zip",
      "Cache-Control": "public, max-age=3600",
      "Accept-Ranges": upstream.headers.get("accept-ranges") || "bytes"
    };
    for (const header of ["content-length", "content-range", "etag", "last-modified"]) {
      const value = upstream.headers.get(header);
      if (value) outgoing[header.replace(/(^|-)([a-z])/g, (_, sep, ch) => (sep ? "-" : "") + ch.toUpperCase())] = value;
    }

    res.writeHead(upstream.status, outgoing);
    if (req.method === "HEAD" || !upstream.body) {
      res.end();
      return;
    }
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (error) {
    if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...cors });
      res.end("Image proxy error: " + (error instanceof Error ? error.message : String(error)));
    } else {
      res.destroy(error instanceof Error ? error : undefined);
    }
  }
});

server.requestTimeout = 0;
server.timeout = 0;
server.keepAliveTimeout = 75000;
server.listen(PORT, "0.0.0.0", () => {
  console.log("APEX LineageOS image proxy listening on " + PORT);
});
