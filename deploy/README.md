# Deploying Farm Friends 2

One Node.js server (`apps/server`) serves everything on port `2567`:

- `/` — landing site (`apps/site`)
- `/jogar/` — game client (`apps/client`)
- `/api/*` — Better Auth and account routes
- `/rooms` — Colyseus WebSocket rooms
- `/health` — health check (`{"ok":true}`)

On startup, the server runs Drizzle migrations against Postgres automatically. On `SIGTERM`, it closes rooms and flushes every dirty farm to Postgres before exiting (`stop_grace_period: 30s`).

The primary deployment runs on the **homelab** with **Dokploy** and **Cloudflare Tunnel** at `https://farm-friends.pellisonlabs.com`.

## Files in `deploy/`

| Path | Purpose |
| --- | --- |
| `deploy/Dockerfile` | Multi-stage Node 22 image (`pnpm build:deploy` -> `node apps/server/dist/main.mjs`). |
| `deploy/docker-compose.yml` | Runs `app`, `postgres:17-alpine` (`ff2-pgdata` volume), and `backup` (daily off-site `pg_dump`). |
| `deploy/backup/` | Postgres 17 + `rclone` container that runs daily `pg_dump`, keeps the last 14 dumps, and provides `restore.sh`. |
| `deploy/.env.example` | Environment variable template (see `apps/server/src/config/env.ts`). |
| `deploy/oracle/` | Fallback scripts from PR #100 for a bare Ubuntu 24.04 VPS (systemd + Caddy + 5-min timer). |

## 1. Prepare secrets

The repository is public: never commit secrets. Generate the two random secrets locally:

```sh
openssl rand -hex 24   # POSTGRES_PASSWORD
openssl rand -hex 32   # BETTER_AUTH_SECRET
```

