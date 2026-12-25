# APEX Web Android 15 — Mobile Browser Runtime

## Target

Test Android 15 / LineageOS 22.2 ARM64 in Chrome on an Android phone. This is a browser guest, not Android TV or an installed APK.

## Runtime used for the first test

The APEX launch action opens [WasmDroid](https://wasmdroid.dev/), whose published project supports Android 15 (LineageOS 22.2) in a browser tab. Select **Android 15** in its version picker.

- Project: [Aditya1404Sal/wasmdroid](https://github.com/Aditya1404Sal/wasmdroid)
- Release: `v12.0.0`
- Android engine: [Unkernel](https://github.com/Aditya1404Sal/unkernel), Android port branch `wasmdroid/v3`

The runtime's documented execution path is:
1. Android-enabled Linux kernel compiled to WebAssembly.
2. ARM64 user-space execution on Unkernel's ARM64 emulator, with JIT translation of guest instructions to WebAssembly.
3. Mesa virgl / virglrenderer for OpenGL ES through browser WebGL2.
4. Web Workers and OPFS-backed persistent browser storage.

## APEX integration status

The current APEX page has been retargeted to Android 15 and includes:
- Browser checks for WebAssembly, JSPI, WebGL2, HTTPS and OPFS.
- A direct launch action to the published Android 15 browser runtime.
- An ARM64 JIT / WebAssembly architecture description.
- A copyable device compatibility report.

Important distinction: this first test uses the upstream hosted runtime. APEX does **not** yet host its own Android image, kernel bundle, renderer, snapshots or relay, and the Android guest has not yet been boot-tested on the user's device. The next integration phase is to mirror and pin the upstream source and runtime assets under APEX hosting, then run independent smoke tests.

## How to test

1. Open the APEX Web page over HTTPS.
2. Tap **Telefonu kontrol et** and copy the report if any required feature is missing.
3. Tap **Android 15'i tarayıcıda aç**.
4. On WasmDroid, choose **Android 15** (LineageOS 22.2), then start the phone.
5. Report whether the LineageOS home screen appears, how long the first boot takes, and any visible error.

The upstream project documents Chrome on Android, JSPI and WebGL2 as runtime requirements. Initial startup downloads a large system image and browser snapshot; keep sufficient free storage and use Wi-Fi if possible.

## Compatibility scope

The initial target is ARM64 Android applications. Compatibility is not universal: 32-bit-only applications, Vulkan-only rendering, DRM, device attestation, anti-cheat and hardware-specific services may not work. Each app must be tested separately.

## References

- [WasmDroid project and Android 15 browser support](https://github.com/Aditya1404Sal/wasmdroid)
- [WasmDroid browser runtime](https://wasmdroid.dev/)
- [Unkernel ARM64 JIT and WebAssembly Linux kernel](https://github.com/Aditya1404Sal/unkernel)
