# APEX Web to PS4 port

## Decision

Port the browser project's APEX boot-manager experience and guest-install flow into the PS4 package. Do not try to run the browser build itself as the PS4 runtime.

The browser project currently uses QEMU-WASM `aarch64-softmmu`, AArch64 UEFI firmware and a LineageOS 22.2 ARM64 UTM image. Those artifacts are browser-specific and ARM64-specific. They are not a native PS4 payload and must not be copied into the PS4 PKG.

The PS4 target remains the agreed native x86_64 stack: PS4-specific Linux kernel/initramfs, a non-TV x86_64 LineageOS 23.2 / Android 16 system image, and the APEX Tablet launcher APK.

## Port mapping

| Browser project responsibility | PS4 implementation |
|---|---|
| APEX boot manager and stage/status display | Full-screen PS4 boot-stage UI, with no APEX logo or menu |
| Browser feature and engine checks | Native package/runtime preflight checks |
| QEMU-WASM engine startup | Native PS4 Linux/Android boot handoff; no QEMU-WASM |
| ARM64 UTM ZIP selection and extraction | Verified first-install staging of the native x86_64 Android payload |
| OPFS disk storage | PS4 user-storage payload directory plus persistent ext4 userdata image |
| Worker/service-worker diagnostics | Native boot log and stage-specific failure reporting |
| Guest display canvas | Android tablet display, presented inside the requested nested tab in the tablet shell |

## Compatibility gates

1. Never package the ARM64 QEMU-WASM engine or ARM64 UTM guest as if it were a native PS4 runtime.
2. Require an x86_64 Android system image and verify its architecture and SHA-256 before packaging.
3. Require a kernel, initramfs and modules built for the same PS4 kernel release/configuration.
4. Keep first-install payload staging separate from userdata. Updates must not format or delete userdata.
5. Keep boot offline after all required assets have been staged.
6. Fail the PKG build if any required native payload is absent. Do not create a placeholder or empty `system.sfs`.
7. A successful CI package build is not a physical-console boot test.

## Current implementation boundary

The existing APEX Tablet APK and offline-storage scripts are reusable starting points. The browser's ARM64 QEMU engine, ARM64 guest image and browser-only OPFS/service-worker implementation are not reusable as PS4 runtime binaries.

The port is not complete until the native x86_64 Android image, PS4 boot handoff, initramfs integration, OpenOrbis PKG and controller-tested nested-tab UI are present. Until then, report each item as pending rather than describing the result as a ready-to-install PKG.
