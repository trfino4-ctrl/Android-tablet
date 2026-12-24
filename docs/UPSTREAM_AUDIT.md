# Upstream source and build-input audit

**Reference reviewed:** [odiecay/android-tv-ps4](https://github.com/odiecay/android-tv-ps4), tag [v1.1](https://github.com/odiecay/android-tv-ps4/tree/v1.1).

## Findings from the upstream documentation

- Android runtime: Android TV 13 / API 33, based on a separately supplied BRTDTV Android TV x86 image.
- Kernel: PS4 Linux 6.15.4, with a PS4-specific boot handoff and hardware drivers.
- Graphics: Mesa/radeonsi with OpenGL ES 3.2 and Vulkan 1.1 documented by upstream.
- Application execution: native x86 and x86-64 plus an ARM translation component, as described by upstream.
- Firmware loader coverage includes 11.50–11.52, but upstream states that only firmware 13.52 on a CUH-1102A Fat console has been tested on real hardware.
- The repository does not contain a complete AOSP/BRTDTV distribution build. The Android system image, base initramfs, graphics binaries, and third-party APK inputs are external.

These are upstream statements, not independent test results from this project.

## License and reuse boundary

The v1.1 root does not contain a project-wide LICENSE file. Its CONTRIBUTING.md explicitly says there is no single project license yet and asks contributors to preserve attribution and avoid relabeling upstream code.

For that reason, this project currently:
- does not copy upstream source files or compiled binaries;
- uses the upstream documentation as an architectural reference;
- keeps original Kotlin/Compose code in this repository;
- will require a clear license/provenance decision before any upstream source or binary is redistributed.

## Tablet adaptation implications

The first launcher APK is independent of the PS4 boot chain. It can be built and unit-tested on GitHub Actions, but that does not make it a tablet ROM.

The later system integration must determine how to replace or configure the Android HOME activity while preserving:
- the existing kernel and GoldHEN handoff;
- Android userdata and package state;
- graphics, Wi-Fi, Bluetooth, audio, and controller services;
- a recovery route back to the original Android TV launcher/runtime.

No Android system image, Google APK, firmware binary, private signing key, or proprietary asset is included in this repository.
