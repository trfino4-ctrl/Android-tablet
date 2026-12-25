# APEX Mobile Game Compatibility Plan

## Goal

Offer the broadest practical compatibility for Android 13 games inside the phone's browser, without claiming that every game is guaranteed to work.

## Selected execution path

- ARM64 application runtime translated through the unkernel ARM64 JIT to WebAssembly.
- Android graphics through Mesa virgl / WebGL2.
- Persistent browser storage through OPFS.
- Browser workers for the guest CPU workers.

The upstream WasmDroid project currently documents ARM64 applications, WebGL2 graphics, and Android Chrome support. This is the best directly relevant open-source path found for a real Android guest in a phone browser.

## First compatibility tier

- Native `arm64-v8a` APK and split APK support.
- OpenGL ES via virgl and browser WebGL2.
- Standard Android services and app storage.
- Game data supplied with split APK / XAPK packages where supported by the guest environment.

## Not promised in the first tier

- 32-bit-only ARM native libraries (`armeabi-v7a`).
- Native Vulkan features that are not translated by the selected graphics path.
- Hardware-backed DRM, device attestation, anti-cheat, privileged drivers or services.
- Titles that require unavailable sensors, telephony, Bluetooth, camera, GPU extensions, or certified Play Integrity.

A translation engine cannot make every title work merely by changing APK files to WebAssembly. In this design the Android guest is actually running; the JIT translates ARM64 guest instructions while the graphics layer translates guest rendering work. Each game's ABI, graphics path, services and licensing requirements still matter.

## Important Android 13 board gap

The official LineageOS `virtio_arm64only` PC target is documented as available since LineageOS 22.0. It is not an official LineageOS 20 product target. The Android 13 guest therefore needs a custom virtual-device configuration and a matching integration with unkernel's Android boot interface. Do not substitute LineageOS 22/23/24 images just to make the browser show a boot screen.

## Release gates

1. Add and test the Android 13 version recipe to unkernel.
2. Build a LineageOS 20 ARM64 guest image with the custom virtual-device configuration.
3. Produce a boot snapshot using the same unkernel build and verify it boots in desktop Chromium.
4. Verify memory use and stability on Android Chrome at 480p.
5. Test APK ABI, OpenGL ES, audio, input and network categories with a compatibility matrix.
6. Only then enable the browser's Start button and publish verified per-game results.

## References

- WasmDroid: https://github.com/Aditya1404Sal/wasmdroid
- Unkernel: https://github.com/Aditya1404Sal/unkernel
- LineageOS virtual-machine build guide: https://lineageos.github.io/lineage_wiki/libvirt-qemu.html