You also need non-empty `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` because `NODE_ENV=production` refuses to boot without them (full Google OAuth verification on phones is tracked in #124).

## 2. Create the stack in Dokploy

1. In Dokploy, open your project and click **Create Service > Compose**.
2. Set the **Provider** to GitHub:
   - Repository: `lczpln/farm-friends-2`
   - Branch: `main`
   - Compose Path: `deploy/docker-compose.yml`
3. Open the **Environment** tab and paste the variables from `deploy/.env.example`, filling in the secrets:
   ```env
   POSTGRES_DB=ff2
   POSTGRES_USER=ff2
   POSTGRES_PASSWORD=<generated 24-byte hex>
   PORT=2567
   APP_PORT=2567
   BETTER_AUTH_SECRET=<generated 32-byte hex>
   BETTER_AUTH_URL=https://farm-friends.pellisonlabs.com
   CLIENT_ORIGIN=https://farm-friends.pellisonlabs.com
   GOOGLE_CLIENT_ID=<google oauth client id>
   GOOGLE_CLIENT_SECRET=<google oauth client secret>
   VAPID_PUBLIC_KEY=<public key of the notifications, optional>
   VAPID_PRIVATE_KEY=<its private key>
   ```
4. Click **Deploy** and wait for the build (`pnpm build:deploy`) and Postgres health check to pass.
5. Verify locally on the homelab host:
   ```sh
   curl -fsS http://127.0.0.1:2567/health
   # {"ok":true}
   ```

> **Alternative (Dokploy Traefik routing):** If your `cloudflared` container routes to Dokploy's Traefik instead of `localhost:2567`, open the Compose service's **Domains** tab in Dokploy and add host `farm-friends.pellisonlabs.com` -> service `app`, port `2567`, HTTPS off (Cloudflare terminates TLS).

## 3. Expose `farm-friends.pellisonlabs.com` via Cloudflare Tunnel

1. Open **Cloudflare Zero Trust > Networks > Tunnels** and select your homelab tunnel.
2. Go to **Public Hostname > Add a public hostname**:
   - **Subdomain:** `farm-friends`
   - **Domain:** `pellisonlabs.com`
   - **Service Type:** `HTTP`
   - **URL:** `localhost:2567` (if `cloudflared` runs on the homelab host) or `traefik:80` with **Additional application settings > HTTP Settings > HTTP Host Header** set to `farm-friends.pellisonlabs.com` (if routing through Dokploy's Traefik).
3. Save. Cloudflare automatically creates the proxied `CNAME` DNS record for `farm-friends.pellisonlabs.com` pointing to `<tunnel-id>.cfargotunnel.com`. WebSockets (`/rooms`) are forwarded automatically by Cloudflare Tunnel.

## 4. Enable deploy on push to `main`

1. In Dokploy, open the Compose service's **General** (or **Deployments**) tab and enable **Auto Deploy**.
2. If you connected GitHub via the Dokploy GitHub App, pushes to `main` trigger a rebuild and rolling restart automatically.
3. If using a Git repository URL without the GitHub App, copy the **Webhook URL** from Dokploy and add it in GitHub under **Settings > Webhooks** (`application/json`, event: *Just the push event*).
4. Only tested code merges to `main` (CI gates every PR). Watch deploys under **Deployments** in Dokploy, or click **Deploy** to force a rebuild manually.

## 5. Verify from outside the home network

On a phone over cellular data (Wi-Fi off):

1. Open `https://farm-friends.pellisonlabs.com/health` — returns `{"ok":true}`.
2. Open `https://farm-friends.pellisonlabs.com/` — the landing site loads.
3. Open `https://farm-friends.pellisonlabs.com/jogar/` — the game loads and connects to the server.

## 6. Daily Postgres backups off the homelab

The `backup` service in `deploy/docker-compose.yml` runs `pg_dump` (`--format=custom --compress=9`) every day at **04:00 Brasília** (`07:00 UTC`, fixed UTC-3, before the 05:00 village re-roll), verifies the archive with `pg_restore --list`, uploads it to S3-compatible off-site storage via `rclone`, and prunes older files so only the **last 14 daily dumps** remain.

### Configure off-site storage (Cloudflare R2 recommended)

Since the domain already uses Cloudflare, **Cloudflare R2** (10 GB free tier, zero egress fees) is the simplest target, though any S3-compatible bucket (Backblaze B2, AWS S3, MinIO) works.

1. In Cloudflare Dashboard > **R2 Object Storage**, create a private bucket (e.g. `ff2-backups`).
2. Under **Manage R2 API Tokens**, create a token with **Object Read & Write** scoped to that bucket and copy the **Access Key ID**, **Secret Access Key**, and **S3 API endpoint** (`https://<account-id>.r2.cloudflarestorage.com`).
3. In Dokploy > **Environment**, add the backup variables from `deploy/.env.example`:
   ```env
   BACKUP_CRON=0 7 * * *
   BACKUP_RETENTION_COUNT=14
   BACKUP_S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
   BACKUP_S3_BUCKET=ff2-backups
   BACKUP_S3_REGION=auto
   BACKUP_S3_ACCESS_KEY_ID=<r2 access key id>
   BACKUP_S3_SECRET_ACCESS_KEY=<r2 secret access key>
   BACKUP_S3_PREFIX=ff2-postgres
   ```
4. Redeploy the stack so the `backup` container picks up the credentials.
5. Run a first backup manually and verify it appears off-site:
   ```sh
   docker compose -f deploy/docker-compose.yml exec backup backup.sh
   docker compose -f deploy/docker-compose.yml exec backup restore.sh --list
   ```
   Output lists `ff2-YYYYMMDD-HHMMSSZ.dump` newest first. Scheduled runs log to `docker compose -f deploy/docker-compose.yml logs -f backup` (or Dokploy UI > **Logs** > `backup`).

### Restore steps

Every dump includes both `public` and `drizzle` schemas (so Drizzle sees the applied migrations when the game server boots).

#### A. Restore into a fresh / empty database (disaster recovery or test restore)

1. Start only `postgres` and `backup` on the target machine (with `deploy/.env` or Dokploy env vars set):
   ```sh
   docker compose -f deploy/docker-compose.yml up -d postgres backup
   ```
2. List available dumps (optional):
   ```sh
   docker compose -f deploy/docker-compose.yml exec backup restore.sh --list
   ```
3. Restore the latest dump (or pass a specific filename such as `ff2-20261215-070000Z.dump`):
   ```sh
   docker compose -f deploy/docker-compose.yml exec backup restore.sh
   ```
   `restore.sh` downloads the dump, verifies it with `pg_restore --list`, checks that the database is empty, and restores inside a single transaction (`--single-transaction --exit-on-error`).
4. Start the game server:
   ```sh
   docker compose -f deploy/docker-compose.yml up -d app
   ```
5. Verify the server boots cleanly and reads the restored data:
   ```sh
   curl -fsS http://127.0.0.1:2567/health
   # {"ok":true}
   ```
   Open `/jogar/`, sign in, and confirm your farm and items are intact.

#### B. Restore in place on an existing stack (roll back to an earlier dump)

1. Stop `app` first so no in-memory farms flush over the restore (graceful `SIGTERM` flushes before stopping):
   ```sh
   docker compose -f deploy/docker-compose.yml stop app
   ```
2. Run `restore.sh --force` with the latest dump or a specific filename (drops and recreates `public` and `drizzle` schemas before restoring):
   ```sh
   docker compose -f deploy/docker-compose.yml exec backup restore.sh --force
   # or a specific dump:
   docker compose -f deploy/docker-compose.yml exec backup restore.sh --force ff2-20261215-070000Z.dump
   ```
3. Start `app` again:
   ```sh
   docker compose -f deploy/docker-compose.yml start app
   ```

> **Restoring from a local `.dump` file:** copy the file into the `backup` container (or mount it) and pass its path: `restore.sh /tmp/ff2-20261215-070000Z.dump` (add `--force` if overwriting a non-empty database).

## Day-to-day commands

- **Logs:** Dokploy UI > **Logs** (select `app`, `postgres`, or `backup`), or on the host: `docker compose -f deploy/docker-compose.yml logs -f app`.
- **Restart:** Dokploy UI > **Reload / Restart** (sends `SIGTERM` so in-memory farms flush to Postgres first).
- **Manual backup / list dumps:**
  ```sh
  docker compose -f deploy/docker-compose.yml exec backup backup.sh
  docker compose -f deploy/docker-compose.yml exec backup restore.sh --list
  ```
- **Local test build:**
  ```sh
  cp deploy/.env.example deploy/.env   # fill secrets
  docker compose -f deploy/docker-compose.yml --env-file deploy/.env up --build
  ```

## Fallback: Ubuntu VPS (PR #100 scripts)

Oracle Always Free was dropped on 2026-12-11, but the scripts from PR #100 in `deploy/oracle/` work on any Ubuntu 24.04 VPS (Node 22, pnpm, Postgres, Caddy HTTPS, systemd service, and a 5-minute auto-update timer on `main`):

```sh
curl -fsSL https://raw.githubusercontent.com/lczpln/farm-friends-2/main/deploy/oracle/setup.sh | bash -s -- farm-friends.pellisonlabs.com
sudo nano /etc/ff2/env   # fill GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET
sudo systemctl restart ff2
```

See [docs/deploy/oracle.md](../docs/deploy/oracle.md) for the VPS details.

## Related issues

- **#124** — Google OAuth sign-in on `farm-friends.pellisonlabs.com` (Android Chrome + iPhone Safari).
