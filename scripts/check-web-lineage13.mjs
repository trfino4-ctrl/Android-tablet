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
  "docs/MOBILE-GAME-COMPATIBILITY.md",
  "config/web-lineage20-arm64.json"
];
for (const file of requiredFiles) await access(file, constants.R_OK);

const config = JSON.parse(await readFile("config/web-lineage20-arm64.json", "utf8"));
const manifest = JSON.parse(await readFile("web-lineage13/manifest.webmanifest", "utf8"));
const html = await readFile("web-lineage13/index.html", "utf8");
const app = await readFile("web-lineage13/app.js", "utf8");
const headers = await readFile("web-lineage13/_headers", "utf8");

const failures = [];
if (config.android_release !== "15" || config.android_api !== 35 || config.lineage_branch !== "lineage-22.2") failures.push("Android 15 / LineageOS 22.2 target mismatch.");
if (config.architecture !== "arm64-v8a") failures.push("Android guest architecture must be ARM64.");
if (config.runtime.provider !== "Aditya1404Sal/wasmdroid" || config.runtime.release !== "v12.0.0") failures.push("WasmDroid Android 15 runtime release mismatch.");
if (config.runtime.engine !== "unkernel" || config.runtime.engine_branch !== "wasmdroid/v3" || config.runtime.arm64_jit !== true) failures.push("ARM64 JIT engine configuration mismatch.");
if (config.status.apex_self_hosted_runtime !== false || config.status.browser_boot_verified_on_user_device !== false) failures.push("Do not claim APEX hosting or device boot verification prematurely.");
if (manifest.name !== "APEX Web Android 15") failures.push("PWA manifest name mismatch.");
if (!html.includes('id="boot-button"') || !html.includes("https://wasmdroid.dev/")) failures.push("Android 15 runtime launch link is missing.");
if (!html.includes('id="probe-button"')) failures.push("The browser diagnostics action is missing.");
if (!app.includes("WebAssembly?.Suspending") || !app.toLowerCase().includes("webgl2")) failures.push("JSPI/WebGL2 diagnostics are missing.");
if (!headers.includes("Cross-Origin-Opener-Policy: same-origin") || !headers.includes("Cross-Origin-Embedder-Policy: require-corp")) failures.push("COOP/COEP headers are required for shared-memory workers.");
if (html.includes("Android 13") || html.includes("LineageOS 20") || app.includes("Android 13")) failures.push("Obsolete Android 13 labels remain in the active browser shell.");
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log("APEX mobile shell checks passed.");
console.log("Target: Android 15 / LineageOS 22.2 / ARM64.");
console.log("Runtime: WasmDroid v12 with Unkernel ARM64 JIT and WebGL2.");
console.log("APEX self-hosting and user-device boot remain unverified and are correctly marked as such.");
