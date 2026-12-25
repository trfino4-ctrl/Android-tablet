#!/usr/bin/env bash
set -eo pipefail

# Builds the real Android 13 / LineageOS 20 ARM64 VirtIO guest.
# Requires Linux x86_64, Java 11, and at least 300 GiB free disk.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORKSPACE="${LINEAGE20_WORKSPACE:-$ROOT/.build/lineage20}"
SRC="$WORKSPACE/android"
OUT="$ROOT/out/lineage20-arm64"
BRANCH="lineage-20.0"
TARGET="virtio_arm64only"
JOBS="${BUILD_JOBS:-$(nproc)}"
SYNC_JOBS="${SYNC_JOBS:-8}"

command -v repo >/dev/null 2>&1 || { echo "ERROR: repo tool is required." >&2; exit 2; }
command -v java >/dev/null 2>&1 || { echo "ERROR: Java 11 is required." >&2; exit 2; }
java -version 2>&1 | head -n 1
mkdir -p "$WORKSPACE" "$OUT"

AVAILABLE_KB="$(df -Pk "$WORKSPACE" | awk 'NR==2 {print $4}')"
MIN_FREE_KB=314572800
if [ "$AVAILABLE_KB" -lt "$MIN_FREE_KB" ]; then
  echo "ERROR: Need at least 300 GiB free disk; available: $((AVAILABLE_KB / 1024 / 1024)) GiB." >&2
  exit 6
fi

# IMPORTANT: initialize repo from SRC, never from the project checkout root.
mkdir -p "$SRC"
cd "$SRC"
if [ ! -d ".repo" ]; then
  repo init -u https://github.com/LineageOS/android.git \
    -b "$BRANCH" --git-lfs --no-clone-bundle --depth 1
fi

# The Android 13 virtio repositories publish lineage-20 (not lineage-20.0).
# Pin verified T/Android 13 commits to avoid roomservice branch guessing.
mkdir -p .repo/local_manifests
cat > .repo/local_manifests/virtio-arm64only.xml <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<manifest>
  <project name="LineageOS/android_device_virt_virtio_arm64only"
           path="device/virt/virtio_arm64only"
           revision="cfee69b55d99363ab647671eb5a654ee9f0a1594" />
  <project name="LineageOS/android_device_virt_virtio-common"
           path="device/virt/virtio-common"
           revision="f9203c01a4bbb7336c7ee7dc829ffac88880afec" />
</manifest>
EOF

repo sync -c --prune --force-sync --fail-fast --retry-fetches=8 -j "$SYNC_JOBS"

# The Android 13 virtio-common ESP installer expects rEFInd prebuilts at
# prebuilts/bootmgr/rEFInd. The checked-out LineageOS prebuilt project does
# not provide this rEFInd tree, so stage the pinned upstream ARM64 EFI files.
REFIND_VERSION="0.14.2"
REFIND_ARCHIVE="refind-bin-gnuefi-${REFIND_VERSION}.zip"
REFIND_SHA256="f0f90fcc6d879d3d5d85f5b1480a4f45e9ae61821d0c81bd3adba01319075e83"
REFIND_TMP="$(mktemp -d)"
trap 'rm -rf "$REFIND_TMP"' EXIT
curl --fail --location --retry 5 --retry-all-errors \
  "https://downloads.sourceforge.net/project/refind/${REFIND_VERSION}/${REFIND_ARCHIVE}" \
  -o "$REFIND_TMP/$REFIND_ARCHIVE"
