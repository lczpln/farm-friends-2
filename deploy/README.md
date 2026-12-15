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
| `deploy/docker-compose.yml` | Runs `app` + `postgres:17-alpine` with a persistent volume (`ff2-pgdata`) and health checks. |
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

## Day-to-day commands

- **Logs:** Dokploy UI > **Logs** (select `app` or `postgres`), or on the host: `docker compose -f deploy/docker-compose.yml logs -f app`.
- **Restart:** Dokploy UI > **Reload / Restart** (sends `SIGTERM` so in-memory farms flush to Postgres first).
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

- **#123** — Daily Postgres backup off the homelab and restore steps.
- **#124** — Google OAuth sign-in on `farm-friends.pellisonlabs.com` (Android Chrome + iPhone Safari).
