#!/bin/sh
# Configures BusyBox crond to run backup.sh daily and stays in the foreground.
# Default schedule: 07:00 UTC = 04:00 Brasília (fixed UTC-3, before the 05:00 village re-roll).

set -eu

SCRIPT_DIR="$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"
# shellcheck source=remote.sh
. "${SCRIPT_DIR}/remote.sh"

cron_schedule="${BACKUP_CRON:-0 7 * * *}"

if configure_backup_target >/dev/null 2>&1; then
  echo "[backup] Off-site target configured: ${BACKUP_TARGET}"
else
  echo "[backup] WARNING: off-site storage is not configured yet (set BACKUP_S3_BUCKET, BACKUP_S3_ENDPOINT, BACKUP_S3_ACCESS_KEY_ID, BACKUP_S3_SECRET_ACCESS_KEY). Scheduled backups will fail until configured." >&2
fi

printf '%s /usr/local/bin/backup.sh >> /proc/1/fd/1 2>> /proc/1/fd/2\n' "$cron_schedule" > /etc/crontabs/root

echo "[backup] Scheduled daily backup with cron '${cron_schedule}' (UTC; 07:00 UTC = 04:00 Brasília)"
exec crond -f -l 6