printf '%s  %s\n' "$REFIND_SHA256" "$REFIND_TMP/$REFIND_ARCHIVE" | sha256sum --check -
unzip -q "$REFIND_TMP/$REFIND_ARCHIVE" -d "$REFIND_TMP/unpacked"
REFIND_EFI="$(find "$REFIND_TMP/unpacked" -type f -path '*/refind/refind_aa64.efi' -print -quit)"
[ -n "$REFIND_EFI" ] || { echo "ERROR: rEFInd archive has no refind_aa64.efi." >&2; exit 11; }
REFIND_ROOT="$(dirname "$(dirname "$REFIND_EFI")")"
test -f "$REFIND_ROOT/refind/drivers_aa64/ext4_aa64.efi" || {
  echo "ERROR: rEFInd archive has no ARM64 ext4 EFI driver." >&2
  exit 12
}
test -d "$REFIND_ROOT/refind/icons" || {
  echo "ERROR: rEFInd archive has no icons directory." >&2
  exit 13
}
if [ -f "$REFIND_ROOT/LICENSE.txt" ]; then
  REFIND_LICENSE="$REFIND_ROOT/LICENSE.txt"
elif [ -f "$REFIND_ROOT/LICENSE" ]; then
  REFIND_LICENSE="$REFIND_ROOT/LICENSE"
else
  echo "ERROR: rEFInd license file is missing." >&2
  exit 14
fi
mkdir -p prebuilts/bootmgr/rEFInd
cp -a "$REFIND_ROOT/refind" prebuilts/bootmgr/rEFInd/
cp "$REFIND_LICENSE" prebuilts/bootmgr/rEFInd/LICENSE.txt
echo "Verified rEFInd ${REFIND_VERSION} ARM64 EFI payload:"
sha256sum \
  prebuilts/bootmgr/rEFInd/refind/refind_aa64.efi \
  prebuilts/bootmgr/rEFInd/refind/drivers_aa64/ext4_aa64.efi

if [ ! -f "build/envsetup.sh" ]; then
  echo "ERROR: build/envsetup.sh is missing after repo sync." >&2
  echo "Workspace: $PWD" >&2
  echo "build/make directory:" >&2
  ls -la build/make 2>&1 || true
  echo "build directory:" >&2
  ls -la build 2>&1 || true
  echo "Relevant repo projects:" >&2
  repo list | grep -E 'build/make|device/virt/virtio' || true
  exit 7
fi

test -f "device/virt/virtio_arm64only/lineage_virtio_arm64only.mk" || {
  echo "ERROR: pinned Android 13 virtio_arm64only product tree is missing." >&2
  exit 8
}
test -f "device/virt/virtio-common/device-common.mk" || {
  echo "ERROR: pinned Android 13 virtio common tree is missing." >&2
  exit 9
}

# Android's envsetup/build scripts intentionally inspect unset shell variables.
# `nounset` (-u) breaks them (TOP, ZSH_VERSION, optional path variables).
# Keep errexit/pipefail, but do not enable nounset for the Android build shell.
source build/envsetup.sh
export AB_OTA_UPDATER=false
breakfast "$TARGET" user

# The ESP installer image consumes the flashable LineageOS package as an
# input. Build that package first so Ninja sees the concrete ZIP prerequisite,
# then build the ESP image in a second invocation.
m -j"$JOBS" otapackage
mapfile -t otas < <(find "out/target/product/$TARGET" -maxdepth 1 -type f -name "lineage-*-UNOFFICIAL-$TARGET.zip" -print)
[ "${#otas[@]}" -gt 0 ] || { echo "ERROR: otapackage completed but produced no flashable ZIP." >&2; find "out/target/product/$TARGET" -maxdepth 1 -type f -printf '%f\\n' >&2; exit 10; }

m -j"$JOBS" espimage-install
mapfile -t images < <(find "out/target/product/$TARGET" -maxdepth 1 -type f -name "lineage-*-UNOFFICIAL-$TARGET.img" -print)
[ "${#images[@]}" -gt 0 ] || { echo "ERROR: espimage-install produced no LineageOS ESP image." >&2; find "out/target/product/$TARGET" -maxdepth 1 -type f -printf '%f\\n' >&2; exit 4; }

cp -f "${otas[@]}" "${images[@]}" "$OUT/"
(
  cd "$OUT"
  sha256sum ./*.zip ./*.img > SHA256SUMS
  find . -maxdepth 1 -type f -printf '%f %s bytes\n' | sort
)
echo "LineageOS 20 guest outputs staged at: $OUT"
echo "NOTE: This is a QEMU/ESP guest image, not yet the final browser boot image."
