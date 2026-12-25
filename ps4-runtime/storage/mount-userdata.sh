#!/bin/sh
set -eu

fail() { printf 'APEX userdata mount: ERROR: %s\n' "$*" >&2; exit 1; }
ROOT=${APEX_INSTALL_ROOT:-/user/app/apex-tablet}
MOUNT_POINT=${APEX_USERDATA_MOUNT:-/mnt/apex-userdata}
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

APEX_STORAGE_MOUNTED=1 "$SCRIPT_DIR/ensure-userdata.sh"
DATA="$ROOT/data.img"
[ -s "$DATA" ] || fail "Persistent userdata image is missing."

mkdir -p "$MOUNT_POINT"
if awk -v target="$MOUNT_POINT" '$2 == target { found=1 } END { exit !found }' /proc/mounts; then
    printf 'APEX userdata mount: already mounted at %s\n' "$MOUNT_POINT"
    exit 0
fi

mount -t ext4 -o loop,noatime "$DATA" "$MOUNT_POINT"
mkdir -p "$MOUNT_POINT/data" "$MOUNT_POINT/metadata"
printf 'APEX userdata mount: persistent Android data is ready at %s\n' "$MOUNT_POINT"
