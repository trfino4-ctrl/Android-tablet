# APEX Android Tablet for PS4

A separate APEX project to adapt the Android 13 PS4 base into a landscape, controller/mouse/keyboard-friendly tablet-style Android experience.

> **Status: planning and source audit.** No tablet ROM, APK, or PS4 package is built or validated yet.

## Project goals

- Use the existing [Android TV for PS4 v1.1](https://github.com/odiecay/android-tv-ps4/tree/v1.1) project as the technical base, while keeping this repository independent.
- Replace the TV-oriented launcher and navigation with a landscape tablet interface.
- Retain Android 13 (API 33) as the initial target until the base runtime and hardware compatibility are verified.
- Support APK sideloading and investigate Google Play Store + Google Play Services compatibility. Do not claim Google certification or Play Store availability unless independently verified.
- Show incompatible Play Store apps with a clear **“Cihazınızla uyumlu değil”** state and hide installation actions when compatibility checks fail.
- Build a compatibility layer/checker for ABI, Android API level, RAM, graphics capabilities, device features, and known runtime limitations.
- Plan tablet essentials: app drawer, settings, notifications, quick settings, file manager, browser, Wi-Fi/Ethernet, Bluetooth, audio, and input configuration.
- Support DualShock 4, keyboard, and mouse navigation. The PS4 has no built-in touchscreen, so touch-first interaction cannot be assumed.

## Compatibility and release gates

Do not publish or recommend flashing a build until the following are tested on actual PS4 hardware:

1. Boot handoff and recovery path.
2. Kernel and storage mounting.
3. HDMI display, GPU acceleration, and graphics stability.
4. Wi-Fi, Ethernet, Bluetooth, audio, controller, keyboard, and mouse.
5. Android package installation and app launch.
6. Google sign-in and Play Store behavior, including device certification status.
7. Reboot, shutdown, persistence, and upgrade behavior.

A successful package build or static validation is **not** proof of a successful PS4 boot.

## Upstream technical base

- Project: [odiecay/android-tv-ps4](https://github.com/odiecay/android-tv-ps4)
- Initial reference: [v1.1](https://github.com/odiecay/android-tv-ps4/tree/v1.1)
- Upstream documents describe Android TV 13 (API 33), a PS4 Linux kernel, native x86/x86-64 app execution, and an ARM translation component. These are inherited project claims and must be rechecked against the exact source/assets used here.
- The upstream build documentation states that the repository is not a complete AOSP/BRTDTV build tree: Android system images, base initramfs, graphics binaries, and third-party APKs are external inputs. This project must preserve input provenance and hashes rather than imply a fully reproducible AOSP build.

## Work plan

- [ ] Audit upstream source, license, build inputs, and release assets.
- [ ] Create an isolated tablet branch/layout without modifying the upstream repository.
- [ ] Define the tablet shell, navigation model, and controller focus behavior.
- [ ] Implement and test the compatibility reporting model.
- [ ] Validate Play Store/GMS feasibility and certification limitations.
- [ ] Add automated host-side tests and a reproducible build workflow where inputs permit.
- [ ] Produce a test package only after the boot chain and hardware requirements are understood.

## Repository rules

- Keep upstream attribution and license notices.
- Never commit Google account data, signing keys, private tokens, or personal device logs.
- Record hashes and provenance for external binaries and runtime assets.
- Keep generated packages and build artifacts separate from source.
- Preserve the upstream Android TV project; this repository is a separate tablet adaptation.
