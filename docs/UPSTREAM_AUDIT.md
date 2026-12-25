# Upstream source and build-input audit

**Reviewed source:** [odiecay/android-tv-ps4](https://github.com/odiecay/android-tv-ps4), tag [v0.1](https://github.com/odiecay/android-tv-ps4/releases/tag/v0.1), commit `11da072529ac7978f79b7f0c28044157cb5d7f98`.

## Findings

- Android base in the released v0.1 package: Android 16 / LineageOS 23.2.
- Kernel: PS4-specific Linux 7.2.11, with 31 published patches and a released configuration.
- Loader source contains a firmware-offset case for 11.50 / 11.52.
- The Android system image is a separate x86_64 **TV** LineageOS input. The image-edit script adds Android TV Home and TV Recommendations plus TV-specific settings changes.
- The upstream Android full platform is not built from source by this PS4 repository; it adapts externally supplied LineageOS and third-party binaries.
- The exact base ISO has no public download URL in the upstream provenance file; the released PKG can recover the already-edited TV image, but that is not the requested plain Android system.
- The upstream v0.1 release was physically tested on CUH-1102A / Aeolia / 13.52. Belize and Baikal paths are included but were not confirmed by the maintainer on physical Slim/Pro hardware.

## Decision for this project

Use the published PS4-specific kernel/boot work as a reference and a pinned CI input. Do not redistribute or relabel the Android TV v0.1 package as plain LineageOS. The remaining platform blocker is a compatible **non-TV LineageOS x86_64 system image** and the work to integrate it with the PS4 kernel, initramfs and graphics stack.

The public `mateusseiboth/android_device_pc_x86_64` project is a separate PC/desktop product. It is not being substituted as the final PS4 image because the user explicitly does not want a Linux desktop or a desktop-style PC shell. A product-specific assessment is required before reusing its source.

## Repository and licence handling

Keep upstream source URLs, commit pins, checksums and licence notices with every reused component. Do not copy upstream binaries, proprietary apps, signing keys or private data into this repository without a verified redistribution basis. Kernel source retains its applicable licence notices.

## Validation boundary

- Kernel CI proves that the pinned kernel sources can compile in the configured runner.
- It does not prove boot on CUH-2016 / 11.50.
- A valid PKG does not prove the console will boot it.
- A console boot test requires device logs from the exact CUH model, firmware and hardware revision.
