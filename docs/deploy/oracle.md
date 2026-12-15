# Hosting on an Ubuntu VPS (fallback)

> Oracle Always Free was dropped on 2026-12-11. The primary deploy is the homelab with Dokploy and Cloudflare Tunnel
> (`deploy/README.md`). These scripts from PR #100 remain the fallback for a bare Ubuntu 24.04 VPS.

The game runs always on, on one Ubuntu 24.04 VM, following the dev.to guide
"Deploy any Node.js app 24/7 for free on Oracle Cloud" (Ubuntu, NodeSource Node, a systemd service with
`Restart=always`). The guide stops there; `deploy/oracle/` adds what this game also needs:

| File                       | Job                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| `setup.sh <domain>`        | One-time VM setup: Node 22, pnpm, swap, Postgres, firewall, Caddy, services, first build. |
| `update.sh [--force]`      | Fetches main; if it moved, installs, runs `pnpm build:deploy` and restarts the game.      |
| `ff2.service`              | The game server (the guide's unit, reading its settings from `/etc/ff2/env`).             |
| `ff2-update.*`             | Timer: runs `update.sh` every 5 minutes, so every merge to main goes live on its own.     |
| `Caddyfile`                | HTTPS in front of port 2567 (certificate from Let's Encrypt, WebSockets pass through).    |

Differences from the guide: Node 22 instead of 20 (the repo needs >= 22); the code comes from git, not `scp`.

## Secrets

The repository is public: nothing secret is ever committed. `setup.sh` generates the database password and
`BETTER_AUTH_SECRET` on the VM into `/etc/ff2/env` (root only, mode 600). The Google credentials are pasted there by
hand. The variables are the ones `apps/server/src/config/env.ts` reads.

## Steps only the owner can do

1. Oracle Console: Compute > Instances > Create. Image Ubuntu 24.04, shape VM.Standard.A1.Flex (up to 4 OCPU / 24 GB
   is free), paste the SSH public key. On "Out of capacity", try another availability domain or later.
2. The instance's VCN > Security List > Ingress rules: TCP 80 and 443 from `0.0.0.0/0`.
3. Google Cloud Console > Credentials > OAuth client (Web application), redirect URI
   `https://<domain>/api/auth/callback/google`.

`<domain>` is the VM's public name: `<ip>.sslip.io` costs nothing and needs no sign-up; a DuckDNS name or an own domain
also works (point it at the VM's IP first).

## Install

On the VM, as `ubuntu`:

```sh
curl -fsSL https://raw.githubusercontent.com/lczpln/farm-friends-2/main/deploy/oracle/setup.sh | bash -s -- <domain>
sudo nano /etc/ff2/env   # fill GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET
sudo systemctl restart ff2
```

The game is then at `https://<domain>/jogar/` and the site at `https://<domain>/`.

## Day to day

- Status and logs (as in the guide): `sudo systemctl status ff2`, `journalctl -u ff2 -f`.
- Deploys: `journalctl -u ff2-update -f`. Force a rebuild: `bash ~/farm-friends-2/deploy/oracle/update.sh --force`.
- Main only takes merges with green CI, so the timer deploys only tested code. A failed build does not restart the game and is
  tried again on the next tick.
- Stopping the service sends SIGTERM, and the server writes every farm to Postgres before it exits.
