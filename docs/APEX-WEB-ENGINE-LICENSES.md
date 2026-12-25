# APEX Web — third-party engine notices

## QEMU-WASM

APEX uses the upstream QEMU-WASM source as an external emulator engine candidate.

- Project: https://github.com/ktock/qemu-wasm
- Pinned source commit: `0ef7b4e2814b231705d8371dd7997f5b72e70baf`
- Reported QEMU version: `8.2.0`
- QEMU license: GNU General Public License, version 2 (GPL-2.0)
- Source license file: `COPYING` in the pinned upstream source tree.

This repository does not claim that QEMU or its upstream browser demo is APEX-owned. The upstream engine is fetched at the pinned commit for CI compilation. QEMU source files and any linked components retain their original copyright and license notices. Before distributing a compiled engine bundle, APEX must include the corresponding license texts, source offer/access and any notices required by the licenses of the exact components in that build.

## LineageOS guest image candidate

- Project: https://github.com/jqssun/android-lineage-qemu
- Candidate release: `v2025.10.11`
- Candidate asset: `UTM-VM-lineage-22.2-20251011-jqssun-virtio_arm64only.zip`

The archive is not included in this repository. Its provenance and redistribution terms must be reviewed before APEX redistributes it. LineageOS trademarks, source notices and third-party firmware notices remain with their respective owners.

## APEX-authored components

The APEX page, boot manager, manifests, build orchestration and integration code in this repository are maintained as APEX project code. They are separate from the external engine and guest image.
