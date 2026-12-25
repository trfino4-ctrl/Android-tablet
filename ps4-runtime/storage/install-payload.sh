#!/bin/sh
# Stage immutable PKG assets into PS4 user storage.
# The native PS4 entry point must set APEX_PKG_ASSETS and confirm the user
# partition is mounted before invoking this script.
set -eu

fail() { printf 'APEX payload installer: ERROR: %s\n' "$*" >&2; exit 1; }
log() { printf 'APEX payload installer: %s\n' "$*"; }

[ "${APEX_STORAGE_MOUNTED:-0}" = "1" ] || fail "PS4 user storage is not confirmed mounted."
ASSETS=${APEX_PKG_ASSETS:-}
ROOT=${APEX_INSTALL_ROOT:-/user/app/apex-tablet}
[ -n "$ASSETS" ] || fail "APEX_PKG_ASSETS must point to the PKG asset directory."
[ -d "$ASSETS" ] || fail "PKG asset directory does not exist: $ASSETS"
MANIFEST="$ASSETS/SHA256SUMS"
[ -s "$MANIFEST" ] || fail "SHA256SUMS is missing or empty."

mkdir -p "$ROOT/boot"
LOCK="$ROOT/.payload-install.lock"
mkdir "$LOCK" 2>/dev/null || fail "Another payload installation is active, or a previous run left the lock. Inspect it before retrying."
cleanup() { rmdir "$LOCK" 2>/dev/null || true; }
trap cleanup 0
trap 'exit 1' HUP INT TERM

seen_system=0
seen_launcher=0
seen_kernel=0
seen_initramfs=0

while IFS=' ' read -r expected name _; do
    [ -n "${expected:-}" ] || continue
    [ -n "${name:-}" ] || fail "Malformed SHA256SUMS entry."

    case "$expected" in
        *[!0123456789abcdef]*|'') fail "Invalid SHA-256 entry for $name." ;;
    esac
    [ "${#expected}" -eq 64 ] || fail "Invalid SHA-256 length for $name."

    case "$name" in
        system.sfs) seen_system=1 ;;
        apex-tablet.apk) seen_launcher=1 ;;
        boot/bzImage) seen_kernel=1 ;;
        boot/initramfs.cpio.xz) seen_initramfs=1 ;;
        boot/bootargs.txt|boot/vram.txt|modules.tar.xz) ;;
        *) fail "Unexpected or unsafe payload path: $name." ;;
    esac

    source="$ASSETS/$name"
    target="$ROOT/$name"
    marker="$target.verified"
    part="$target.apex-next"

    [ -s "$source" ] || fail "Required payload file is missing or empty: $name."
    mkdir -p "${target%/*}"

    source_size=$(wc -c < "$source" | tr -d '[:space:]')
    [ -n "$source_size" ] || fail "Could not read the size of $name."
    if [ -L "$target" ] || { [ -e "$target" ] && [ ! -f "$target" ]; }; then
        fail "Existing target is not a regular file; refusing to replace it: $target."
    fi
    if [ -f "$target" ]; then
        target_size=$(wc -c < "$target" | tr -d '[:space:]')
        target_mtime=$(stat -c '%Y' "$target")
        if [ -f "$marker" ]; then
            IFS= read -r stored < "$marker" || stored=""
            [ "$stored" = "$expected $target_size $target_mtime" ] && {
                log "Already installed; skipping $name."
                continue
            }
        fi

        # A marker can be missing after power loss. Verify existing bytes
        # before deciding to copy anything over them.
        existing_hash=$(sha256sum "$target" | awk '{print $1}')
        if [ "$existing_hash" = "$expected" ] && [ "$target_size" = "$source_size" ]; then
            printf '%s %s %s\n' "$expected" "$target_size" "$target_mtime" > "$marker.tmp"
            mv "$marker.tmp" "$marker"
            log "Recovered verification marker for $name."
            continue
        fi
    fi

    # A complete .apex-next file may be left by a power cut. Reuse it only
    # after its full hash matches; never silently delete an unknown partial.
    if [ -e "$part" ]; then
        part_hash=$(sha256sum "$part" | awk '{print $1}')
        [ "$part_hash" = "$expected" ] || fail "Interrupted copy exists for $name; it was preserved for inspection."
    else
        log "Copying $name to persistent PS4 storage."
        cp "$source" "$part"
        part_hash=$(sha256sum "$part" | awk '{print $1}')
        [ "$part_hash" = "$expected" ] || fail "Copy verification failed for $name; the .apex-next file was preserved."
    fi

    # The verified staging file is in the same directory, so rename it over
    # the previous immutable payload atomically. Userdata is a separate file.
    if ! mv -f "$part" "$target"; then
        fail "Could not atomically commit $name; the previous payload was left in place."
    fi

    target_size=$(wc -c < "$target" | tr -d '[:space:]')
    target_mtime=$(stat -c '%Y' "$target")
    printf '%s %s %s\n' "$expected" "$target_size" "$target_mtime" > "$marker.tmp"
    mv "$marker.tmp" "$marker"
    sync
    log "Installed and verified $name."
done < "$MANIFEST"

[ "$seen_system" -eq 1 ] || fail "Manifest does not include system.sfs."
[ "$seen_launcher" -eq 1 ] || fail "Manifest does not include apex-tablet.apk."
[ "$seen_kernel" -eq 1 ] || fail "Manifest does not include boot/bzImage."
[ "$seen_initramfs" -eq 1 ] || fail "Manifest does not include boot/initramfs.cpio.xz."

manifest_hash=$(sha256sum "$MANIFEST" | awk '{print $1}')
printf 'APEX_PAYLOAD_V1\nmanifest_sha256=%s\n' "$manifest_hash" > "$ROOT/.payload-ready.tmp"
mv "$ROOT/.payload-ready.tmp" "$ROOT/.payload-ready"
sync
log "All immutable payload files are installed. Android userdata is handled separately."
