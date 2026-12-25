#!/usr/bin/env bash
set -euo pipefail

# Builds the real Android 13 / LineageOS 20 ARM64 VirtIO guest.
# Requires a provisioned Linux x86_64 builder. Plan for at least 300 GiB
# free disk; 32 GiB RAM is recommended and more may reduce build time.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORKSPACE="${LINEAGE20_WORKSPACE:-$ROOT/.build/lineage20}"
SRC="$WORKSPACE/android"
OUT="$ROOT/out/lineage20-arm64"
BRANCH="lineage-20.0"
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

# A LineageOS 18.1+ emulator/VM build is documented at roughly 300 GB.
# Use a 300 GiB free-space floor to avoid starting a build that will run
# out of storage. Larger trees, mirrors and caches need additional space.
AVAILABLE_KB="$(df -Pk "$WORKSPACE" | awk 'NR==2 {print $4}')"
MIN_FREE_KB=314572800
if [ "$AVAILABLE_KB" -lt "$MIN_FREE_KB" ]; then
  echo "ERROR: Need at least 300 GiB free disk; currently available: $((AVAILABLE_KB / 1024 / 1024)) GiB." >&2
  exit 6
fi

mkdir -p "$SRC"
cd "$SRC"

if [ ! -d ".repo" ]; then
  repo init -u https://github.com/LineageOS/android.git \
    -b "$BRANCH" --git-lfs --no-clone-bundle --depth 1 \
    -g default,pdk,-mips
fi

repo sync -c --prune --force-sync --fail-fast --retry-fetches=8 -j "$SYNC_JOBS"

if [ ! -f "build/envsetup.sh" ]; then
  echo "ERROR: build/envsetup.sh is missing after repo sync." >&2
  echo "Workspace: $PWD" >&2
  echo "Manifest projects matching build/make:" >&2
  repo list | grep -E '(^| )build/make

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
 || true
  echo "build/ directory contents:" >&2
  ls -la build 2>&1 || true
  echo "Manifest build/make entry:" >&2
  grep -n -A8 -B2 'path="build/make"' .repo/manifests/default.xml 2>&1 || true
  exit 7
fi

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
