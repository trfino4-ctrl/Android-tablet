# CUH-2016 / firmware 11.50 validation plan

## Target reported by the user

- Console: PS4 Slim CUH-2016
- Firmware: 11.50
- GoldHEN: active
- Southbridge: Belize (user-reported; not yet confirmed from diagnostics)
- Wi-Fi / Bluetooth chipset: unknown

CUH-2016 model numbers do not by themselves prove the southbridge revision. Confirm the actual device mapping from a diagnostic log before selecting a hardware-specific kernel/module path.

## What is confirmed in source

- The public PS4 Android 16 v0.1 source has a loader entry for firmware 11.50 / 11.52.
- The v0.1 kernel includes Belize and Baikal implementation paths.
- The v0.1 maintainer's release test was on CUH-1102A / Aeolia / 13.52, not CUH-2016 / 11.50.
- Belize code being present is not a successful real-console test.

## Required diagnostics

Before a final test package can be selected, capture:
- The reported southbridge ID from the PS4/Linux hardware diagnostic output.
- Wi-Fi / Bluetooth SDIO vendor/device IDs.
- Whether the kernel initializes the PS4 GPU/display bridge.
- Whether the internal storage, controller input, USB and audio paths initialize.

Keep diagnostic files free of account details, console identifiers and other private data before sharing them.

## Test gate

No package is to be installed on the console as part of this source/CI milestone. First complete the pinned kernel build and obtain a matching non-TV LineageOS image. Any later console test must preserve the normal PS4 boot/data path. Do not format or repartition the internal drive.

A passing kernel build, package checksum, or structural PKG check is not proof that Android has booted.
