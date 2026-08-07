#!/bin/bash
# ============================================================================
# One-command deploy: build LOCALLY, rsync to the server, restart lightly.
# Designed for 1 GB t3.micro instances — the server never runs npm.
#
# Usage:
#   ./deploy/deploy.sh                 # frontend + backend
#   ./deploy/deploy.sh frontend        # frontend only
#   ./deploy/deploy.sh backend         # backend only (runs migrate + restart)
#
# Per-store settings: copy deploy/deploy.env.example to deploy/deploy.env
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

# ---- per-store deploy settings (required) --------------------------------
if [ ! -f deploy/deploy.env ]; then
  echo "ERROR: deploy/deploy.env not found."
  echo "Copy deploy/deploy.env.example to deploy/deploy.env and fill in Hi Massage EC2 settings."
  exit 1
fi
source deploy/deploy.env

: "${DEPLOY_PEM:?Set DEPLOY_PEM in deploy/deploy.env}"
: "${DEPLOY_HOST:?Set DEPLOY_HOST in deploy/deploy.env}"
: "${DEPLOY_APP_DIR:?Set DEPLOY_APP_DIR in deploy/deploy.env}"
: "${DEPLOY_SITE_URL:?Set DEPLOY_SITE_URL in deploy/deploy.env}"

PEM="$DEPLOY_PEM"
HOST="$DEPLOY_HOST"
APP_DIR="$DEPLOY_APP_DIR"
SSH="ssh -i $PEM -o StrictHostKeyChecking=no"
# ---------------------------------------------------------------------------

TARGET="${1:-all}"

if [ "$TARGET" = "frontend" ] || [ "$TARGET" = "all" ]; then
  echo "==> Building frontend locally"
  (cd frontend && npm run build)

  echo "==> Pushing dist/ (server never builds)"
  rsync -az --delete --exclude images -e "$SSH" \
    frontend/dist/ "$HOST:$APP_DIR/frontend/dist/"

  echo "==> Pushing store images to dist/images/"
  rsync -az -e "$SSH" \
    frontend/dist/images/ "$HOST:$APP_DIR/frontend/dist/images/"
  rsync -az -e "$SSH" \
    frontend/public/images/ "$HOST:$APP_DIR/frontend/public/images/"

  echo "==> Syncing frontend source (reference only, not built on server)"
  rsync -az -e "$SSH" --exclude node_modules --exclude dist \
    frontend/src/ "$HOST:$APP_DIR/frontend/src/"
  rsync -az -e "$SSH" frontend/index.html frontend/package.json "$HOST:$APP_DIR/frontend/"
fi

if [ "$TARGET" = "backend" ] || [ "$TARGET" = "all" ]; then
  echo "==> Syncing backend (env/media/db excluded)"
  rsync -az -e "$SSH" \
    --exclude '__pycache__' --exclude '.env' --exclude 'db.sqlite3' \
    --exclude 'media/' --exclude 'staticfiles/' \
    backend/ "$HOST:$APP_DIR/backend/"

  echo "==> Migrate + restart gunicorn"
  $SSH "$HOST" "cd $APP_DIR/backend && source ../venv/bin/activate \
    && python manage.py migrate --no-input 2>&1 | tail -2 \
    && python manage.py collectstatic --no-input > /dev/null \
    && sudo systemctl restart gunicorn && sleep 2 \
    && sudo systemctl is-active gunicorn"
fi

echo "==> Verifying"
SITE_URL="$DEPLOY_SITE_URL"
curl -s -o /dev/null -m 15 -w "site: %{http_code}\n" "$SITE_URL/"
curl -s -m 15 "$SITE_URL/api/health/" && echo
echo "DEPLOY COMPLETE"
