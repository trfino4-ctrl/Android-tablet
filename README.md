# APEX Android 13 for PS4 Slim

**Target:** PS4 Slim CUH-2016 · GoldHEN 11.50 · reported Belize southbridge · Android 13 (API 33)

This branch is ROM-first. The goal is to take the existing Android 13 PS4 distribution as the bootable base, validate it on the target console, and then adapt its interface toward a landscape tablet experience. This is not an Android emulator or a launcher-only replacement for the operating system.

## Fixed base

- Upstream project: [odiecay/android-tv-ps4](https://github.com/odiecay/android-tv-ps4)
- Release: **v1.1-b132**
- Android: **13 / API 33**, based on BRTDTV Android TV x86
- PS4 Linux kernel: **6.15.4**
- Installer: `Android-TV-for-PS4-1.1-b132.pkg`
- Published size: **3,123,380,224 bytes**
- Published SHA-256: `092b97255e12e6a6fbe4049b170c3a32acf0c9ecf2b6574c46deb48d8ae67286`

The published package is the reference runtime, not a source tree that can be rebuilt from scratch. The upstream build requires the exact external Android system image, initramfs, graphics libraries and bundled app assets extracted from the published package. Do not silently substitute other Android images or binaries.

## Target hardware and known uncertainty

The user's console is **PS4 Slim CUH-2016 with GoldHEN 11.50**. The user reports a **Belize southbridge**; confirm this from device diagnostics before choosing the final hardware path. The Wi-Fi/Bluetooth chipset remains unknown until its SDIO IDs are read.

The upstream b132 firmware list includes 11.50–11.52 and the build includes a Belize path. However, its only maintainer-confirmed full-console test is a fat CUH-1102A on firmware 13.52. Belize Slim support is included/reported, but CUH-2016 / 11.50 has not been confirmed to boot. Do not claim success until an actual boot is reported.

## Project rules

1. Keep Android **13** as the only target version.
2. Preserve the upstream base and its exact runtime hashes.
3. Verify the reported Belize southbridge and identify the Wi-Fi chip from upstream diagnostic logs.
4. First prove an unmodified b132 boot on CUH-2016 / 11.50. Only then change tablet UX.
5. Keep a recoverable path back to the normal PS4 system; never repartition or format the console drive as part of this adaptation.
6. Treat Google Play as un-certified: test Google sign-in and Play Store behavior on-device; do not promise every app or DRM service.
7. A successful CI build, PKG structure check, or checksum is not proof of a successful console boot.

## Tablet adaptation target

After the base boot is proven, adapt the Android 13 system toward:
- Landscape tablet home and app drawer.
- DualShock 4, keyboard and mouse navigation (the PS4 has no built-in touchscreen).
- Tablet-style settings, quick settings and notifications where the base permits.
- APK sideloading and explicit app compatibility feedback.
- Google Play Store and Play Services only to the extent the existing Android 13 base supports them.

A launcher APK alone does not transform Android TV into a full tablet OS. System UI, framework overlays, input behavior and package compatibility need separate validation against the actual Android system image.

## Automated validation

The branch now has a GitHub Actions workflow at `.github/workflows/android13-kernel-ci.yml`. It checks out the pinned upstream v1.1 source, runs its host regression tests, and compiles the pinned PS4 Linux kernel. Its artifact is a kernel-validation output only: it is **not** a complete Android system, installable PKG, or proof that this console boots.

The full PKG build still requires the exact external Android system image, initramfs, graphics binaries and bundled APK assets extracted from the verified upstream package. Those inputs are hash-pinned upstream; this project must not substitute guessed or unrelated binaries.

## Current milestone

- [x] Lock the requested Android version and upstream release.
- [x] Confirm target model and firmware from the user.
- [x] Record user-reported Belize southbridge.
- [x] Create a dedicated branch for CUH-2016 / 11.50.
- [ ] Verify Belize from device diagnostics and identify Wi-Fi chipset.
- [ ] Verify the exact b132 PKG checksum on the downloaded file.
- [ ] Test the unmodified Android 13 base on the target console.
- [ ] Capture boot logs and confirm display, storage, input, networking and audio.
- [ ] Begin tablet system-interface adaptation only after the base boot succeeds.

## References

- [Upstream compatibility matrix](https://github.com/odiecay/android-tv-ps4/blob/main/docs/COMPATIBILITY.md)
- [Upstream hardware support and southbridge identification](https://github.com/odiecay/android-tv-ps4/blob/main/docs/HARDWARE.md)
- [Upstream build inputs and reproducibility limits](https://github.com/odiecay/android-tv-ps4/blob/main/docs/BUILD.md)
- [Upstream v1.1 release](https://github.com/odiecay/android-tv-ps4/releases/tag/v1.1)
