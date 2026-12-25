#!/bin/sh
# Create or validate APEX's persistent ext4 userdata image.
# This script never formats a PS4 partition and never formats an existing data.img.
set -eu

fail() { printf 'APEX userdata: ERROR: %s\n' "$*" >&2; exit 1; }
log() { printf 'APEX userdata: %s\n' "$*"; }

[ "${APEX_STORAGE_MOUNTED:-0}" = "1" ] || fail "PS4 user storage is not confirmed mounted."
ROOT=${APEX_INSTALL_ROOT:-/user/app/apex-tablet}
[ -d "$ROOT" ] || fail "APEX payload directory is missing: $ROOT."
[ -s "$ROOT/.payload-ready" ] || fail "Verified APEX payload must be installed before userdata setup."

if [ "${APEX_TEST_MODE:-0}" = "1" ]; then
    DATA_MIB=${APEX_DATA_SIZE_MIB:-64}
    case "$DATA_MIB" in *[!0123456789]*|'') fail "Invalid test image size." ;; esac
    [ "$DATA_MIB" -ge 32 ] || fail "Test image must be at least 32 MiB."
    DATA_BYTES=$((DATA_MIB * 1024 * 1024))
    DATA_LABEL="${DATA_MIB}MiB-test"
else
    DATA_GIB=${APEX_DATA_GIB:-32}
    case "$DATA_GIB" in 32|64|128) ;; *) fail "Production userdata size must be 32, 64 or 128 GiB." ;; esac
    DATA_BYTES=$((DATA_GIB * 1024 * 1024 * 1024))
    DATA_LABEL="${DATA_GIB}GiB"
fi

MIN_FREE_MIB=${APEX_MIN_FREE_MIB:-2048}
case "$MIN_FREE_MIB" in *[!0123456789]*|'') fail "Invalid minimum free-space value." ;; esac
[ "$MIN_FREE_MIB" -ge 1 ] || fail "Minimum free-space value must be positive."

DATA="$ROOT/data.img"
NEW="$ROOT/data.img.new"
MARKER="$ROOT/.userdata-ready"
LOCK="$ROOT/.userdata-init.lock"
EXPECTED_MARKER="APEX_USERDATA_V1 filesystem=ext4 size_bytes=$DATA_BYTES"

mkdir "$LOCK" 2>/dev/null || fail "Another userdata operation is active, or a previous run left the lock. Inspect it before retrying."
cleanup() { rmdir "$LOCK" 2>/dev/null || true; }
trap cleanup 0
trap 'exit 1' HUP INT TERM

file_size() { wc -c < "$1" | tr -d '[:space:]'; }
check_size() {
    actual=$(file_size "$1")
    [ "$actual" = "$DATA_BYTES" ] || fail "Existing image $1 has size $actual bytes; expected $DATA_BYTES. It was not changed or resized."
}
verify_ext4_read_only() {
    command -v e2fsck >/dev/null 2>&1 || fail "e2fsck is unavailable; refusing to touch userdata."
    e2fsck -fn "$1" >/dev/null 2>&1 || fail "Filesystem check failed for $1. The image was preserved; no format or replacement was attempted."
}
write_marker() {
    printf '%s\n' "$EXPECTED_MARKER" > "$MARKER.tmp"
    mv "$MARKER.tmp" "$MARKER"
    sync
}

if [ -e "$DATA" ]; then
    check_size "$DATA"
    if [ -f "$MARKER" ] && [ "$(cat "$MARKER")" = "$EXPECTED_MARKER" ]; then
        log "Persistent userdata already exists; keeping it unchanged."
        exit 0
    fi
    log "Existing userdata has no current marker; verifying it read-only."
    verify_ext4_read_only "$DATA"
    write_marker
    log "Existing ext4 userdata was retained and its marker restored."
    exit 0
fi

if [ -e "$NEW" ]; then
    check_size "$NEW"
    log "Found an interrupted first setup; checking the temporary image before recovery."
    verify_ext4_read_only "$NEW"
    mv "$NEW" "$DATA"
    write_marker
    log "Recovered the completed userdata image without formatting it again."
    exit 0
fi

command -v truncate >/dev/null 2>&1 || fail "truncate is unavailable."
command -v mke2fs >/dev/null 2>&1 || fail "mke2fs is unavailable."
free_kib=$(df -Pk "$ROOT" | awk 'END {print $4}')
case "$free_kib" in *[!0123456789]*|'') fail "Could not determine free space on the PS4 user-storage filesystem." ;; esac
required_kib=$((MIN_FREE_MIB * 1024))
[ "$free_kib" -ge "$required_kib" ] || fail "Only $((free_kib / 1024)) MiB is free; at least $MIN_FREE_MIB MiB is required."

log "Creating a sparse $DATA_LABEL ext4 userdata file (not a PS4 partition)."
truncate -s "$DATA_BYTES" "$NEW"
mke2fs -t ext4 -F -m 0 -O quota,project "$NEW"
verify_ext4_read_only "$NEW"
mv "$NEW" "$DATA"
write_marker
log "Persistent userdata created. Future launches will reuse data.img and will not format it."
