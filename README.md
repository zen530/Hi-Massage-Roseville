# Hi Massage Roseville

Production booking + studio management system for **Hi Massage** in Roseville, CA.
Live site target: https://himassageroseville.com

This repo is fully independent from Zen Massage / James Django — separate GitHub
repo, EC2, database, and branding.

## Features

- **Online booking** — multi-therapist, per-therapist availability, guest checkout,
  email + SMS confirmations
- **Staff roles** — admin (everything), therapist (own schedule, masked client
  phones, client records), frontdesk (schedule, bookings, CRM/SMS — no financials)
- **Client records** — iPad intake form with finger signature + PDF, SOAP notes,
  full per-client history (staff-only)
- **CRM** — customer list, email campaigns, SMS campaigns (TextBee gateway,
  batched + opt-out list + daily cap), configurable per store from the UI
- **Financials** — revenue by day/month/year and per therapist, payment history,
  daily journal, balance sheet, PDF export (admin only)
- **Employee i18n** — English/中文 switch on staff pages (public site stays English)

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 18 + Vite + Tailwind (`frontend/`) |
| Backend | Django 4.2 + DRF, custom JWT auth (`backend/`, settings: `config.settings`) |
| Database | MariaDB/MySQL in production, SQLite for local dev |
| SMS | TextBee gateway (configured in the admin UI, stored in DB) |
| Server | nginx → gunicorn on EC2 t3.micro, Cloudflare in front |

## Repository layout

```
backend/            Django project
  config/           settings, urls, wsgi (store info via env vars — see .env.example)
  apps/bookings     services, therapists, bookings, availability, blocked slots
  apps/users        auth (JWT), roles, CRM customers
  apps/records      intake forms, SOAP notes, PDFs
  apps/accounting   daily journal, assets/liabilities
  apps/sms          TextBee gateway, campaigns, logs, opt-outs
frontend/
  src/config/store.js   ← single place for store branding
  src/pages/            public site + /admin staff portal
  public/images/        store images (logo, map, photos)
deploy/             server scripts
docs/               deployment + setup guides
```

## Local development

```bash
# Backend (Python 3.9+)
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate && python manage.py runserver 0.0.0.0:8000

# Frontend (Node 18+)
cd frontend
npm install
npm run dev        # http://localhost:3000, proxies /api -> :8000
```

## Deployment (t3.micro — IMPORTANT)

**Never run `npm run build` on the server** — a 1 GB instance will OOM and take
the site down. Always build locally and rsync `dist/` up.

1. Copy `deploy/deploy.env.example` → `deploy/deploy.env` and fill in your EC2 details
2. Run `./deploy/deploy.sh`

Full guide: [docs/DEPLOY.md](docs/DEPLOY.md) and [docs/NEW_STORE_SETUP.md](docs/NEW_STORE_SETUP.md).

## Branding

Everything brand-specific lives in three places:
1. `frontend/src/config/store.js` — name, address, phone, services/prices, links
2. `frontend/public/images/` — logo, map, photos (same filenames)
3. `backend/.env` — store name/address/phone + DB/email/secret settings
