# APEX Web — Android 15 / LineageOS 22.2

## User-visible requirement

Opening the APEX website starts the APEX boot manager automatically. The guest is intended to render inside the same page. There is no external runtime link, nested tab, embedded third-party website, or separate boot button.

## Ownership boundary

APEX owns:
- The web interface and display surface.
- Browser feature checks and boot manager.
- Runtime configuration, asset discovery, boot orchestration, diagnostics and error reporting.
- The one-time guest archive installer and OPFS disk serving layer.
- QEMU host-worker integration and the browser-side storage adapter.

APEX does not claim ownership of QEMU-WASM or the LineageOS system image. Their upstream licenses and notices remain applicable.

## Selected engine

The engine is upstream QEMU-WASM:
- Source: https://github.com/ktock/qemu-wasm
- Pinned source commit: `0ef7b4e2814b231705d8371dd7997f5b72e70baf`
- QEMU version: `8.2.0`
- Build target: `aarch64-softmmu`
- License: GPL-2.0 for QEMU as a whole; individual bundled components retain their own licenses.

The pinned source is built by the APEX GitHub Actions workflow. The published bundle contains the JS loader, WebAssembly binary, Emscripten pthread worker, AArch64 UEFI code firmware, SHA256 sums and license texts. The workflow run `51782343107` completed successfully; its compressed artifact is `apex-qemu-wasm-aarch64`.

The APEX page loads QEMU in its own dedicated worker. QEMU's lazy disk reader uses synchronous range requests from that worker, while the APEX service worker serves guest disk ranges from OPFS. A startup `--version` smoke check checks that the browser can instantiate the engine. A successful smoke check does not prove that the LineageOS guest boots or renders correctly.

## Selected guest image

Candidate source: https://github.com/jqssun/android-lineage-qemu/releases/tag/v2025.10.11

Candidate package:
`UTM-VM-lineage-22.2-20251011-jqssun-virtio_arm64only.zip`

This is an upstream QEMU VM image candidate targeting `virtio_arm64only`, not an APEX-owned ROM. The package is approximately 959 MB and is linked from the APEX first-run panel; APEX does not republish the archive. Its redistribution terms remain subject to the upstream project and bundled Android/LineageOS notices.

## First-run install and boot flow

1. APEX loads its own boot manager on page load and checks secure context, WebAssembly, Worker, SharedArrayBuffer, cross-origin isolation, OPFS and ZIP decompression support.
2. The APEX page loads its locally published QEMU-WASM bundle and checks the loader, WASM, pthread worker and UEFI firmware assets.
3. On a first visit, the user downloads the official upstream ARM64 ZIP and chooses that ZIP once in the APEX page.
4. The APEX installer finds `vda.qcow2`, `vdb.qcow2` and `efi_vars.fd` inside the UTM archive, streams them into Origin Private File System storage, and verifies ZIP entry sizes and CRC32 values.
5. On later visits, APEX detects the local disk files and attempts to start QEMU automatically in the same page.
6. QEMU opens the base qcow2 disks with temporary writable snapshots; the original base images are not modified. EFI NVRAM is periodically copied back to OPFS.

If a required browser feature, engine asset or guest disk is missing, APEX reports the stage rather than showing a fake Android boot.

## Current verified status

- APEX UI and automatic boot-manager entry point: implemented.
- Same-page first-run installer, ZIP/ZIP64 entry lookup, streamed extraction and CRC32 checks: implemented in code; not yet tested on the user's browser/device.
- OPFS-backed guest disk paths with byte-range responses: implemented in code; not yet verified end-to-end in a live browser.
- QEMU-WASM AArch64 compile: CI succeeded in run `51782343107`.
- Published files: JS loader, WASM binary, pthread worker, AArch64 EDK2 UEFI firmware, SHA256 sums and license notices.
- QEMU browser `--version` smoke test: wired into APEX startup, not yet observed in an actual browser session.
- LineageOS archive: identified and linked, but has not been downloaded/extracted in this session.
- Actual Android guest boot, Android home screen, touch/keyboard input, networking and mobile performance: not verified.

Current storage limitation: the guest's two qcow2 base images are protected by temporary QEMU snapshots, so Android disk changes do not persist across sessions yet. EFI NVRAM persistence is implemented separately.
