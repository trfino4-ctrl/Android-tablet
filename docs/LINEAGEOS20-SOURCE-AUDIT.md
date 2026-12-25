# LineageOS 20 x86_64 source readiness

**Target:** LineageOS 20.0 · Android 13 / API 33 · x86_64 · PS4 Slim CUH-2016 / firmware 11.50

## Result of the source check

No verified, ready-to-use LineageOS 20 x86_64 bare-metal PS4 target has been identified.

| Candidate | What it provides | Why it is not the PS4 ROM |
|---|---|---|
| Official LineageOS basic x86_64 PC device tree | A minimal generic PC product | The published branches currently begin at LineageOS 22.2; its documented boot path expects GRUB and conventional PC partitions |
| Waydroid LineageOS 20 x86_64 | Android 13 system/vendor images for a Waydroid target | It uses Waydroid-specific container patches and host-kernel integration |
| LineageOS emulator build | Emulator-compatible Android/LineageOS images | It does not include PS4 GPU, storage, input, network, audio, or boot integration |
| Android TV for PS4 | A working PS4-oriented Android TV reference project and kernel/boot work | The UI and system distribution are Android TV, which is expressly not the requested result |

## Required engineering work

A real LineageOS 20 PS4 build needs a dedicated x86_64 product/device configuration, not just a launcher APK. At minimum, the source tree must provide:

1. A reproducible LineageOS 20 / Android 13 product definition.
2. A PS4-specific BoardConfig and partition/image layout compatible with the existing PS4 app handoff.
3. An initramfs and init configuration that start Android from the PS4 kernel without rewriting the console's normal storage layout.
4. Vendor and graphics integration for the PS4 GPU, storage, USB/controller input, audio, and networking.
5. A system image that boots with the pinned PS4 kernel and passes real-console validation.

The project's Android launcher prototype cannot replace these system-level pieces.

## Build policy

Until those inputs exist and are verified:

- keep the target fixed at Android 13 / LineageOS 20;
- keep the PS4 kernel validation separate from the Android system build;
- do not download or rebuild the Android TV package as a substitute;
- do not publish a fake or partially assembled ROM/PKG;
- do not format or repartition the PS4 internal drive.

## References

- https://github.com/LineageOS/android_device_pc_basic_x86_64_pc
- https://github.com/waydroid/docs/blob/master/development/compile-waydroid-lineage-os-based-images.md
- https://lineageos.github.io/lineage_wiki/emulator.html
