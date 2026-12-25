# LineageOS 23.2 (Android 16) for PS4 Slim

**Target:** PS4 Slim CUH-2016 · GoldHEN 11.50 · Belize (reported, not yet verified)

The goal is a normal LineageOS Android interface on PS4. The visible system must not be Android TV, a Linux desktop, or a store bundle. The PS4-specific Linux kernel and boot handoff remain underneath Android because LineageOS runs on the Linux kernel.

## Current engineering status

This branch is at the **port preparation and kernel-CI stage**. It does not contain a bootable LineageOS image or an installable PKG yet.

The public PS4 Android 16 v0.1 release is useful because it publishes PS4 boot/launcher sources and a pinned Linux 7.2.11 kernel source. Its Android base is LineageOS 23.2, but the released product is explicitly an **Android TV** build: it uses an x86_64 TV image and adds Android TV Home / TV Recommendations. That package is not our deliverable and must not be renamed or presented as plain LineageOS.

## Target platform

- Android: **LineageOS 23.2 / Android 16**
- Architecture: x86_64
- PS4 kernel base: upstream PS4 Android 16 v0.1 kernel source, Linux 7.2.11
- Console: PS4 Slim CUH-2016
- Firmware: 11.50
- GoldHEN: active (user-reported)
- Southbridge: Belize (user-reported; device confirmation still required)
- Wi-Fi / Bluetooth: exact SDIO chipset unknown

The upstream v0.1 loader source contains an 11.50/11.52 firmware-offset selection. This is source-level coverage, not proof that this console has booted. The v0.1 maintainer's physical release testing was on a CUH-1102A / Aeolia / 13.52; Belize paths were included but were not confirmed by the maintainer on a physical Slim/Pro.

## Product rules

1. Ship plain LineageOS Android UI only. No Android TV home, TV app bundle, PC desktop shell, or extra store bundle.
2. Keep the PS4 kernel, display/GPU support, storage, controller and GoldHEN handoff matched to the target hardware.
3. Build from pinned sources and publish checksums and test evidence.
4. Do not format, repartition or overwrite the PS4 internal drive for this port.
5. A kernel build, GitHub Actions green check, or PKG structure validation is not a successful console boot.

## Build stages

- [x] Record the target model, firmware and requested OS.
- [x] Identify the public PS4 Android 16 v0.1 source and kernel release.
- [x] Confirm that the v0.1 loader source contains an 11.50 firmware entry.
- [x] Document why the published v0.1 Android TV system is not the final OS.
- [ ] Verify the actual southbridge and Wi-Fi / Bluetooth chipset.
- [ ] Build and validate the pinned PS4 Linux 7.2.11 kernel in GitHub Actions.
- [ ] Obtain/build a matching **non-TV** LineageOS x86_64 system image.
- [ ] Integrate Android init, graphics, audio, input and storage with the PS4 kernel/initramfs.
- [ ] Build a separate test PKG and validate it without touching the normal PS4 system.
- [ ] Test boot and core hardware on the actual CUH-2016 / 11.50 console.

## References

- [PS4 Android 16 v0.1 source and release](https://github.com/odiecay/android-tv-ps4/releases/tag/v0.1)
- [v0.1 build guide](https://github.com/odiecay/android-tv-ps4/blob/v0.1/releases/android16/BUILD.md)
- [v0.1 hardware status](https://github.com/odiecay/android-tv-ps4/blob/v0.1/releases/android16/STATUS.md)
- [11.50 loader source entry](https://github.com/odiecay/android-tv-ps4/blob/v0.1/releases/release-1.0/loader-source/linux/magic.h)
- [PS4 kernel source archive](https://github.com/odiecay/android-tv-ps4/releases/download/v0.1/linux-7.2.11-androidtv-ps4-v0.1.tar.xz)


## APEX Tablet PS4 offline port

The active offline-port work is on [`apex-ps4-offline`](https://github.com/trfino4-ctrl/Android-tablet/tree/apex-ps4-offline). It targets the PS4 Slim CUH-2016 / GoldHEN 11.50 and a standard, non-TV x86_64 LineageOS 23.2 / Android 16 interface.

The first offline-storage layer is implemented under `ps4-runtime/storage/`:
- Verified package payload files are staged once under `/user/app/apex-tablet`.
- Android's writable data is a sparse ext4 `data.img` file (32 GiB logical capacity by default), created only on first setup.
- Later starts reuse the same data image. Existing or damaged userdata is not automatically formatted, replaced or deleted.
- Host regression tests cover first installation, repeated launch, interrupted setup and preservation of existing userdata.

See [the offline port and current release gates](docs/APEX-PS4-OFFLINE.md).

**This is not yet a ready-to-install PKG.** The non-TV LineageOS x86_64 system image, native PS4 launcher/payload wiring, matching kernel/initramfs integration, OpenOrbis PKG assembly and physical CUH-2016 / 11.50 boot test remain outstanding. Browser QEMU-WASM files are not treated as a native PS4 runtime.
