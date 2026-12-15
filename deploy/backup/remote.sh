#!/bin/sh
# Shared off-site storage configuration for backup.sh and restore.sh.
# Configures rclone via environment variables so credentials are never written to disk.

configure_backup_target() {
  # Avoid rclone logging a notice about missing rclone.conf since config is passed via env vars.
  export RCLONE_CONFIG="/dev/null"

  if [ -n "${BACKUP_REMOTE_TARGET:-}" ]; then
    BACKUP_TARGET="${BACKUP_REMOTE_TARGET%/}"
    export BACKUP_TARGET
    return 0
  fi

  missing=""
  for var in BACKUP_S3_BUCKET BACKUP_S3_ENDPOINT BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY; do
    eval "val=\${$var:-}"
    if [ -z "$val" ]; then
      missing="${missing} ${var}"
    fi
  done

  if [ -n "$missing" ]; then
    echo "[backup] ERROR: missing off-site storage variables:${missing}" >&2
    return 1
  fi

  provider="${BACKUP_S3_PROVIDER:-}"
  if [ -z "$provider" ]; then
    case "$BACKUP_S3_ENDPOINT" in
      *r2.cloudflarestorage.com*) provider="Cloudflare" ;;
      *) provider="Other" ;;
    esac
  fi

  export RCLONE_CONFIG_OFFSITE_TYPE="s3"
  export RCLONE_CONFIG_OFFSITE_PROVIDER="$provider"
  export RCLONE_CONFIG_OFFSITE_ENV_AUTH="false"
  export RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID"
  export RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY"
  export RCLONE_CONFIG_OFFSITE_ENDPOINT="$BACKUP_S3_ENDPOINT"
  export RCLONE_CONFIG_OFFSITE_REGION="${BACKUP_S3_REGION:-auto}"
  # Scoped bucket tokens (e.g. Cloudflare R2) may not have CreateBucket permission.
  export RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET="true"

  prefix="${BACKUP_S3_PREFIX-ff2-postgres}"
  prefix="${prefix#/}"
  prefix="${prefix%/}"

  if [ -n "$prefix" ]; then
    BACKUP_TARGET="offsite:${BACKUP_S3_BUCKET}/${prefix}"
  else
    BACKUP_TARGET="offsite:${BACKUP_S3_BUCKET}"
  fi
  export BACKUP_TARGET
}
