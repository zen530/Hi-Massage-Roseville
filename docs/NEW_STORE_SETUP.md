# New Store Setup — cloning this template for Massage Store 2, 3, …

Everything brand-specific is centralized. A new store never needs changes
inside components, views, or business logic — only config, env, and images.

## 1. What you edit (the whole list)

| # | Where | What |
|---|---|---|
| 1 | `frontend/src/config/store.js` | Name, tagline, city, phone, address, domain, maps links, hours labels, Facebook, **services & prices** |
| 2 | `frontend/public/images/` | Replace images with the new store's, **keep the same filenames** (`logo.png`, `map.png`, `hero.png`, `setting-*.png`, `frontdesk.png`, `lotion.png`, …) |
| 3 | `frontend/index.html` | `<title>`, meta descriptions, JSON-LD structured data (name, address, prices) |
| 4 | `backend/.env` | Copy from `backend/.env.example` — STORE_* identity, DB, email, secret key, allowed hosts |
| 5 | Marketing copy (optional) | `src/pages/Home.jsx` / `Contact.jsx` prose (testimonials, about text) |

Colors/theme: `frontend/tailwind.config.js` (`zen-*` palette) if the new store
wants a different look.

## 2. Server provisioning (t3.micro friendly)

```bash
# On a fresh EC2 (Amazon Linux 2023, t3.micro):
sudo dnf install -y nginx mariadb105-server python3-pip git
sudo systemctl enable --now nginx mariadb

# 1 GB swap — REQUIRED on 1 GB instances (prevents OOM outages)
sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab

# Database
sudo mysql -e "CREATE DATABASE massage_store CHARACTER SET utf8mb4;
CREATE USER 'massage_store_user'@'localhost' IDENTIFIED BY '<strong-password>';
GRANT ALL ON massage_store.* TO 'massage_store_user'@'localhost';"

# App
sudo mkdir -p /var/www/store && sudo chown ec2-user /var/www/store
cd /var/www/store
git clone <repo-url> .            # or rsync from your machine
python3 -m venv venv && source venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env   # fill in values
cd backend && python manage.py migrate

# Seed data
python manage.py update_pricing        # or edit Service rows for this store
python manage.py seed_therapists --name "<first therapist>"
python manage.py createsuperuser       # admin login

# gunicorn systemd unit + nginx site: copy from deploy/ templates,
# point nginx root at /var/www/store/frontend/dist and proxy /api to :8000
```

## 3. Frontend build & deploy — ALWAYS from your local machine

**Never run `npm run build` on a t3.micro** (1 GB RAM — it will OOM and take
the site down; this happened to store 1).

```bash
./deploy/deploy.sh            # builds locally, rsyncs, restarts — see below
```

## 4. Post-launch checklist

- [ ] `https://<domain>/api/business-info/` shows the new store name/address
- [ ] Booking flow end-to-end (book → email received)
- [ ] Admin login works; add therapists + create their logins (Admin → Therapists)
- [ ] SMS: store owner creates a TextBee account, registers an Android device,
      pastes API key + device ID in **CRM → Text Messages → SMS Settings**,
      sends a test
- [ ] `/intake` works on the store iPad
- [ ] Cloudflare (recommended): proxy DNS, SSL Full
- [ ] Security group: block public 3306 (MariaDB)

## 5. What is per-store vs shared

- **Per store**: .env, store.js, images, index.html meta, DB, TextBee account,
  therapists/services rows, domain + nginx config
- **Shared (this repo)**: all application code — pull updates into every store
  with `git pull` + `./deploy/deploy.sh`
