#!/usr/bin/env bash
# One-time setup of an Oracle Always Free VM (Ubuntu 24.04, A1.Flex) to run the game.
# Follows docs/deploy/oracle.md. Safe to run again: every step checks before it changes anything.
#
# Usage, on the VM as the ubuntu user:
#   curl -fsSL https://raw.githubusercontent.com/lczpln/farm-friends-2/main/deploy/oracle/setup.sh | bash -s -- <domain>
# <domain> is the public name, e.g. 203.0.113.7.sslip.io. Secrets are generated on the VM into ENV_FILE,
# never written to the repository.
set -euo pipefail

DOMAIN="${1:?usage: setup.sh <domain>}"
REPO_URL="https://github.com/lczpln/farm-friends-2.git"
APP_USER="ubuntu"
APP_DIR="/home/${APP_USER}/farm-friends-2"
ENV_DIR="/etc/ff2"
ENV_FILE="${ENV_DIR}/env"
SERVICE_NAME="ff2"
APP_PORT="2567"
NODE_MAJOR="22"
SWAP_FILE="/swapfile"
SWAP_SIZE="2G"
DB_NAME="ff2"
DB_USER="ff2"

log() { printf '\n==> %s\n' "$*"; }

log "System packages"
sudo apt-get update -y
sudo apt-get install -y git curl ca-certificates openssl postgresql caddy iptables-persistent

log "Node.js ${NODE_MAJOR} (NodeSource, as in the guide) + pnpm via corepack"
if ! node --version 2>/dev/null | grep -q "^v${NODE_MAJOR}\."; then
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo corepack enable

log "Swap (${SWAP_SIZE}) so a build never runs out of memory"
if ! swapon --show | grep -q "${SWAP_FILE}"; then
  sudo fallocate -l "${SWAP_SIZE}" "${SWAP_FILE}"
  sudo chmod 600 "${SWAP_FILE}"
  sudo mkswap "${SWAP_FILE}"
  sudo swapon "${SWAP_FILE}"
  echo "${SWAP_FILE} none swap sw 0 0" | sudo tee -a /etc/fstab >/dev/null
fi

log "Firewall: Oracle's Ubuntu image rejects everything but SSH in iptables; open 80 and 443"
for port in 80 443; do
  rule=(INPUT -p tcp --dport "${port}" -m conntrack --ctstate NEW -j ACCEPT)
  sudo iptables -C "${rule[@]}" 2>/dev/null || sudo iptables -I "${rule[@]}"
done
sudo netfilter-persistent save

log "Postgres database ${DB_NAME}"
sudo mkdir -p "${ENV_DIR}"
sudo chmod 700 "${ENV_DIR}"
if ! sudo test -f "${ENV_FILE}"; then
  db_password="$(openssl rand -hex 24)"
  auth_secret="$(openssl rand -hex 32)"
  if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" | grep -q 1; then
    sudo -u postgres psql -c "CREATE ROLE ${DB_USER} LOGIN PASSWORD '${db_password}'"
  else
    sudo -u postgres psql -c "ALTER ROLE ${DB_USER} PASSWORD '${db_password}'"
  fi
  if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
    sudo -u postgres createdb -O "${DB_USER}" "${DB_NAME}"
  fi

  log "Writing ${ENV_FILE} (secrets stay on this VM)"
  sudo tee "${ENV_FILE}" >/dev/null <<EOF
NODE_ENV=production
PORT=${APP_PORT}
DATABASE_URL=postgres://${DB_USER}:${db_password}@127.0.0.1:5432/${DB_NAME}
BETTER_AUTH_SECRET=${auth_secret}
BETTER_AUTH_URL=https://${DOMAIN}
CLIENT_ORIGIN=https://${DOMAIN}
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
EOF
  sudo chmod 600 "${ENV_FILE}"
fi

log "Code in ${APP_DIR}"
if [ ! -d "${APP_DIR}/.git" ]; then
  git clone "${REPO_URL}" "${APP_DIR}"
fi

log "HTTPS proxy (Caddy) for ${DOMAIN}"
sed "s/{\$FF2_DOMAIN}/${DOMAIN}/; s/{\$FF2_PORT}/${APP_PORT}/" "${APP_DIR}/deploy/oracle/Caddyfile" |
  sudo tee /etc/caddy/Caddyfile >/dev/null
sudo systemctl reload-or-restart caddy

log "systemd: the game service and the auto-update timer"
for unit in "${SERVICE_NAME}.service" "${SERVICE_NAME}-update.service" "${SERVICE_NAME}-update.timer"; do
  sudo cp "${APP_DIR}/deploy/oracle/${unit}" "/etc/systemd/system/${unit}"
done
sudo systemctl daemon-reload
sudo systemctl enable "${SERVICE_NAME}"
sudo systemctl enable --now "${SERVICE_NAME}-update.timer"

log "Build and start"
bash "${APP_DIR}/deploy/oracle/update.sh" --force

if sudo grep -q '^GOOGLE_CLIENT_ID=$' "${ENV_FILE}"; then
  cat <<EOF

The game refuses to start in production without Google login. Fill GOOGLE_CLIENT_ID and
GOOGLE_CLIENT_SECRET in ${ENV_FILE} (sudo nano ${ENV_FILE}), then:
  sudo systemctl restart ${SERVICE_NAME}
EOF
fi
echo "Done: https://${DOMAIN}/jogar/"
