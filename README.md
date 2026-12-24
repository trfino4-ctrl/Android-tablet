# APEX Android Tablet for PS4

A separate APEX project to adapt the Android 13 PS4 base into a landscape, controller/mouse/keyboard-friendly tablet-style Android experience.

> **Current status: first tablet-shell source added.** The Android launcher APK has not yet been built or tested on a PS4. No tablet ROM or PS4 PKG has been produced.

## Project goals

- Use [Android TV for PS4 v1.1](https://github.com/odiecay/android-tv-ps4/tree/v1.1) as the technical reference while keeping this repository independent.
- Replace TV-oriented navigation with a modern landscape tablet interface.
- Keep Android 13 (API 33) as the initial runtime target until the base image and hardware are verified.
- Support APK sideloading and investigate Google Play Store + Google Play Services compatibility. Google certification is not assumed.
- Show a clear **“Cihazınızla uyumlu değil”** state and suppress installation actions when a verified compatibility check fails.
- Check ABI, Android API level, RAM, OpenGL ES, Vulkan, device features, and known runtime limitations.
- Plan the tablet essentials: app drawer, settings, notifications, quick settings, file manager, browser, network, Bluetooth, audio, and input configuration.
- Support DualShock 4, keyboard, and mouse. The PS4 has no built-in touchscreen, so touch-first interaction is not assumed.

## Implemented first layer

- android/: Kotlin + Jetpack Compose launcher project, Android 13 target, landscape HOME activity.
- The launcher discovers installed apps through Android's launcher intent and opens them through the package manager.
- Home, app drawer, network panel, Bluetooth panel, and system settings entry points are included.
- Compatibility.kt: an independent compatibility evaluator for ABI, API, RAM, OpenGL ES, Vulkan, hardware features, and runtime verification.
- .github/workflows/android-launcher.yml: builds the launcher APK and runs unit tests on GitHub Actions.

This is the **launcher layer only**. It does not replace Android's system UI, notification shade, Settings app, Play Store catalog, kernel, or boot chain. The compatibility evaluator is not yet connected to Google Play.

## Compatibility and release gates

Do not publish or recommend installing a PS4 system package until the following are tested on actual hardware:

1. Boot handoff and recovery path.
2. Kernel and storage mounting.
3. HDMI display, GPU acceleration, and graphics stability.
4. Wi-Fi, Ethernet, Bluetooth, audio, controller, keyboard, and mouse.
5. APK installation and application launch.
6. Google sign-in and Play Store behavior, including device certification status.
7. Reboot, shutdown, persistence, and upgrade behavior.

A successful APK build, PKG validation, or static test is **not** proof of a successful PS4 boot.

## Upstream technical base

- Project: [odiecay/android-tv-ps4](https://github.com/odiecay/android-tv-ps4)
- Initial reference: [v1.1](https://github.com/odiecay/android-tv-ps4/tree/v1.1)
- Upstream documentation describes Android TV 13 (API 33), PS4 Linux kernel 6.15.4, native x86/x86-64 app execution, and an ARM translation component. These remain upstream claims until verified against the exact runtime inputs used here.
- The upstream build documentation says its repository is not a complete AOSP/BRTDTV build tree. Android system images, base initramfs, graphics binaries, and third-party APKs are external inputs.
- The upstream repository states that it has no single project-wide license yet. This repository therefore does not copy its source code or binary assets; see the upstream audit document.

## Work plan

- [x] Audit upstream source layout, license status, build inputs, and hardware test claims.
- [x] Create an isolated tablet project layout without modifying upstream.
- [x] Implement the first landscape launcher shell and controller-focusable navigation.
- [x] Implement the first compatibility evaluator and host-side unit tests.
- [x] Add an Android launcher CI workflow.
- [ ] Verify the APK build and unit tests in GitHub Actions.
- [ ] Validate the launcher on the PS4 Android runtime.
- [ ] Integrate the compatibility model with app/catalog installation decisions.
- [ ] Determine the exact system-image and boot-chain inputs needed for a tablet ROM/PKG.
- [ ] Produce a PS4 test package only after the boot chain and hardware requirements are understood.

## Repository rules

- Keep upstream attribution and do not imply that upstream code is relicensed.
- Never commit Google account data, signing keys, private tokens, or personal device logs.
- Record hashes and provenance for external binaries and runtime assets.
- Keep generated packages and build artifacts separate from source.
- Preserve the upstream Android TV project; this repository is a separate tablet adaptation.
