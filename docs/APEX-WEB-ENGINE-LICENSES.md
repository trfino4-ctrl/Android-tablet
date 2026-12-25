# APEX Web — third-party engine notices

## QEMU-WASM

APEX integrates the upstream QEMU-WASM source as an external emulator engine.

- Project: https://github.com/ktock/qemu-wasm
- Pinned source commit: `0ef7b4e2814b231705d8371dd7997f5b72e70baf`
- QEMU version: `8.2.0`
- Target: `aarch64-softmmu`
- QEMU license: GNU General Public License, version 2 (GPL-2.0)
- Source license file: `COPYING` in the pinned upstream source tree.
- Published build: GitHub Actions run `51782343107`, artifact `apex-qemu-wasm-aarch64`.

The published bundle includes the upstream QEMU JS/WASM output and pthread worker. QEMU source files and linked components retain their original copyright and license notices. The exact upstream source revision is pinned in the build workflow; consult it together with the included `QEMU-COPYING` and `QEMU-LICENSE` files when redistributing the binary.

## AArch64 UEFI firmware

The build extracts `pc-bios/edk2-aarch64-code.fd.bz2` from the pinned QEMU source tree and publishes the resulting `edk2-aarch64-code.fd` under `web-lineage13/runtime/engine/firmware/`. The associated upstream `edk2-licenses.txt` is published beside it as `EDK2-LICENSES.txt`. EDK2 component notices and license terms apply to this firmware.

## LineageOS guest image candidate

- Project: https://github.com/jqssun/android-lineage-qemu
- Candidate release: `v2025.10.11`
- Candidate asset: `UTM-VM-lineage-22.2-20251011-jqssun-virtio_arm64only.zip`

The archive is linked from its upstream release and is not included in this repository. Its provenance and redistribution terms must be reviewed before APEX redistributes it. LineageOS trademarks, Android source notices and third-party firmware notices remain with their respective owners.

## APEX-authored components

The APEX page, boot manager, guest archive installer, OPFS disk-serving layer, manifests, build orchestration and integration code in this repository are maintained as APEX project code. They are separate from the external engine and guest image.
