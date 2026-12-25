#!/usr/bin/env bash
set -euo pipefail

: "${QEMU_SOURCE_DIR:=/qemu}"
: "${APEX_OUTPUT_DIR:=/apex/dist/engine}"
: "${BUILD_JOBS:=2}"

cd /build

# Keep compile-time C/C++ options separate from Emscripten link settings.
# The previous build put pthread/ES-module flags in EXTRA_CFLAGS only.
EXTRA_CFLAGS="-O3 -g -Wno-error=unused-command-line-argument -matomics -mbulk-memory -DNDEBUG -DG_DISABLE_ASSERT -D_GNU_SOURCE"
EXTRA_LDFLAGS="-pthread -sPTHREAD_POOL_SIZE=4 -sPROXY_TO_PTHREAD=1 -sASYNCIFY=1 -sASYNCIFY_IMPORTS=ffi_call_js -sFORCE_FILESYSTEM -sALLOW_TABLE_GROWTH -sTOTAL_MEMORY=3072MB -sWASM_BIGINT -sMALLOC=mimalloc -sUSE_SDL=2 -sEXPORT_ES6=1 -sEXPORTED_RUNTIME_METHODS=getTempRet0,setTempRet0,addFunction,removeFunction,TTY,FS --js-library=/build/node_modules/xterm-pty/emscripten-pty.js"

emconfigure "${QEMU_SOURCE_DIR}/configure" \
  --static \
  --target-list=aarch64-softmmu \
  --cpu=wasm32 \
  --cross-prefix= \
  --without-default-features \
  --enable-system \
  --enable-sdl \
  --enable-virtfs \
  --with-coroutine=fiber \
  --extra-cflags="${EXTRA_CFLAGS}" \
  --extra-cxxflags="${EXTRA_CFLAGS}" \
  --extra-ldflags="${EXTRA_LDFLAGS}"

emmake make -j"${BUILD_JOBS}" qemu-system-aarch64

# Keep nested pthread startup errors visible in APEX logs instead of rethrowing opaque ErrorEvent.
python3 - <<'PY'
from pathlib import Path
p = Path("/build/qemu-system-aarch64")
s = p.read_text()
old = """worker.onerror = e => {
   var message = "worker sent an error!";
   err(`${message} ${e.filename}:${e.lineno}: ${e.message}`);
   throw e;
  };"""
new = """worker.onerror = e => {
   var details = [];
   if (e && e.message) details.push("message=" + e.message);
   if (e && e.type) details.push("type=" + e.type);
   if (e && e.filename) details.push("file=" + e.filename);
   if (e && e.lineno) details.push("line=" + e.lineno);
   if (e && e.colno) details.push("column=" + e.colno);
   if (e && e.error && e.error.stack) details.push("stack=" + e.error.stack);
   err("QEMU pthread worker failed: " + (details.join(" | ") || "no browser error details; check worker request/CSP/CORS"));
   if (e && typeof e.preventDefault === "function") e.preventDefault();
  };"""
if old not in s:
    raise SystemExit("Expected Emscripten pthread worker error handler was not found")
p.write_text(s.replace(old, new, 1))
PY

# Preserve the original rejection reason from Emscripten pthread workers.
python3 - "/build/qemu-system-aarch64.worker.js" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_text()
old = """self.onunhandledrejection = (e) => {
  throw e.reason || e;
};"""
new = """self.onunhandledrejection = (e) => {
  const reason = e && e.reason;
  let detail = "unknown rejection";
  if (reason && typeof reason === "object") {
    detail = [reason.name, reason.message, reason.stack].filter(Boolean).join(" | ");
  } else if (reason !== undefined) {
    detail = String(reason);
  }
  console.error("APEX QEMU pthread unhandled rejection:", detail);
  throw new Error("APEX QEMU pthread unhandled rejection: " + detail);
};"""
if old not in s:
    raise SystemExit("Expected pthread rejection handler not found in generated worker")
p.write_text(s.replace(old, new, 1))
PY
mkdir -p "${APEX_OUTPUT_DIR}/firmware"
test -s /build/qemu-system-aarch64
test -s /build/qemu-system-aarch64.wasm
test -s /build/qemu-system-aarch64.worker.js

# Bundle matching AArch64 UEFI firmware from the pinned QEMU source tree.
EDK2_ARCHIVE="${QEMU_SOURCE_DIR}/pc-bios/edk2-aarch64-code.fd.bz2"
test -s "${EDK2_ARCHIVE}"
python3 - "${EDK2_ARCHIVE}" "${APEX_OUTPUT_DIR}/firmware/edk2-aarch64-code.fd" <<'PY'
import bz2
import pathlib
import sys

source = pathlib.Path(sys.argv[1])
target = pathlib.Path(sys.argv[2])
with bz2.open(source, "rb") as stream, target.open("wb") as output:
    while chunk := stream.read(1024 * 1024):
        output.write(chunk)
if target.stat().st_size == 0:
    raise SystemExit("UEFI firmware extraction produced an empty file")
PY

cp /build/qemu-system-aarch64 "${APEX_OUTPUT_DIR}/qemu-system-aarch64.js"
cp /build/qemu-system-aarch64.wasm "${APEX_OUTPUT_DIR}/qemu-system-aarch64.wasm"
cp /build/qemu-system-aarch64.worker.js "${APEX_OUTPUT_DIR}/qemu-system-aarch64.worker.js"

# Emscripten emits an extensionless dynamic import for the pthread module.
# Static hosts such as Render require the real .js asset path (and MIME type).
python3 - "/build/qemu-system-aarch64.worker.js" <<'PYWORKER'
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_text()
old = "import('./qemu-system-aarch64')"
new = "import('./qemu-system-aarch64.js')"
if old not in s:
    raise SystemExit("Expected extensionless pthread module import was not found")
p.write_text(s.replace(old, new, 1))
PYWORKER
# Publish the patched worker, not the stale copy made before the patch.
cp /build/qemu-system-aarch64.worker.js "${APEX_OUTPUT_DIR}/qemu-system-aarch64.worker.js"
test -s "${APEX_OUTPUT_DIR}/qemu-system-aarch64.worker.js"
grep -Fq "import('./qemu-system-aarch64.js')" "${APEX_OUTPUT_DIR}/qemu-system-aarch64.worker.js"
cp "${QEMU_SOURCE_DIR}/COPYING" "${APEX_OUTPUT_DIR}/QEMU-COPYING"
cp "${QEMU_SOURCE_DIR}/LICENSE" "${APEX_OUTPUT_DIR}/QEMU-LICENSE"
cp "${QEMU_SOURCE_DIR}/pc-bios/edk2-licenses.txt" "${APEX_OUTPUT_DIR}/firmware/EDK2-LICENSES.txt"

(
  cd "${APEX_OUTPUT_DIR}"
  sha256sum qemu-system-aarch64.js qemu-system-aarch64.wasm qemu-system-aarch64.worker.js firmware/edk2-aarch64-code.fd > SHA256SUMS
)
