# Deploy Guide — Hi Massage Roseville

Deploy Hi Massage to its **own EC2 instance**. This repo is independent from
Zen Massage / James Django — never deploy to Zen's server.

## Prerequisites

1. A fresh EC2 instance (Amazon Linux 2023, t3.micro recommended)
2. `deploy/deploy.env` filled in from `deploy/deploy.env.example`
3. Domain pointed at the new EC2 (Cloudflare recommended)

See [NEW_STORE_SETUP.md](NEW_STORE_SETUP.md) for full server provisioning.

## Deploy (from your Mac)

```bash
# 1. Copy and fill in deploy settings (once)
cp deploy/deploy.env.example deploy/deploy.env
# Edit: DEPLOY_PEM, DEPLOY_HOST, DEPLOY_APP_DIR, DEPLOY_SITE_URL

# 2. One-command deploy (builds locally, rsyncs, migrates, restarts)
./deploy/deploy.sh
```

### Deploy frontend only or backend only

```bash
./deploy/deploy.sh frontend
./deploy/deploy.sh backend
```

## First-time server setup (after provisioning EC2)

```bash
ssh -i ~/Desktop/pem/himassage-roseville.pem ec2-user@YOUR_EC2_IP

cd /var/www/hi_massage/backend
source ../venv/bin/activate
cp .env.example .env          # fill in SECRET_KEY, DB, email, store info
python manage.py migrate
python manage.py update_pricing
python manage.py seed_therapists --name "Your Therapist Name"
python manage.py createsuperuser
sudo systemctl restart gunicorn
```

## Post-deploy checklist

- `curl -s https://himassageroseville.com/api/business-info/` → shows Hi Massage + Roseville address
- Booking flow end-to-end (book → email received)
- Admin login works at `/admin/login`
- Admin → Therapists: add therapists and create their logins
- `/intake` works on the store iPad
- Cloudflare: proxy DNS, SSL Full
- Security group: block public port 3306 (MariaDB)

## Important: never build on the server

The t3.micro (1 GB RAM) will OOM if you run `npm run build` on the server.
Always build locally — `deploy/deploy.sh` handles this automatically.

## Rollback

Restore previous code via git on the server or rsync an older build, then:

```bash
sudo systemctl restart gunicorn
```

Schema changes are additive, so rolling back code usually does not require a DB rollback.
