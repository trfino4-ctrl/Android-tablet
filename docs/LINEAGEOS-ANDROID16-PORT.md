# LineageOS 16 port for PS4 Slim CUH-2016 / GoldHEN 11.50

## Goal

Boot a native LineageOS-based Android system on the PS4 Slim CUH-2016, without presenting a Linux desktop. Linux is the low-level kernel/boot environment; Android init and the LineageOS userspace are the visible operating system.

The user wants the cleanest and smoothest Android version that can be supported by this hardware. Android 16 is the current upstream research target because the current odiecay/android-tv-ps4 README says its Android 16 port uses LineageOS and the Strawberry PS4 Linux kernel. This is a research target, not a claim that a CUH-2016 build is ready.

## Upstream references

- Android TV for PS4: https://github.com/odiecay/android-tv-ps4
- Current upstream README: https://github.com/odiecay/android-tv-ps4
- Strawberry PS4 Linux kernel: https://gitlab.com/rmuxnet/linux
- Earlier Android 13 release notes and boot implementation remain useful for understanding the PS4 launcher / GoldHEN handoff, but Android 13 b132 is based on BRTDTV Android TV x86 and is not the LineageOS 16 system image.

## Target hardware

- Console: PS4 Slim CUH-2016
- Firmware: 11.50
- GoldHEN: active (user-reported)
- Southbridge: Belize (user-reported; must be verified from a hardware log)
- Wi-Fi / Bluetooth chipset: unknown until SDIO IDs or hardware.txt are captured

## Known blockers — do not claim a boot yet

1. The upstream Android 16 package is not publicly released according to its README.
2. Upstream says Android 16 playback was verified on Aeolia during development; Belize and Baikal still need confirmation with the release package.
3. The current public Android 13 b132 PKG is not LineageOS and must not be relabelled or treated as the Android 16 LineageOS image.
4. The Android 16 system image, matching initramfs/runtime assets, Strawberry kernel revision/configuration, and reproducible package inputs must be obtained and pinned before building.
5. The PS4 boot handoff and 11.50 firmware offsets must be checked against the exact upstream version used. A successful CI build or PKG validation is not proof of boot on CUH-2016.

## Porting sequence

1. Obtain and pin the upstream Android 16 LineageOS runtime and Strawberry kernel inputs, preserving upstream licences and hashes.
2. Confirm the kernel/bootloader supports firmware 11.50 and the CUH-2016 southbridge.
3. Identify the actual southbridge and SDIO Wi-Fi/Bluetooth IDs from a hardware diagnostic log.
4. Build a test PKG on a separate branch, preserving the existing Android 13 branch and all user data.
5. Run static/package validation and publish logs and checksums.
6. Only after the package is validated, install and test it on the physical console; capture boot, display, storage, input, audio and network results.
7. Do not format, repartition, or overwrite the PS4 internal drive as part of this port. Keep a recoverable path back to the normal PS4 system.

## Status

Research branch created from `android13-cuh2016-1150`. No LineageOS PKG has been built or booted yet. The next engineering prerequisite is obtaining the unpublished Android 16 runtime/build inputs and verifying the Strawberry kernel's exact 11.50 + Belize support.
