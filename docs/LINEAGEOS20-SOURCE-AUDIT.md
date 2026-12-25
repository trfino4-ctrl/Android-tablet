# LineageOS 20 x86_64 source readiness

**Target:** LineageOS 20.0 · Android 13 / API 33 · x86_64 · PS4 Slim CUH-2016 / firmware 11.50

## Official source branch is available

The official LineageOS source manifest repository is:

- Repository: https://github.com/LineageOS/android
- Branch: `lineage-20.0`
- Manifest revision observed on 2026-12-25: `94db818db9400ddc7e53ae20f2247278d89c259a`
- The manifest's default source revision is `refs/heads/lineage-20.0`.
- Its AOSP remote is pinned to `refs/tags/android-13.0.0_r75`.
- The manifest includes the generic `device/generic/x86_64` project.

This confirms that the official Android 13 / LineageOS 20 source branch can be initialized. It does **not** provide a ready-to-install PS4 image. The generic x86_64 project in the manifest is not a PS4 board configuration or proof of PS4 hardware support.

## PS4 / PC device-tree check

The separate official repository `LineageOS/android_device_pc_basic_x86_64_pc` has no `lineage-20.0` branch. Its published branches begin at `lineage-22.2`. The documented boot instructions use a standard PC, GRUB, and conventional disk partitions. Those instructions and newer-branch sources are not a drop-in PS4 / LineageOS 20 solution.

## Other candidates

| Candidate | What it provides | Why it is not the PS4 ROM |
|---|---|---|
| Official LineageOS 20 source manifest | Android 13 / LineageOS 20 framework and platform source | Requires a PS4-specific product, device and vendor integration |
| Official basic x86_64 PC device tree | A minimal generic PC product on newer LineageOS branches | No LineageOS 20 branch; conventional PC boot and partition assumptions |
| Waydroid LineageOS 20 x86_64 | Android 13 system/vendor images for a Waydroid target | Uses Waydroid-specific container patches and host-kernel integration |
| LineageOS emulator build | Emulator-compatible Android/LineageOS images | Does not include PS4 GPU, storage, input, network, audio, or boot integration |
| Android TV for PS4 | PS4-oriented Android TV reference project and kernel/boot work | The UI and system distribution are Android TV, which is expressly not the requested result |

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

The workflow `.github/workflows/lineage20-source-preflight.yml` initializes the official manifest, validates the Android 13 base revision and records the available PC device-tree branches. It does not sync all Android projects or build a ROM.

## References

- https://github.com/LineageOS/android/tree/lineage-20.0
- https://github.com/LineageOS/android_device_pc_basic_x86_64_pc
- https://github.com/waydroid/docs/blob/master/development/compile-waydroid-lineage-os-based-images.md
- https://lineageos.github.io/lineage_wiki/emulator.html
