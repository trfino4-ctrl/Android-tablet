# CUH-2016 / 11.50 hardware validation

## Reported hardware

The user reports that their PS4 Slim CUH-2016 has a **Belize southbridge**. Treat Belize as the working hardware target, but verify it from the Android TV for PS4 diagnostic output before selecting or changing any kernel path. The Wi-Fi/Bluetooth chipset is still unknown; CUH model and southbridge alone do not identify it reliably.

## Upstream support status

The upstream Android TV for PS4 v1.1-b132 release lists firmware 11.50–11.52 as having loader offsets. It includes a Belize kernel path and reports that Belize Slims can reach Android, but the only maintainer-confirmed full-console test listed is a fat CUH-1102A on firmware 13.52. Therefore, CUH-2016 / 11.50 remains unverified until tested on the actual console.

## Required identification

After launching the original b132 package, collect the upstream diagnostics:

- `/user/app/ps4-android/logs/launcher.log`
- `hardware.txt` or the `AndroidTV-PS4-logs` folder on a FAT32/exFAT USB drive, if the Linux handoff progresses far enough.
- Confirmed `Southbridge: Belize` entry and SDIO IDs for Wi-Fi/Bluetooth.

The upstream hardware guide says the launcher records the southbridge in its log and the Linux boot log reports it as `Southbridge:`. The `Hardware:` line identifies the SDIO chip.

## Safe validation sequence

1. Preserve the normal PS4 system and user data. Do not repartition or format the drive.
2. Verify the downloaded PKG's exact size and SHA-256 against the upstream release.
3. Install and launch the unmodified b132 package using the upstream instructions.
4. Allow the documented first-start window; do not interrupt a visible setup process.
5. Record the exact last screen/error and collect logs.
6. If Android starts, validate HDMI, internal storage, controller input, USB, Wi-Fi, Ethernet, Bluetooth and audio.
7. Only after a successful base boot should tablet UI work begin.

## Do not infer success

A firmware offset in the package means the loader has a candidate path for that firmware. It does not prove that the target Slim's GPU, storage, display, networking and audio all work. A successful PKG checksum or package validation is not a boot test.

## Upstream references

- [Compatibility](https://github.com/odiecay/android-tv-ps4/blob/main/docs/COMPATIBILITY.md)
- [Hardware support](https://github.com/odiecay/android-tv-ps4/blob/main/docs/HARDWARE.md)
- [Build inputs](https://github.com/odiecay/android-tv-ps4/blob/main/docs/BUILD.md)
- [Installation](https://github.com/odiecay/android-tv-ps4/blob/main/docs/INSTALL.md)
