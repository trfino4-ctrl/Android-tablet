# APEX Tablet for PS4 — offline package and persistent storage

## Target

- Console: PS4 Slim CUH-2016
- Firmware: 11.50 with GoldHEN
- Android target in this port branch: LineageOS 23.2 / Android 16, x86_64
- User-facing shell: APEX Tablet, landscape, DualShock 4 / keyboard / mouse
- Runtime: local PS4 kernel + initramfs + Android system image; no browser, QEMU-WASM, cloud session or internet dependency at runtime

The browser build is an ARM64 QEMU-WASM guest. Its JavaScript, WebAssembly and ARM64 firmware cannot be copied into a PS4 PKG and treated as a native PS4 runtime. The PS4 port needs the PS4-specific x86_64 Linux boot chain and an x86_64 Android system image.

## Offline installation contract

The intended PKG contains immutable boot/runtime files and the APEX Tablet launcher APK. The PS4-native entry point must install those files into the application's persistent user-storage area. The runtime scripts in ps4-runtime/storage implement the storage half of that contract:

1. The native entry point confirms the PS4 user partition is mounted and passes APEX_STORAGE_MOUNTED=1.
2. install-payload.sh verifies the PKG SHA256SUMS manifest, copies the Android system image, kernel, initramfs and APEX launcher into /user/app/apex-tablet, and writes per-file verification markers.
3. On later launches, unchanged files whose marker, size and modification time match are not copied again. A complete interrupted .apex-next copy can be recovered after its hash is checked. An unknown or incomplete copy is preserved for inspection.
4. ensure-userdata.sh creates data.img as a sparse ext4 file on the PS4 user-storage filesystem. The production default is 32 GiB logical capacity; this is a file, not a PS4 partition.
5. The first-boot marker is written only after the filesystem has been created and checked. Later launches reuse data.img; they do not format, resize or replace it.
6. mount-userdata.sh mounts that image at /mnt/apex-userdata and creates data/ and metadata/ inside it. The Android init integration must bind these paths to Android's /data and /metadata.
7. unmount-userdata.sh syncs and cleanly unmounts the image before Android restart or shutdown.

The installer refuses to start unless the caller confirms that the PS4 user-storage filesystem is mounted. It never partitions or formats the PS4 internal drive. If an existing image is corrupt, has an unexpected size, or cannot be checked, it is retained and startup stops instead of overwriting user data.

## PKG asset layout contract

The future package builder must provide this exact asset shape under its asset directory:

- SHA256SUMS
- system.sfs — non-TV LineageOS x86_64 system image
- apex-tablet.apk — APEX launcher build
- boot/bzImage — matching PS4 Linux kernel
- boot/initramfs.cpio.xz — matching PS4 initramfs/runtime
- boot/bootargs.txt — optional boot arguments
- boot/vram.txt — optional graphics memory setting
- modules.tar.xz — optional, must match the exact kernel build

The SHA256SUMS file uses standard sha256sum format and must include the four required entries: system.sfs, apex-tablet.apk, boot/bzImage, and boot/initramfs.cpio.xz. The installer rejects unexpected paths.

## Kernel and Android integration requirements

- x86_64 Android userspace; do not package the browser ARM64 guest disks or QEMU-WASM engine.
- PS4-specific kernel, loader and initramfs must be pinned and built together.
- Kernel must support ext4, loop devices, quota and project quota (CONFIG_QUOTA, CONFIG_QFMT_V2) for the Android userdata design.
- The initramfs must mount the PS4 user-storage filesystem before invoking the storage scripts.
- Android init must bind the persistent image's data/ and metadata/ directories to the correct Android paths.
- The APEX Tablet APK must be included in the non-TV system image as the selected HOME activity, or installed by a verified first-boot APK install step.
- Runtime networking is optional. Android can boot and reach its local home screen without Wi-Fi or internet; online apps still require a network.

## Current status — do not overstate

Implemented in this branch:
- PS4 offline payload-staging script with SHA-256 verification and interruption recovery.
- Sparse persistent ext4 userdata creation, safe reuse and read-only recovery checks.
- Mount/unmount helpers for the persistent userdata image.
- Automated host regression tests for copy-once behavior, first-boot creation, reuse and preservation of existing userdata.

Still required before a PKG can be called ready:
- A reproducible non-TV LineageOS 23.2 x86_64 system image with APEX Tablet as HOME.
- The PS4-native PKG launcher/payload integration that calls the storage scripts after mounting user storage.
- The matching kernel/initramfs/runtime image and device-specific graphics/input/audio integration.
- OpenOrbis package assembly and structural validation.
- A real boot test on CUH-2016 / firmware 11.50, including offline restart and persistence checks.

A green host test, an APK artifact, a kernel build or a structurally valid PKG is not proof of Android boot on the console. The public Android TV reference package is not the final APEX Tablet deliverable and must not be renamed or republished as one.
