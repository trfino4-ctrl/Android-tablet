#!/usr/bin/env bash
set -euo pipefail

: "${QEMU_SOURCE_DIR:=/qemu}"
: "${APEX_OUTPUT_DIR:=/apex/dist/engine}"
: "${BUILD_JOBS:=2}"

cd /build

EXTRA_CFLAGS="-O3 -g -Wno-error=unused-command-line-argument -matomics -mbulk-memory -DNDEBUG -DG_DISABLE_ASSERT -D_GNU_SOURCE -sASYNCIFY=1 -pthread -sPROXY_TO_PTHREAD=1 -sFORCE_FILESYSTEM -sALLOW_TABLE_GROWTH -sTOTAL_MEMORY=3072MB -sWASM_BIGINT -sMALLOC=mimalloc -sUSE_SDL=2 --js-library=/build/node_modules/xterm-pty/emscripten-pty.js -sEXPORT_ES6=1 -sASYNCIFY_IMPORTS=ffi_call_js"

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
  --extra-ldflags="-sUSE_SDL=2 -sEXPORTED_RUNTIME_METHODS=getTempRet0,setTempRet0,addFunction,removeFunction,TTY,FS"

emmake make -j"${BUILD_JOBS}" qemu-system-aarch64

mkdir -p "${APEX_OUTPUT_DIR}"
test -s /build/qemu-system-aarch64
test -s /build/qemu-system-aarch64.wasm
cp /build/qemu-system-aarch64 "${APEX_OUTPUT_DIR}/qemu-system-aarch64.js"
cp /build/qemu-system-aarch64.wasm "${APEX_OUTPUT_DIR}/qemu-system-aarch64.wasm"
if [ -f /build/qemu-system-aarch64.worker.js ]; then cp /build/qemu-system-aarch64.worker.js "${APEX_OUTPUT_DIR}/"; fi
if [ -f /build/qemu-system-aarch64.data ]; then cp /build/qemu-system-aarch64.data "${APEX_OUTPUT_DIR}/"; fi
cp "${QEMU_SOURCE_DIR}/COPYING" "${APEX_OUTPUT_DIR}/QEMU-COPYING"
cp "${QEMU_SOURCE_DIR}/LICENSE" "${APEX_OUTPUT_DIR}/QEMU-LICENSE"
(
  cd "${APEX_OUTPUT_DIR}"
  sha256sum qemu-system-aarch64.js qemu-system-aarch64.wasm > SHA256SUMS
)
