# Android launcher prototype (not the ROM)

## Purpose

The android/ directory contains a small Android application prototype intended to explore landscape layout and controller navigation. It targets Android 13 / API 33.

It is **not** LineageOS, not a system image, and not a replacement for Android System UI or the Android framework. Installing this APK on another Android build does not turn that system into LineageOS 20.

## Prototype features

- Landscape home screen and app drawer.
- App discovery and launching through Android's package manager.
- Entry points to standard Android settings panels.
- D-pad / keyboard focus navigation suitable for a 16:9 display.

## Not part of the current ROM deliverable

- A LineageOS 20 system image.
- A PS4 product/device tree or BoardConfig.
- PS4 kernel/initramfs integration.
- SystemUI, framework, vendor, GPU, Wi-Fi, Bluetooth, or audio integration.
- Boot-tested PS4 PKG packaging.

The target ROM must use the regular LineageOS / Android interface, not an Android TV home screen or a Linux desktop. The prototype can be revisited after the actual LineageOS system image boots on the PS4.
