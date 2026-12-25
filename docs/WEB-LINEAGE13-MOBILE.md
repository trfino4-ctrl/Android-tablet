# APEX Web LineageOS 20 — Mobile Browser Runtime

## Target

The first runnable target is a **real LineageOS 20 / Android 13 system inside Chrome on an Android phone**. It is not a mock Android launcher, a remote video stream, Android TV, or a separately installed APK.

This browser product uses **ARM64** because the phone is ARM64. It is a separate build product from the PS4 target, which remains x86_64. Do not reuse the PS4 x86_64 image for the phone runtime.

## Runtime selection

The selected implementation base is [WasmDroid](https://github.com/Aditya1404Sal/wasmdroid), pinned at:

- WasmDroid commit: `fbafdc73edce3e2dd0b4dff326f1ee7b316bd3d9`
- Android runtime submodule: [Aditya1404Sal/unkernel](https://github.com/Aditya1404Sal/unkernel)
- Unkernel branch: `wasmdroid/v12`
- Unkernel commit: `840b9b3eadbcfba1fc50b5e8294ffa3d03878dac`

The selected stack is:
1. An Android-enabled Linux kernel compiled to WebAssembly.
2. The ARM64 user-space execution layer with a JIT that translates hot guest code to WebAssembly.
3. Mesa virgl / virglrenderer compiled to WebAssembly, presenting OpenGL ES through the browser's WebGL2 implementation.
4. Web Workers for guest CPU workers and OPFS for persistent browser-side storage.

This is the strongest directly relevant open-source browser Android runtime found for this project. It is a real Android runtime approach, not a generic x86 PC emulator.

## Important version gap

The pinned upstream WasmDroid build currently ships **LineageOS 22.2 / 23.2 / 24 (Android 15 / 16 / 17)**. It does **not** ship our required LineageOS 20 / Android 13 image.

Therefore the upstream is pinned as the engine and browser-runtime base only. Its newer Android images must not be presented as the project's output. The next engineering task is to build an ARM64 LineageOS 20 guest image and boot snapshot compatible with the Android-enabled unkernel interface, then point the mobile page at those exact, checksummed assets.

## Phone browser requirements

The page checks the runtime prerequisites before enabling any boot action:

- WebAssembly.
- JSPI support required by the selected runtime.
- WebGL2 for graphics.
- Cross-origin isolation and SharedArrayBuffer for shared-memory workers.
- Origin Private File System (OPFS) for persistent guest storage.

The hosting origin must send:
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`

These headers are supplied in `web-lineage13/_headers` for compatible static hosting. A normal static preview without these headers can show the diagnostics page but may not support the multi-worker runtime.

The first system image and boot snapshot are large downloads. The runtime should check available browser storage, request persistent storage where supported, verify SHA-256 for every downloaded asset, and resume partial downloads rather than silently accepting incomplete files.

## Gaming compatibility policy

The objective is broad ARM64 Android app and game compatibility, not a false promise that every Android game will run.

The first compatibility gate must check:
- ARM64 APK / split-APK ABI availability.
- OpenGL ES feature level and virgl/WebGL2 path.
- Required Android API level and native libraries.
- Google Play Services / microG dependencies.
- DRM, anti-cheat, native Vulkan, and other unsupported device-specific requirements.

The current upstream browser stack documents ARM64 applications and WebGL2 graphics. Games that require 32-bit-only native libraries, unsupported Vulkan extensions, hardware DRM, or privileged device services may not work. Compatibility must be tested per game and device profile.

## First milestone in this branch

- Pin the upstream browser runtime as a submodule.
- Keep Android 13 / LineageOS 20 as the only target version.
- Add a mobile-first PWA shell which checks browser capabilities.
- Keep the boot action disabled until the Android 13 image, boot snapshot, checksums, and smoke test exist.
- Add CI checks for the web shell and pinned runtime reference.

The diagnostic shell is not itself an Android boot. It deliberately reports the missing Android 13 runtime asset instead of showing a fake LineageOS screen.

## Upstream references

- [WasmDroid source and architecture](https://github.com/Aditya1404Sal/wasmdroid)
- [WasmDroid browser runtime](https://wasmdroid.dev)
- [Unkernel source](https://github.com/Aditya1404Sal/unkernel)
- [LineageOS 20 source branch](https://github.com/LineageOS/android)
