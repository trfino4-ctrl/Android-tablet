#!/bin/sh
set -eu

MOUNT_POINT=${APEX_USERDATA_MOUNT:-/mnt/apex-userdata}
if awk -v target="$MOUNT_POINT" '$2 == target { found=1 } END { exit !found }' /proc/mounts; then
    sync
    umount "$MOUNT_POINT"
    sync
    printf 'APEX userdata: cleanly unmounted %s\n' "$MOUNT_POINT"
else
    printf 'APEX userdata: %s is not mounted; nothing to do.\n' "$MOUNT_POINT"
fi
