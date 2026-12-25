# APEX Mobile Game Compatibility Plan

## Goal
Maximize the practical Android 13 game compatibility inside the phone's browser. Do not claim that every game is guaranteed to work.

## Runtime
- ARM64 application instructions translated by Unkernel's JIT to WebAssembly.
- OpenGL ES through Mesa virgl and browser WebGL2.
- Persistent browser storage through OPFS.
- Guest CPU workers through Web Workers.

## First compatibility tier
- Native `arm64-v8a` APK and split APK support.
- OpenGL ES through virgl/WebGL2.
- Standard Android services and app storage.
- Split APK / XAPK installation where supported by the Android guest.

## Later compatibility work
- Investigate ARM32 translation for `armeabi-v7a` games.
- Add and validate Vulkan translation only if the browser/device GPU APIs and guest Mesa path support it.
- Test gamepad mapping, audio, storage, network and performance on Android Chrome.

## Known exclusions until implemented
- Games with 32-bit-only native libraries.
- Native Vulkan features not implemented by the browser graphics path.
- Hardware-backed DRM, device attestation, anti-cheat or privileged device services.
- Titles requiring unavailable sensors, telephony, Bluetooth, camera, GPU extensions or certified Play Integrity.

Changing an APK into a WASM file does not make an Android game runnable. The Android guest must run its original ARM64 code and provide the Android APIs and graphics interfaces the game expects. Compatibility must be tested game by game.

## Release gates
1. Build the real LineageOS 20 / Android 13 ARM64 VirtIO guest.
2. Add and test the Android 13 Unkernel distro recipe.
3. Produce and validate a boot snapshot.
4. Verify Chrome on Android 13 guest boot, touch, audio, network and persistence.
5. Publish a per-game compatibility matrix with measured results.
