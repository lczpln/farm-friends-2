#!/bin/sh
# Dumps the Farm Friends 2 Postgres database, verifies the archive, uploads it to off-site storage,
# and prunes older dumps so only the latest BACKUP_RETENTION_COUNT (default 14) remain.

set -eu

SCRIPT_DIR="$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"
# shellcheck source=remote.sh
. "${SCRIPT_DIR}/remote.sh"

PGHOST="${PGHOST:-postgres}"
PGPORT="${PGPORT:-5432}"
PGDATABASE="${PGDATABASE:-ff2}"
PGUSER="${PGUSER:-ff2}"
export PGHOST PGPORT PGDATABASE PGUSER

if [ -z "${PGPASSWORD:-}" ]; then
  echo "[backup] ERROR: PGPASSWORD is required" >&2
  exit 1
fi

retention="${BACKUP_RETENTION_COUNT:-14}"
case "$retention" in
  ''|*[!0-9]*|0)
    echo "[backup] ERROR: BACKUP_RETENTION_COUNT must be a positive integer (got '${retention}')" >&2
    exit 1
    ;;
esac

configure_backup_target

timestamp="$(date -u +%Y%m%d-%H%M%SZ)"
filename="ff2-${timestamp}.dump"
tmp_file="$(mktemp /tmp/ff2-backup-XXXXXX)"

cleanup() {
  rm -f "$tmp_file"
}
trap cleanup EXIT INT TERM

echo "[backup] Starting pg_dump of ${PGDATABASE}@${PGHOST}:${PGPORT} -> ${filename}"
pg_dump \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  -f "$tmp_file"

# Verify archive header/TOC before uploading so a corrupt dump never replaces a good one.
pg_restore --list "$tmp_file" >/dev/null
size_bytes="$(wc -c < "$tmp_file" | tr -d ' ')"

echo "[backup] Uploading ${filename} (${size_bytes} bytes) to ${BACKUP_TARGET}"
rclone copyto "$tmp_file" "${BACKUP_TARGET}/${filename}"

# Prune only after the new upload succeeds so a failed backup never erases existing history.
pruned=0
old_files="$(rclone lsf --files-only --include 'ff2-*.dump' "$BACKUP_TARGET" | sort -r | awk -v keep="$retention" 'NR > keep')"
for old_file in $old_files; do
  echo "[backup] Pruning old dump: ${old_file}"
  rclone deletefile "${BACKUP_TARGET}/${old_file}"
  pruned=$((pruned + 1))
done

echo "[backup] Done: uploaded ${filename} (${size_bytes} bytes), pruned ${pruned}, keeping last ${retention}"
