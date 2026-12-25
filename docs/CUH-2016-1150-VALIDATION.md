# CUH-2016 / firmware 11.50 validation

## Reported hardware

- Console: PS4 Slim CUH-2016.
- Firmware: 11.50.
- GoldHEN: active.
- Southbridge: Belize, as reported by the user; not yet confirmed from diagnostics.
- Wi-Fi/Bluetooth chipset: unknown until SDIO IDs are available.

Do not infer the southbridge or Wi-Fi chipset from the CUH model alone.

## Current software status

The requested target is LineageOS 20.0 / Android 13 / x86_64 with a normal Android handheld/tablet interface. No compatible LineageOS 20 PS4 system image or complete PS4 device tree has been built yet.

The PS4 Linux 6.15.4 kernel has passed a GitHub Actions compile check. That result does not prove that the LineageOS system image, graphics, networking, audio, storage, or console boot path works.

## Required validation once the correct system image exists

1. Preserve the normal PS4 system and all user data. Do not repartition or format the internal drive.
2. Verify the SHA-256 and size of every downloaded source image and build input.
3. Confirm the southbridge from a trusted device diagnostic log.
4. Record the Wi-Fi/Bluetooth SDIO IDs.
5. Boot the LineageOS 20 build through the project's PS4 boot integration.
6. Capture the PS4 boot log and Android logcat output.
7. Validate HDMI/display, GPU acceleration, internal storage, DualShock 4 input, USB, Wi-Fi, Ethernet, Bluetooth, and audio.
8. Confirm the system returns to the normal PS4 environment without data loss.
9. Only after all gates pass, package the validated build as an installable PKG.

## Release rule

A successful kernel CI run, an APK build, a system image file, or a PKG structure/checksum check is not equivalent to a successful console boot. Do not mark the target as working until it has been tested on the actual CUH-2016 / 11.50 console.
