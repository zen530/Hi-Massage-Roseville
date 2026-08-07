#!/bin/bash
# First-time EC2 provisioning for Hi Massage Roseville (Amazon Linux 2023).
# Run ON THE SERVER as ec2-user after rsync, or via:
#   ssh ... 'bash -s' < deploy/server-setup.sh
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/hi_massage}"
DB_NAME="${DB_NAME:-hi_massage}"
DB_USER="${DB_USER:-hi_massage_user}"
DB_PASSWORD="${DB_PASSWORD:?Set DB_PASSWORD}"

echo "==> Installing system packages"
sudo dnf update -y
sudo dnf install -y nginx mariadb105-server mariadb105-devel \
  python3-pip python3-devel gcc pkg-config git rsync

echo "==> Swap (1 GB — required on t3.micro)"
if ! swapon --show | grep -q /swapfile; then
  sudo fallocate -l 1G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=1024
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
fi

echo "==> MariaDB"
sudo systemctl enable --now mariadb
sudo mysql -e "CREATE DATABASE IF NOT EXISTS ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
sudo mysql -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';"
sudo mysql -e "GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'localhost';"
sudo mysql -e "FLUSH PRIVILEGES;"

echo "==> App directory"
sudo mkdir -p "$APP_DIR"
sudo chown ec2-user:ec2-user "$APP_DIR"

echo "==> Python venv"
if [ ! -d "$APP_DIR/venv" ]; then
  python3 -m venv "$APP_DIR/venv"
fi
source "$APP_DIR/venv/bin/activate"
pip install --upgrade pip
if [ -f "$APP_DIR/backend/requirements.txt" ]; then
  pip install -r "$APP_DIR/backend/requirements.txt"
fi

echo "==> Nginx + Gunicorn systemd"
sudo cp "$APP_DIR/deploy/nginx-hi-massage.conf" /etc/nginx/conf.d/hi_massage.conf
sudo rm -f /etc/nginx/conf.d/default.conf 2>/dev/null || true
sudo cp "$APP_DIR/deploy/gunicorn.service" /etc/systemd/system/gunicorn.service
sudo systemctl daemon-reload
sudo systemctl enable nginx gunicorn mariadb

echo "==> SERVER SETUP COMPLETE"
