#!/usr/bin/env bash
set -euo pipefail

# Builds the real Android 13 / LineageOS 20 ARM64 VirtIO guest.
# Requires a provisioned Linux x86_64 builder with repo, Java and Android
# build dependencies installed, >=250 GiB free disk recommended.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORKSPACE="${LINEAGE20_WORKSPACE:-$ROOT/.build/lineage20}"
SRC="$WORKSPACE/android"
OUT="$ROOT/out/lineage20-arm64"
BRANCH="lineage-20"
TARGET="virtio_arm64only"
JOBS="${BUILD_JOBS:-$(nproc)}"
SYNC_JOBS="${SYNC_JOBS:-8}"

command -v repo >/dev/null 2>&1 || {
  echo "ERROR: repo tool is required on the Android builder." >&2
  exit 2
}
command -v java >/dev/null 2>&1 || {
  echo "ERROR: Java is required on the Android builder." >&2
  exit 2
}
mkdir -p "$WORKSPACE" "$OUT"

if [ ! -d "$SRC/.repo" ]; then
  mkdir -p "$SRC"
  repo init -u https://github.com/LineageOS/android.git \
    -b "$BRANCH" --git-lfs --no-clone-bundle --depth 1 \
    -g default,-mips
fi

cd "$SRC"
repo sync -c --prune --force-sync --fail-fast --retry-fetches=8 -j "$SYNC_JOBS"

# The LineageOS lineage-20 device tree provides lineage_virtio_arm64only.
# breakfast triggers the standard roomservice dependency resolution.
source build/envsetup.sh
export AB_OTA_UPDATER=false
breakfast "$TARGET" user

test -f "device/virt/virtio_arm64only/lineage_virtio_arm64only.mk" || {
  echo "ERROR: LineageOS 20 VirtIO ARM64-only product was not synced." >&2
  exit 3
}
test -f "device/virt/virtio-common/device-common.mk" || {
  echo "ERROR: LineageOS 20 VirtIO common device tree was not synced." >&2
  exit 3
}

m -j"$JOBS" vm-utm-zip otapackage

mapfile -t bundles < <(find "out/target/product/$TARGET" -type f -name 'UTM-VM-*.zip' -print)
mapfile -t otas < <(find "out/target/product/$TARGET" -maxdepth 1 -type f -name '*ota*.zip' -print)
[ "${#bundles[@]}" -gt 0 ] || {
  echo "ERROR: vm-utm-zip completed without a UTM bundle." >&2
  exit 4
}
[ "${#otas[@]}" -gt 0 ] || {
  echo "ERROR: otapackage completed without an OTA package." >&2
  exit 5
}

cp -f "${bundles[@]}" "${otas[@]}" "$OUT/"
(
  cd "$OUT"
  sha256sum ./*.zip > SHA256SUMS
  find . -maxdepth 1 -type f -printf '%f %s bytes\n' | sort
)
echo "LineageOS 20 guest build outputs are staged at: $OUT"
echo "NOTE: This is a QEMU/UTM ARM64 guest build, not yet the final browser boot image."
