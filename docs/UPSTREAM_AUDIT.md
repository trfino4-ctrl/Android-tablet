# Upstream source and build-input audit

**Requested system:** LineageOS 20.0 / Android 13 / x86_64.

## Findings

### Official LineageOS PC target

The official LineageOS/android_device_pc_basic_x86_64_pc repository describes a minimal basic x86_64 PC device tree. Its current published branches begin at lineage-22.2; there is no published lineage-20.0 branch for this target at the time of this audit.

Its documented boot path expects a normal PC with GRUB and separate system, vendor, userdata, and metadata partitions. It is not a drop-in PS4 PKG/kexec integration and must not be used by writing or repartitioning the PS4's internal drive.

### Waydroid LineageOS 20 target

Waydroid's build documentation includes a lineage_waydroid_x86_64 target on the LineageOS 20.0 branch. That product is specifically patched and assembled for the Waydroid container environment. It is not a ready-made bare-metal PS4 image and is not accepted as the final system input.

### LineageOS emulator target

The official LineageOS emulator instructions produce emulator-compatible builds. Those are useful for application and framework development, but an emulator system image does not provide the PS4-specific kernel, GPU driver stack, init, vendor services, or hardware integration required here.

### PS4 boot/kernel reference

The odiecay/android-tv-ps4 source is retained only as a reference for the PS4 boot handoff, Linux kernel configuration/patch, and host regression fixtures. Its BRTDTV Android TV system image, launcher, and app assets are explicitly excluded from the target ROM.

The pinned PS4 Linux 6.15.4 kernel build and host regression tests have passed in CI. The Android runtime has not been built from this repository.

## Current decision

Do not substitute any of the following for the requested ROM:

- BRTDTV Android TV 13 package;
- Waydroid container system image;
- Android Studio / AVD emulator image;
- LineageOS PC desktop image built for a conventional GRUB/partitioned PC.

A dedicated LineageOS 20 x86_64 PS4 product/device tree is required. It must define the Android product, board configuration, init services, vendor integration, graphics stack, storage layout, and PS4-specific boot interface.

## Reuse and licensing

No external Android system image, Google APK, proprietary firmware binary, private signing key, or third-party app bundle is included in this repository. Any future source or binary reuse must retain its license and provenance, and must be pinned and hash-verified before it enters a release build.

## References

- https://github.com/LineageOS/android_device_pc_basic_x86_64_pc
- https://github.com/LineageOS/android_device_pc_basic_x86_64_pc/blob/lineage-24.0/README.md
- https://github.com/waydroid/docs/blob/master/development/compile-waydroid-lineage-os-based-images.md
- https://lineageos.github.io/lineage_wiki/emulator.html
- https://github.com/odiecay/android-tv-ps4
