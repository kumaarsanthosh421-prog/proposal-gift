# Open Server / SSH Deployment Guide

This project runs as a complete **full-stack application** on any Linux VPS (Ubuntu/Debian) using **Node.js 20+** and the included zero-dependency backend (`server/index.mjs`).

## 1. Connect to your server via SSH
```bash
ssh root@YOUR_SERVER_IP
```

## 2. Install Node.js 20+, Nginx, and PM2 (first time only)
```bash
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx git curl
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

## 3. Upload the project to `/var/www/love-proposal`
From your computer (PowerShell / Terminal):
```bash
scp -r "C:\Users\NEXT GEN\.gemini\antigravity\scratch\love-proposal" root@YOUR_SERVER_IP:/var/www/love-proposal
```
*(Or push to a private GitHub repo and run `git clone ... /var/www/love-proposal` on the server.)*

## 4. Configure `.env` on the server
```bash
cd /var/www/love-proposal
cp .env.example .env
nano .env
```
Set these values:
```env
VITE_BACKEND_MODE=server
VITE_PASSCODE=1402
PORT=3001
HOST=127.0.0.1
ADMIN_EMAIL=your-email@example.com
ADMIN_PASSWORD=your-strong-password
ADMIN_TOKEN_SECRET=paste-a-long-random-string-here
```

## 5. Build & Start with the deploy script
```bash
chmod +x deploy/deploy.sh
./deploy/deploy.sh
pm2 startup
```
Verify the backend is healthy:
```bash
curl http://127.0.0.1:3001/api/health
```

## 6. Configure Nginx + Free HTTPS (SSL)
```bash
sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/love-proposal
sudo nano /etc/nginx/sites-available/love-proposal   # replace your-domain.com
sudo ln -s /etc/nginx/sites-available/love-proposal /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo ufw allow 'Nginx Full' && sudo ufw allow OpenSSH && sudo ufw enable
sudo certbot --nginx -d your-domain.com
```

## 7. Open your live romantic website!
- Public story: `https://your-domain.com/for/for-my-chellam`
- Memories chapter: `https://your-domain.com/for/for-my-chellam/memories`
- Photo Album: `https://your-domain.com/for/for-my-chellam/album`
- Reasons: `https://your-domain.com/for/for-my-chellam/reasons`
- 6-Page Love Letter: `https://your-domain.com/for/for-my-chellam/letter`
- Proposal Finale: `https://your-domain.com/for/for-my-chellam/forever`
- Admin Dashboard: `https://your-domain.com/admin`

All uploaded photos, background music, 6 letter pages, timeline memories, reasons, and her response are saved persistently in `/var/www/love-proposal/server/data/`.
