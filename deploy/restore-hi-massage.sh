#!/bin/bash
# Restore Hi Massage production on EC2 — independent from Massage Growth OS demo.
# Usage: ./deploy/restore-hi-massage.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f deploy/deploy.env ]; then
  echo "ERROR: deploy/deploy.env missing"
  exit 1
fi
source deploy/deploy.env

: "${DEPLOY_PEM:?}"
: "${DEPLOY_HOST:?}"
: "${DEPLOY_APP_DIR:?}"
APP_DIR="$DEPLOY_APP_DIR"

if [ ! -f deploy/hi-massage.production.env ]; then
  echo "ERROR: deploy/hi-massage.production.env missing"
  exit 1
fi

SSH="ssh -i $DEPLOY_PEM -o StrictHostKeyChecking=no"

echo "==> Restore nginx (Hi Massage domains only — no demo domains)"
scp -i "$DEPLOY_PEM" -o StrictHostKeyChecking=no \
  deploy/nginx-hi-massage.conf "$DEPLOY_HOST:/tmp/hi_massage.conf"
$SSH "$DEPLOY_HOST" "sudo cp /tmp/hi_massage.conf /etc/nginx/conf.d/hi_massage.conf \
  && sudo nginx -t && sudo systemctl reload nginx"

echo "==> Restore backend/.env from hi-massage.production.env"
scp -i "$DEPLOY_PEM" -o StrictHostKeyChecking=no \
  deploy/hi-massage.production.env "$DEPLOY_HOST:$APP_DIR/backend/.env"

echo "==> Deploy Hi Massage code"
./deploy/deploy.sh all

echo "==> Reseed Hi Massage staff/services"
$SSH "$DEPLOY_HOST" "cd $APP_DIR/backend && source ../venv/bin/activate \
  && python manage.py seed_hi_massage"

echo "==> Verify production branding"
TITLE=$(curl -s -m 20 --resolve himassagespa.com:443:104.21.29.83 https://himassagespa.com/ \
  | grep -o '<title>[^<]*</title>' | head -1 || true)
API=$(curl -s -m 15 --resolve himassagespa.com:443:104.21.29.83 https://himassagespa.com/api/health/ || true)
echo "  Page: $TITLE"
echo "  API:  $API"
if echo "$TITLE" | grep -qi 'Hi Massage'; then
  echo "RESTORE OK — Hi Massage production verified"
else
  echo "WARNING: page title does not contain 'Hi Massage'. Check deploy output."
  exit 1
fi
