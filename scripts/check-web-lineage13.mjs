import { readFile, access } from "node:fs/promises";
import { constants } from "node:fs";

const requiredFiles = [
  "web-lineage13/index.html",
  "web-lineage13/styles.css",
  "web-lineage13/app.js",
  "web-lineage13/manifest.webmanifest",
  "web-lineage13/sw.js",
  "web-lineage13/runtime/qemu-host-worker.js",
  "web-lineage13/runtime/engine-manifest.json",
  "web-lineage13/runtime/guest-image-manifest.json",
  "config/web-lineage20-arm64.json",
  "docs/WEB-LINEAGE13-MOBILE.md",
  "docs/APEX-WEB-ENGINE-LICENSES.md",
  "scripts/build-qemu-wasm-arm64.sh",
  "render.yaml"
];

for (const file of requiredFiles) await access(file, constants.R_OK);

const config = JSON.parse(await readFile("config/web-lineage20-arm64.json", "utf8"));
const engine = JSON.parse(await readFile("web-lineage13/runtime/engine-manifest.json", "utf8"));
const guest = JSON.parse(await readFile("web-lineage13/runtime/guest-image-manifest.json", "utf8"));
const manifest = JSON.parse(await readFile("web-lineage13/manifest.webmanifest", "utf8"));
const html = await readFile("web-lineage13/index.html", "utf8");
const app = await readFile("web-lineage13/app.js", "utf8");
const render = await readFile("render.yaml", "utf8");
const failures = [];

if (config.android_release !== "15" || config.android_api !== 35 || config.lineage_branch !== "lineage-22.2") failures.push("Android 15 / LineageOS 22.2 target mismatch.");
if (config.architecture !== "arm64-v8a") failures.push("Guest architecture must be ARM64.");
if (config.boot.mode !== "automatic_on_page_load" || config.boot.same_page !== true || config.boot.external_redirect !== false) failures.push("Automatic same-page boot policy mismatch.");
if (config.runtime.provider !== "ktock/qemu-wasm" || config.runtime.target !== "aarch64-softmmu") failures.push("Pinned QEMU-WASM AArch64 engine mismatch.");
if (config.runtime.commit !== "0ef7b4e2814b231705d8371dd7997f5b72e70baf" || engine.commit !== config.runtime.commit) failures.push("QEMU-WASM source pin mismatch.");
if (config.status.qemu_wasm_build_verified !== true || config.status.lineageos_boot_verified !== false) failures.push("Engine build must be verified; Android guest boot must remain unverified until tested.");
if (guest.lineageVersion !== "22.2" || guest.androidRelease !== "15" || guest.status === "ready") failures.push("LineageOS image must remain a candidate until integrated and tested.");
if (manifest.name !== "APEX LineageOS 22.2") failures.push("PWA identity mismatch.");
if (!html.includes('id="guest-display"') || !html.includes('id="boot-log"')) failures.push("APEX display or boot log is missing.");
if (!app.includes('document.addEventListener("DOMContentLoaded"') || !app.includes("autoBoot()")) failures.push("Boot manager must run automatically on page load.");
if (!app.includes('qemu-host-worker.js') || !app.includes("transferControlToOffscreen") || !app.includes("OPFS_DIRECTORY")) failures.push("APEX dedicated QEMU host worker or persistent guest image storage is missing.");
if (/wasmdroid|unkernel|(?:window\.)?location\.(?:href|assign|replace)\s*=|window\.open\s*\(/i.test(html + app)) failures.push("A third-party runtime redirect or old engine reference remains.");
if (/<iframe\b/i.test(html)) failures.push("The APEX page must not embed another website.");
if (/id=["']boot-button["']|id=["']probe-button["']/i.test(html)) failures.push("Manual boot or old diagnostic button remains.");
for (const header of ["Cross-Origin-Opener-Policy", "Cross-Origin-Embedder-Policy", "Cross-Origin-Resource-Policy"]) {
  if (!render.includes(header)) failures.push(`Render is missing required ${header} response header.`);
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("APEX web shell checks passed.");
console.log("Automatic same-page boot manager is present.");
console.log("Render COOP/COEP/CORP headers are declared in render.yaml.");
console.log("Engine: pinned QEMU-WASM AArch64 source; CI build verified.");
console.log("Guest: LineageOS 22.2 candidate; not integrated or boot-tested.");
