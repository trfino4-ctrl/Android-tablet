# LineageOS 23.2 / Android 16 port for PS4 Slim CUH-2016

## Goal

Boot a standard, non-TV LineageOS Android system on the PS4 Slim CUH-2016. The console must show the normal Android/LineageOS interface. No Android TV launcher or TV app bundle, no Linux desktop, and no separate application store are part of the target.

A PS4 Linux kernel and a small boot/initramfs layer are required underneath Android. They are implementation details, not the user-facing operating system.

## Pinned PS4 Android 16 reference

Upstream: [odiecay/android-tv-ps4](https://github.com/odiecay/android-tv-ps4), tag **v0.1**, commit 11da072529ac7978f79b7f0c28044157cb5d7f98.

The public release contains PS4 launcher, GoldHEN handoff and native loader source; Linux **7.2.11** PS4 kernel source, config and 31 patches; initramfs/runtime source; and image preparation/PKG scripts.

### Important: the released Android image is not the requested UI

The v0.1 system image starts from `lineage-23.2-20261025-UNOFFICIAL-x86_64_tv.iso`. Its published PS4 image-edit script adds Android TV Home and TV Recommendations and includes TV-oriented settings and apps. The exact original ISO has no public download URL in the upstream provenance file.

Therefore:
- Do not install or relabel the v0.1 Android TV PKG as plain LineageOS.
- Reuse the PS4-specific kernel/boot engineering only after the hardware path is validated.
- The final image must be a matching **non-TV x86_64 LineageOS product**, with Android's normal home/settings experience. A compatible source image/build and its integration are still outstanding.

The upstream v0.1 PKG is 3,166,371,840 bytes and has SHA-256 `7a930b70d4eef5c9c3e48db7e18db5e803a43d190b4176bb41120da7d7a1ad2f`. It is a reference artifact only, not the final product.

## Kernel source pin

- Kernel release: `7.2.11-androidtv-ps4-a16+`
- Source archive: `linux-7.2.11-androidtv-ps4-v0.1.tar.xz`
- Archive size: 193,366,428 bytes
- Archive SHA-256: `b2502bbaf7d3e35a3f9b74c85a46f852c28dcdeb2275bac5a92d0f264bfff2dc`
- Kernel config SHA-256: `d66fc14ed6f859c3c002e17a70053d3895e7f64b999cc01ea31920e605634fd0`
- Kernel release commit: `7aa4e549a1e18bdf34534fd3c2fada10b2d9bb81`
- Upstream source commit: `8316c24ec1b77dba19ba072ca4fe251b36dc65d3`
- PS4 integration reference: `meerzulee/linux-psx` commit `2138063970722631aa0a7cb7f034ba3e11b82507`

The GitHub Actions workflow verifies the archive/config hashes, builds `bzImage` and kernel modules, and uploads a **kernel-validation artifact only**. It does not build Android userspace or an installable PKG.

## Firmware and hardware status

Target:
- PS4 Slim CUH-2016
- Firmware 11.50
- GoldHEN active (user-reported)
- Belize southbridge (user-reported, not yet confirmed from diagnostics)
- Wi-Fi / Bluetooth SDIO IDs unknown

The v0.1 loader source contains a `PS4_11_50` entry grouped with 11.52. That confirms the source has an 11.50 offset path; it does not prove a successful boot on this exact console.

The v0.1 status report records maintainer release testing on a CUH-1102A / Aeolia / firmware 13.52. Belize and Baikal code paths are included, but the maintainer did not verify the v0.1 release package on physical Slim/Pro hardware. CUH-2016 / 11.50 remains untested.

Before selecting the final hardware-specific kernel and modules, capture reliable diagnostics that identify:
- Actual southbridge (Belize vs Belize 2 vs Baikal).
- Wi-Fi / Bluetooth SDIO vendor and device IDs.
- Kernel, GPU/display and storage initialization results.

Do not infer the board revision from CUH-2016 alone.

## Porting sequence

1. Build the pinned 7.2.11 PS4 kernel and validate its output in CI.
2. Verify the actual console southbridge and SDIO chipset before selecting optional modules/firmware.
3. Obtain/build a regular non-TV LineageOS x86_64 system image compatible with this Android 16 userspace.
4. Integrate the PS4-specific initramfs, kernel modules, graphics/composer/gralloc, input, Bluetooth, audio and storage paths.
5. Replace TV home/settings/product overlays with LineageOS's normal Android experience; remove TV-only bundled apps and services from the image.
6. Build a separate test PKG, validate package structure and publish checksums/logs.
7. Only then consider console installation and boot testing. Preserve the normal PS4 system and user data throughout.

## Safety and release gates

- No PS4 internal-drive format or repartition.
- No changes to the working Android 13 branch.
- No use of the public Android TV PKG as the deliverable.
- No claim of boot success based only on CI or package validation.
- Do not publish a test package as ready until it has been tested on the exact CUH-2016 / 11.50 hardware and logs support that result.

## Current status

Research and source pins are recorded. The next verifiable build task is the kernel CI workflow. The non-TV LineageOS image, full PS4 integration, test PKG and physical boot validation are not complete.
