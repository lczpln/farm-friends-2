# Postgres 17 client + rclone for daily off-site pg_dump backups and restores.
# Kept on postgres:17-alpine so pg_dump/pg_restore always match the postgres service version.

FROM postgres:17-alpine

RUN apk add --no-cache rclone

COPY remote.sh backup.sh restore.sh entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/remote.sh /usr/local/bin/backup.sh /usr/local/bin/restore.sh /usr/local/bin/entrypoint.sh

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
