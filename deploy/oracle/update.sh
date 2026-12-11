#!/usr/bin/env bash
# Brings the VM to the latest main: fetch, install, build, restart. Run on the VM as the ubuntu user.
# The ff2-update timer runs it every few minutes; it does nothing when main has not moved (pass --force to rebuild).
# The checkout is deploy-only, so local changes are discarded.
set -euo pipefail
# corepack provides the pnpm version pinned in package.json; never stop to ask before downloading it.
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0

BRANCH="main"
SERVICE_NAME="ff2"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# The commit last built and started; a failed build leaves it behind, so the next run tries again.
DEPLOYED_FILE="${APP_DIR}/.git/ff2-deployed"

# Everything runs inside main(): bash reads a function whole, so `git reset` replacing this file mid-run is safe.
main() {
  cd "${APP_DIR}"
  git fetch --quiet origin "${BRANCH}"
  if [ "${1:-}" != "--force" ] && [ "$(cat "${DEPLOYED_FILE}" 2>/dev/null)" = "$(git rev-parse "origin/${BRANCH}")" ] &&
    systemctl is-active --quiet "${SERVICE_NAME}"; then
    exit 0
  fi
  git reset --hard "origin/${BRANCH}"
  echo "==> $(git log --oneline -1)"

  pnpm install --frozen-lockfile
  pnpm build:deploy

  sudo systemctl restart "${SERVICE_NAME}"
  sleep 3
  if ! systemctl is-active --quiet "${SERVICE_NAME}"; then
    journalctl -u "${SERVICE_NAME}" -n 40 --no-pager
    exit 1
  fi
  git rev-parse HEAD >"${DEPLOYED_FILE}"
  echo "==> ${SERVICE_NAME} running"
}

main "$@"
