# APEX LineageOS 20 for PS4 Slim

**Target:** PS4 Slim CUH-2016 · GoldHEN 11.50 · Android 13 / LineageOS 20 · x86_64

## Required result

A normal Android/LineageOS 20 interface on the PS4, based on Android 13 (API 33). The final interface must not be Android TV, Google TV, a Linux desktop, or an emulator UI.

The intended boot architecture is:

1. Existing PS4 / GoldHEN application handoff.
2. PS4-specific Linux kernel and initramfs.
3. PS4-compatible graphics and hardware services.
4. A purpose-built Android 13 / LineageOS 20 x86_64 system image.

The Android system image and PS4 boot chain are separate engineering inputs. A kernel build by itself is not a ROM or an installable PKG.

## Fixed target

- Console: PS4 Slim CUH-2016
- Firmware: 11.50
- GoldHEN: active
- Southbridge: Belize, as reported by the user; still requires diagnostic confirmation
- Android: 13 / API 33
- ROM: LineageOS 20.0
- Architecture: x86_64
- Interface: regular Android / LineageOS handheld/tablet UI
- PS4 kernel baseline: 6.15.4 (kernel validation only so far)

## Explicit exclusions

- Android 16 / LineageOS 23.2
- Android TV / Google TV / BRTDTV Android TV system images
- Waydroid container images as a direct bootable PS4 OS
- Android emulator/AVD images as a substitute for a PS4 hardware build
- Linux desktop environments or desktop launchers
- Bundled app stores or unrelated app collections

## Current technical status

This repository does **not** yet contain a bootable LineageOS 20 system image or a LineageOS 20 PS4 device tree.

The existing android/ directory is a separate Android launcher prototype. It is not the Android operating system, cannot replace the Android framework/System UI, and must not be labelled as a LineageOS ROM.

The PS4 kernel and upstream host regression checks have passed in GitHub Actions. That validates only the kernel build and the tests that can run without the external boot assets. It does not validate Android boot, GPU acceleration, Wi-Fi, Bluetooth, audio, or the target console.

The earlier Android TV PKG rebuild job has been removed from this branch so that it cannot produce an Android TV package and mislabel it as the requested LineageOS build.

## Official LineageOS 20 source

The official LineageOS source manifest repository has a `lineage-20.0` branch. Its current manifest declares the LineageOS branch `refs/heads/lineage-20.0` and the Android 13 base tag `android-13.0.0_r75`. The branch commit observed during the source audit was `94db818db9400ddc7e53ae20f2247278d89c259a`.

The official manifest includes the generic `device/generic/x86_64` source project, but that is not a PS4-specific hardware configuration. The separate official basic x86_64 PC device tree has no `lineage-20.0` branch; its published branches begin at `lineage-22.2`. Its documented boot layout assumes a conventional PC, GRUB, and disk partitions, so it cannot be substituted directly.

The `lineage20-source-preflight.yml` workflow initializes the official LineageOS 20 manifest and records the manifest commit, Android base tag, generic x86_64 project, and available official PC-tree branches. It deliberately does not sync the entire multi-repository Android source tree or claim to build a ROM. See `docs/LINEAGEOS20-OFFICIAL-SOURCE.md`.

## LineageOS x86_64 source decision

The official LineageOS 20 source branch is available, but a matching official PS4/PC device tree is not. The generic x86_64 source project is only a starting point, not proof of bare-metal hardware support.

Waydroid documents a LineageOS 20 x86_64 build target, but it is designed for the Waydroid container environment. It is not a ready-made bare-metal PS4 system image.

Therefore neither source is being silently substituted. A dedicated LineageOS 20 x86_64 PS4 product/device configuration and its matching Android system/vendor/init integration are still required. See the source audit at docs/LINEAGEOS20-SOURCE-AUDIT.md.

## Safety and data-preservation requirements

- Do not repartition or format the PS4 internal drive.
- Do not overwrite the normal PS4 system or user-data path.
- Keep all Android files inside the project's intended application-owned storage path.
- A build artifact, checksum, or PKG structure check is not proof of a successful console boot.
- Do not claim CUH-2016 / 11.50 compatibility until the real console is tested and its logs are reviewed.

## Build and validation

The workflow .github/workflows/android13-kernel-ci.yml is intentionally a **kernel-only preflight**. It compiles the pinned PS4 Linux kernel and runs upstream host tests that do not require the external Android runtime assets. It uploads a kernel-validation artifact only; it does not create an Android ROM or PKG.

The official LineageOS source workflow is a separate, lightweight manifest preflight. A full Android source sync and compile require a suitable build host and a complete PS4 device tree; the current GitHub Actions workflow does not claim either.

The next ROM milestone is to establish a reproducible LineageOS 20 x86_64 source/product tree for the PS4, then build and validate the system image separately from the PS4 kernel/boot integration.

## Hardware validation still required

- Confirm the Belize southbridge from device diagnostics.
- Identify the Wi-Fi/Bluetooth chipset from SDIO IDs.
- Validate the PS4 GPU/display path and available memory.
- Validate internal storage, controller input, USB, network, Bluetooth, and audio.
- Boot the LineageOS 20 system image on CUH-2016 / firmware 11.50 without modifying the normal PS4 system.
