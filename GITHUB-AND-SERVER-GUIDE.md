# GitHub Upload & Open Server Launch Guide

This package is **clean, secret-free, and verified** — ready to upload straight to GitHub and launch immediately on an open server!

> **Security note:** `.env`, `server/data/`, `node_modules/`, and `dist/` are intentionally **NOT** included in this GitHub package so your password and private photos are never exposed publicly.

---

## Step 1: Upload to GitHub (Choose Option A or B)

### Option A — Upload via GitHub Website (Easiest)
1. Create a **new Private repository** on GitHub (e.g. `love-proposal`).
2. Extract **`love-proposal-fullstack-github.zip`**.
3. Click **Add file → Upload files**, drag ALL files & folders inside `love-proposal-fullstack-github/` (including `.github`, `deploy`, `public`, `server`, `src`, `Dockerfile`, `render.yaml`, `Procfile`, `package.json`, `package-lock.json`, etc.), and click **Commit changes**.

### Option B — Push via Git CLI
```bash
cd love-proposal-fullstack-github
git init
git add .
git commit -m "Initial full-stack love proposal site"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

---

## Step 2: Launch Your Open Server (Choose ANY 1 Option)

### Option 1 — Render.com (Free / Auto-Deploy from GitHub)
1. Open https://render.com → **New → Blueprint** (or **Web Service**).
2. Connect your GitHub repository — `render.yaml` is automatically detected!
3. Set these Environment Variables:
   - `ADMIN_EMAIL` = your email
   - `ADMIN_PASSWORD` = your strong admin password
   - `VITE_PASSCODE` = optional lock screen passcode (leave empty to turn off)
4. Click **Apply / Deploy** — website goes live automatically with HTTPS!
   *(Note: on Render free tier, disk storage resets on redeploy; for permanent photo storage on Render add a persistent disk or use Option 2 / Supabase keys.)*

### Option 2 — Any Ubuntu/Debian VPS via SSH (Permanent Storage!)
Follow [`deploy/SSH-DEPLOY-GUIDE.md`](deploy/SSH-DEPLOY-GUIDE.md):
```bash
ssh root@YOUR_SERVER_IP
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git /var/www/love-proposal
cd /var/www/love-proposal
cp .env.example .env && nano .env
chmod +x deploy/deploy.sh && ./deploy/deploy.sh
```

### Option 3 — Docker (Any Server / Railway / Fly.io)
```bash
docker build -t love-proposal .
docker run -d -p 3001:3001 --env-file .env -v love_data:/app/server/data --name love-proposal love-proposal
```

---

## Step 3: Open Your Live Website
- Story URL: `https://YOUR_DOMAIN/for/for-my-chellam`
- Memories: `https://YOUR_DOMAIN/for/for-my-chellam/memories`
- 2-Page Album: `https://YOUR_DOMAIN/for/for-my-chellam/album`
- Reasons: `https://YOUR_DOMAIN/for/for-my-chellam/reasons`
- 6-Page Love Letter: `https://YOUR_DOMAIN/for/for-my-chellam/letter`
- Proposal Finale: `https://YOUR_DOMAIN/for/for-my-chellam/forever`
- Admin Studio: `https://YOUR_DOMAIN/admin`
- Health Check: `https://YOUR_DOMAIN/api/health`
