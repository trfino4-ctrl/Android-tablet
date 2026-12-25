# APEX Web LineageOS 20 — Mobile Browser Runtime

## Target

Run a real LineageOS 20 / Android 13 ARM64 guest in Chrome on an Android phone. This is not a mock launcher, remote video stream, Android TV, or installed APK.

The phone product is ARM64 and is separate from the PS4 x86_64 port.

## Selected browser runtime

Pinned sources:
- [WasmDroid](https://github.com/Aditya1404Sal/wasmdroid), commit `fbafdc73edce3e2dd0b4dff326f1ee7b316bd3d9`
- [Unkernel](https://github.com/Aditya1404Sal/unkernel), branch `wasmdroid/v12`, commit `840b9b3eadbcfba1fc50b5e8294ffa3d03878dac`

Execution stack:
1. Android-enabled Linux kernel compiled to WebAssembly.
2. ARM64 user-space execution with a JIT translating hot guest instructions to WebAssembly.
3. Mesa virgl / virglrenderer for OpenGL ES through browser WebGL2.
4. Web Workers and OPFS-backed persistent storage.

## Verified Android 13 virtual board

The previous assumption that the LineageOS ARM64 virtio board starts only at Android 15 was incorrect. The official LineageOS device repositories have Android 13 branches:

- Device tree: [android_device_virt_virtio_arm64only](https://github.com/LineageOS/android_device_virt_virtio_arm64only/tree/lineage-20)
  - branch: `lineage-20`
  - pinned commit: `cfee69b55d99363ab647671eb5a654ee9f0a1594`
- Common device tree: [android_device_virt_virtio-common](https://github.com/LineageOS/android_device_virt_virtio-common/tree/lineage-20)
  - branch: `lineage-20`
  - pinned commit: `f9203c01a4bbb7336c7ee7dc829ffac88880afec`

The product makefile is `lineage_virtio_arm64only`; its board is ARM64-only and inherits the VirtIO common device configuration. Both repositories are pinned directly into the local manifest because their only Android 13 branch is `lineage-20`, not the main manifest's `lineage-20.0`.

## Android 13 guest build

The source build uses the LineageOS manifest branch `lineage-20.0`, product `virtio_arm64only`, and user build type. The two VirtIO device repositories expose only the `lineage-20` branch, so the build script pins their verified Android 13 commits in `.repo/local_manifests/virtio-arm64only.xml`. `repo init` and `repo sync` both run from the dedicated source directory (not the project checkout root). The build attempts to produce:
- VirtIO ESP installation image (`espimage-install`)
- Recovery-flashable OTA (`otapackage`)

The build workflow is manual and expects a provisioned self-hosted Linux x86_64 runner. Budget at least 300 GiB of free disk for a LineageOS 20 build and 32 GiB RAM or more; larger trees, mirrors, multiple builds or caches need additional space. Current generic AOSP guidance is higher at 400 GB free disk and 64 GB RAM, so this build's 300 GiB floor is a minimum project estimate, not a guarantee for every setup. Standard GitHub-hosted and 256 GB CI runners are not assumed to be adequate. No image is called ready until the ESP image and OTA package are inspected, hashed, adapted to unkernel's Android image builder, and the resulting guest is boot-tested.

## Remaining integration

The pinned Unkernel Android distro currently has version recipes for Android 15, 16 and 17. It does not yet have a validated Android 13 recipe. After building the Android 13 VM bundle:
1. Inspect its actual archive member names, disk format and partition layout.
2. Add an Android 13 version recipe and any required Android 13 binary-patch support to a pinned Unkernel fork/overlay.
3. Build the Android root filesystem and produce a boot snapshot using the same Unkernel kernel.
4. Verify boot in desktop Chromium, then Android Chrome at 480p.
5. Enable the Start button only after the guest reaches the real LineageOS launcher.

## Phone browser requirements

The page checks:
- WebAssembly and JSPI.
- WebGL2.
- Cross-origin isolation and SharedArrayBuffer.
- OPFS.
- HTTPS.

Hosting must send:
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`

The first Android guest and boot snapshot are large. The loader must verify SHA-256, support resumable downloads, check available storage, and request persistent browser storage.

## Gaming compatibility

The initial tier targets ARM64 APKs and split APKs with OpenGL ES via virgl/WebGL2. It does not promise universal compatibility. 32-bit-only games, native Vulkan requirements, hardware-backed DRM, device attestation, anti-cheat and device-specific services need separate support and testing.

## References

- [WasmDroid](https://github.com/Aditya1404Sal/wasmdroid)
- [Unkernel](https://github.com/Aditya1404Sal/unkernel)
- [LineageOS virtio ARM64-only device tree, Android 13 branch](https://github.com/LineageOS/android_device_virt_virtio_arm64only/tree/lineage-20)
- [LineageOS virtio common device tree, Android 13 branch](https://github.com/LineageOS/android_device_virt_virtio-common/tree/lineage-20)
- [LineageOS QEMU build guide](https://lineageos.github.io/lineage_wiki/libvirt-qemu.html)
- [LineageOS emulator build storage guidance](https://lineage-wiki.mainlining.org/emulator.html)
- [AOSP build requirements](https://source.android.com/docs/setup/start/requirements)
