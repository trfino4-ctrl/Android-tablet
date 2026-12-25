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
  "config/web-lineage20-arm64.json",
  "scripts/build-lineage20-guest.sh",
  ".github/workflows/build-lineage20-guest.yml"
];
for (const file of requiredFiles) await access(file, constants.R_OK);

const config = JSON.parse(await readFile("config/web-lineage20-arm64.json", "utf8"));
const manifest = JSON.parse(await readFile("web-lineage13/manifest.webmanifest", "utf8"));
const html = await readFile("web-lineage13/index.html", "utf8");
const app = await readFile("web-lineage13/app.js", "utf8");
const headers = await readFile("web-lineage13/_headers", "utf8");
const buildScript = await readFile("scripts/build-lineage20-guest.sh", "utf8");
const workflow = await readFile(".github/workflows/build-lineage20-guest.yml", "utf8");

const failures = [];
if (config.android_release !== "13" || config.android_api !== 33 || config.lineage_branch !== "lineage-20.0") failures.push("Android 13 / LineageOS 20 target drifted.");
if (config.architecture !== "arm64-v8a" || config.build.target !== "virtio_arm64only") failures.push("The phone guest must use the Android 13 ARM64-only VirtIO target.");
if (config.build.device_tree.branch !== "lineage-20" || config.build.device_tree.commit !== "cfee69b55d99363ab647671eb5a654ee9f0a1594") failures.push("Pinned Android 13 VirtIO device tree mismatch.");
if (config.build.common_tree.commit !== "f9203c01a4bbb7336c7ee7dc829ffac88880afec") failures.push("Pinned Android 13 VirtIO common tree mismatch.");
if (config.runtime.commit !== "fbafdc73edce3e2dd0b4dff326f1ee7b316bd3d9") failures.push("WasmDroid engine pin changed unexpectedly.");
if (config.runtime.engine_commit !== "840b9b3eadbcfba1fc50b5e8294ffa3d03878dac") failures.push("Unkernel engine pin changed unexpectedly.");
if (config.status.android13_guest_image_built !== false) failures.push("Do not mark the Android 13 image as built before it exists.");
if (manifest.name !== "APEX Web LineageOS 20") failures.push("PWA manifest name mismatch.");
if (!html.includes('id="boot-button"') || !html.includes("Android 13 imajı hazırlanıyor")) failures.push("The mobile boot status must be visible.");
if (!html.includes('id="probe-button"')) failures.push("The browser diagnostics action is missing.");
if (!app.includes("WebAssembly.Suspending") || !app.toLowerCase().includes("webgl2")) failures.push("JSPI/WebGL2 diagnostics are missing.");
if (!headers.includes("Cross-Origin-Opener-Policy: same-origin") || !headers.includes("Cross-Origin-Embedder-Policy: require-corp")) failures.push("COOP/COEP headers are required for shared-memory workers.");
if (!buildScript.includes('BRANCH="lineage-20.0"') || !buildScript.includes('TARGET="virtio_arm64only"')) failures.push("Guest build script target mismatch.");
if (!buildScript.includes('cd "$SRC"') || !buildScript.includes('repo init -u https://github.com/LineageOS/android.git')) failures.push("Repo must initialize inside the dedicated Android source directory.");
if (!buildScript.includes('virtio-arm64only.xml') || !buildScript.includes('cfee69b55d99363ab647671eb5a654ee9f0a1594') || !buildScript.includes('f9203c01a4bbb7336c7ee7dc829ffac88880afec')) failures.push("Android 13 VirtIO trees must be pinned in the local manifest.");
if (!workflow.includes("runs-on: avrea-ubuntu-latest-16-vcpu") || !workflow.includes("AVAILABLE_KB") || !workflow.includes("314572800")) failures.push("The Avrea build runner must verify at least 300 GiB free disk before downloading Android sources.");
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log("APEX mobile shell and LineageOS 20 Android 13 build-plan checks passed.");
console.log("Verified target: LineageOS 20 / Android 13 / ARM64 VirtIO.");
console.log("Device tree pins: cfee69b55d99363ab647671eb5a654ee9f0a1594 / f9203c01a4bbb7336c7ee7dc829ffac88880afec.");
console.log("Guest image and Unkernel boot integration: not yet built (correctly locked).");
