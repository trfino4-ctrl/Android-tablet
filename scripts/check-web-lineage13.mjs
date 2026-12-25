import { readFile, access } from "node:fs/promises";
import { constants } from "node:fs";

const requiredFiles = [
  "web-lineage13/index.html",
  "web-lineage13/styles.css",
  "web-lineage13/app.js",
  "web-lineage13/manifest.webmanifest",
  "web-lineage13/sw.js",
  "web-lineage13/_headers",
  "docs/WEB-LINEAGE13-MOBILE.md",
  "config/web-lineage20-arm64.json"
];

for (const file of requiredFiles) {
  await access(file, constants.R_OK);
}

const config = JSON.parse(await readFile("config/web-lineage20-arm64.json", "utf8"));
const manifest = JSON.parse(await readFile("web-lineage13/manifest.webmanifest", "utf8"));
const html = await readFile("web-lineage13/index.html", "utf8");
const app = await readFile("web-lineage13/app.js", "utf8");
const headers = await readFile("web-lineage13/_headers", "utf8");

const failures = [];
if (config.android_release !== "13" || config.android_api !== 33 || config.lineage_branch !== "lineage-20.0") {
  failures.push("Android 13 / LineageOS 20 target drifted.");
}
if (config.architecture !== "arm64-v8a") failures.push("The browser-phone product must be ARM64.");
if (config.runtime.commit !== "fbafdc73edce3e2dd0b4dff326f1ee7b316bd3d9") failures.push("WasmDroid engine pin changed unexpectedly.");
if (config.runtime.engine_commit !== "840b9b3eadbcfba1fc50b5e8294ffa3d03878dac") failures.push("Unkernel engine pin changed unexpectedly.");
if (config.status.lineageos20_guest_image_built !== false) failures.push("Do not mark the Android 13 image as built before it exists.");
if (manifest.name !== "APEX Web LineageOS 20") failures.push("PWA manifest name mismatch.");
if (!html.includes('id="boot-button"') || !html.includes("Android 13 imajı hazırlanıyor")) failures.push("The mobile boot status must be visible.");
if (!html.includes('id="probe-button"')) failures.push("The browser diagnostics action is missing.");
if (!app.includes("WebAssembly.Suspending") || !app.toLowerCase().includes("webgl2")) failures.push("JSPI/WebGL2 diagnostics are missing.");
if (!headers.includes("Cross-Origin-Opener-Policy: same-origin") || !headers.includes("Cross-Origin-Embedder-Policy: require-corp")) {
  failures.push("COOP/COEP headers are required for shared-memory workers.");
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("APEX Web LineageOS 20 mobile shell checks passed.");
console.log("Verified target: Android 13 / LineageOS 20.0 / ARM64.");
console.log("Android guest image: not built yet (correctly locked).");
