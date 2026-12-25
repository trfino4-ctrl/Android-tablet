# APEX Web — Android 15 / LineageOS 22.2

## User-visible requirement

Opening the APEX website starts the APEX boot manager automatically. The guest must render inside the same page. There is no external runtime link, nested tab, embedded third-party website, or manual boot button.

## Ownership boundary

APEX owns:
- The web interface and display surface.
- The browser feature checks and boot manager.
- Runtime configuration, asset discovery, boot orchestration, diagnostics and error reporting.
- The website-to-engine integration and future input mapping.

APEX does not claim ownership of the emulator engine or the LineageOS system image.

## Selected engine

The initial engine candidate is QEMU-WASM:
- Source: https://github.com/ktock/qemu-wasm
- Pinned source commit: `0ef7b4e2814b231705d8371dd7997f5b72e70baf`
- QEMU version: `8.2.0`
- Build target: `aarch64-softmmu`
- License: GPL-2.0 for QEMU as a whole; individual source files and bundled components retain their own licenses.

The pinned source is fetched by the APEX GitHub Actions build. We do not copy the QEMU web demo or its UI into APEX. Our page, boot manager and integration are authored in this repository.

The engine build workflow attempts an Emscripten SDL2 canvas build. Compilation does not prove that the LineageOS graphics stack works in the browser. The generated engine bundle must be tested separately.

## Selected guest image candidate

Candidate source: https://github.com/jqssun/android-lineage-qemu/releases/tag/v2025.10.11

Candidate package:
`UTM-VM-lineage-22.2-20251011-jqssun-virtio_arm64only.zip`

This is a QEMU VM image candidate targeting `virtio_arm64only`, not an APEX-owned ROM. Its archive contents, redistribution rights, disk layout, firmware requirements and QEMU-WASM compatibility must be checked before use. The archive is approximately 959 MB and has not been downloaded, extracted or tested by this change.

## Automatic boot flow

1. APEX loads its own boot manager when the page loads.
2. The boot manager checks browser capabilities, including secure context, WebAssembly, WebGL2, SharedArrayBuffer and cross-origin isolation.
3. It reads the local APEX engine and guest-image manifests.
4. When a compiled QEMU-WASM bundle and a prepared guest image are deployed, the manager imports the local engine and starts the virtual machine on the page canvas.

If the engine or image is not present, the page reports the exact missing stage. It never redirects to a third-party website and never fakes a successful Android boot.

## Current verified status

- APEX UI and automatic boot-manager entry point: implemented in this branch.
- WasmDroid link and submodule: removed from this branch.
- QEMU-WASM upstream source: commit pinned.
- QEMU-WASM build workflow: added, not yet proven successful.
- SDL2/Canvas rendering: planned and not yet verified.
- LineageOS 22.2 VM archive: identified as a candidate, not integrated.
- Actual Android boot, Android home screen, touch input and mobile performance: not verified.

A successful CI compile of QEMU-WASM would verify only that the engine bundle compiles. It would not prove a LineageOS boot.
