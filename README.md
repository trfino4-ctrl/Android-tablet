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
- Interface: regular Android / LineageOS handheld-tablet UI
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

## LineageOS x86_64 source decision

The official LineageOS basic x86_64 PC device tree currently exposes branches beginning at lineage-22.2; it does not provide a lineage-20.0 branch for this target. Its documented boot layout assumes a conventional PC, GRUB, and separate disk partitions. That is not the PS4 PKG/kexec integration required here.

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

The next ROM milestone is to establish a reproducible LineageOS 20 x86_64 source/product tree for the PS4, then build and validate the system image separately from the PS4 kernel/boot integration.

## Hardware validation still required

- Confirm the Belize southbridge from device diagnostics.
- Identify the Wi-Fi/Bluetooth chipset from SDIO IDs.
- Validate the PS4 GPU/display path and available memory.
- Validate internal storage, controller input, USB, network, Bluetooth, and audio.
- Boot the LineageOS 20 system image on CUH-2016 / firmware 11.50 without modifying the normal PS4 system.
