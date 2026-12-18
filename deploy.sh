#!/usr/bin/env bash
set -euo pipefail

# Love Proposal SSH VPS Deploy Script
# Usage on your server inside project root:
#   chmod +x deploy/deploy.sh
#   ./deploy/deploy.sh

echo "1/4 Checking Node.js version..."
node -v

echo "2/4 Installing dependencies..."
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

echo "3/4 Building production frontend..."
npm run build

echo "4/4 Starting / restarting server..."
if command -v pm2 >/dev/null 2>&1; then
  if pm2 describe love-proposal >/dev/null 2>&1; then
    pm2 restart love-proposal --update-env
  else
    pm2 start deploy/ecosystem.config.cjs
  fi
  pm2 save
  echo "Done! Check status with: pm2 status"
elif systemctl list-unit-files | grep -q '^love-proposal.service'; then
  sudo systemctl restart love-proposal
  echo "Done! Check status with: sudo systemctl status love-proposal"
else
  echo "Build ready! Start server with: npm start"
fi
