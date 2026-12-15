#!/bin/sh
# Lists or restores Farm Friends 2 Postgres dumps created by backup.sh.
#
# Usage:
#   restore.sh --list                     List available off-site dumps (newest first)
#   restore.sh [--force] [dump-or-path]   Restore the latest off-site dump, a named remote dump,
#                                         or a local .dump file into PGDATABASE.
#
# Refuses to overwrite a non-empty database unless --force is passed.

set -eu

SCRIPT_DIR="$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"
# shellcheck source=remote.sh
. "${SCRIPT_DIR}/remote.sh"

PGHOST="${PGHOST:-postgres}"
PGPORT="${PGPORT:-5432}"
PGDATABASE="${PGDATABASE:-ff2}"
PGUSER="${PGUSER:-ff2}"
export PGHOST PGPORT PGDATABASE PGUSER

force=0
list_only=0
target_arg=""

for arg in "$@"; do
  case "$arg" in
    --force) force=1 ;;
    --list) list_only=1 ;;
    -h|--help)
      echo "Usage: restore.sh --list | restore.sh [--force] [dump-filename-or-local-path]"
      exit 0
      ;;
    -*)
      echo "[restore] ERROR: unknown option '${arg}'" >&2
      exit 1
      ;;
    *)
      if [ -n "$target_arg" ]; then
        echo "[restore] ERROR: expected at most one dump filename or path" >&2
        exit 1
      fi
      target_arg="$arg"
      ;;
  esac
done

if [ "$list_only" -eq 1 ]; then
  configure_backup_target
  rclone lsf --files-only --include 'ff2-*.dump' "$BACKUP_TARGET" | sort -r
  exit 0
fi

if [ -z "${PGPASSWORD:-}" ]; then
  echo "[restore] ERROR: PGPASSWORD is required" >&2
  exit 1
fi

tmp_file=""
cleanup() {
  if [ -n "$tmp_file" ]; then
    rm -f "$tmp_file"
  fi
}
trap cleanup EXIT INT TERM

if [ -n "$target_arg" ] && [ -f "$target_arg" ]; then
  dump_file="$target_arg"
  echo "[restore] Using local dump: ${dump_file}"
else
  configure_backup_target
  if [ -n "$target_arg" ]; then
    remote_name="$target_arg"
  else
    remote_name="$(rclone lsf --files-only --include 'ff2-*.dump' "$BACKUP_TARGET" | sort -r | head -n 1)"
    if [ -z "$remote_name" ]; then
      echo "[restore] ERROR: no ff2-*.dump backups found in ${BACKUP_TARGET}" >&2
      exit 1
    fi
  fi

  tmp_file="$(mktemp /tmp/ff2-restore-XXXXXX)"
  echo "[restore] Downloading ${remote_name} from ${BACKUP_TARGET}"
  rclone copyto "${BACKUP_TARGET}/${remote_name}" "$tmp_file"
  dump_file="$tmp_file"
fi

# Verify archive integrity before touching the target database.
pg_restore --list "$dump_file" >/dev/null

table_count="$(psql -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema IN ('public', 'drizzle') AND table_type = 'BASE TABLE';")"
if [ "$table_count" -gt 0 ]; then
  if [ "$force" -ne 1 ]; then
    echo "[restore] ERROR: database '${PGDATABASE}' already has ${table_count} table(s). Restore into an empty database, or stop 'app' and pass --force to overwrite." >&2
    exit 1
  fi
  echo "[restore] Dropping existing schemas in ${PGDATABASE} (--force)"
  psql -v ON_ERROR_STOP=1 -c "DROP SCHEMA IF EXISTS drizzle CASCADE; DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;"
fi

echo "[restore] Restoring ${dump_file} into ${PGDATABASE}@${PGHOST}:${PGPORT}"
pg_restore \
  --no-owner \
  --no-privileges \
  --single-transaction \
  --exit-on-error \
  -d "$PGDATABASE" \
  "$dump_file"

echo "[restore] Done: restored into ${PGDATABASE}"
