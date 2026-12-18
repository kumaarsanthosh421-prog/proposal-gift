# Love Proposal Website — Full-Stack Edition

A romantic, mobile-first **Full-Stack Love Proposal** web app built with React, Vite, TypeScript, Tailwind CSS, Framer Motion, and a zero-dependency **Node.js backend (`server/index.mjs`)** — with full **Supabase** and **Local Preview Mode** compatibility.

## Features
- **Unique Romantic URLs**
  - `/for/<slug>` — Our Story (Hero & Live Togetherness Counter)
  - `/for/<slug>/memories` — Memories Timeline with polaroids & swipeable lightbox
  - `/for/<slug>/album` — 2-Page Photo Album
  - `/for/<slug>/reasons` — Reasons I Love You cards
  - `/for/<slug>/letter` — 6-Page Interactive Love Letter (typewriter effect)
  - `/for/<slug>/forever` — Playful Proposal finale (growing Yes button, runaway No button, heart confetti, response tracking)
  - `/admin` — Full Admin Studio (protected login in server/Supabase mode)
- **Cute & Creative Pop-ups**
  - Floating animated glass pop-up card with pulsing emoji, sparkles, Tanglish headline, and auto-dismiss progress bar whenever opening a page, navigating chapters via the floating bottom dock, flipping Photo Album pages (1–2), turning Love Letter pages (1–6), or switching Admin Studio tabs.
- **3 Flexible Backend Modes (`VITE_BACKEND_MODE=auto`)**
  1. **Self-Hosted Full-Stack Node.js Server** (`server/index.mjs`) — persistent JSON DB (`server/data/db.json`), file uploads (`server/data/uploads/`), secure HMAC-SHA256 admin auth, SPA static serving, `/api/health`. Ready for any SSH VPS!
  2. **Supabase** — automatically active when `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` are set (run `supabase-schema.sql` first).
  3. **Local Preview Mode** — IndexedDB fallback when running frontend-only with no backend configured.

## Quick Start

### 1. Local Development (Frontend only)
```bash
npm install
npm run dev
```

### 2. Local Full-Stack Mode (Frontend + Backend API)
Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_TOKEN_SECRET` in `.env`, then:
```bash
# Terminal 1: backend API server (port 3001)
npm run server

# Terminal 2: Vite dev server (proxies /api & /uploads to 3001)
npm run dev
```

### 3. Production Build & Full-Stack Server
```bash
npm run build
npm start
```

### 4. Deploy to an Open Server via SSH (Ubuntu/Debian VPS)
Everything is ready inside `deploy/`:
- `deploy/SSH-DEPLOY-GUIDE.md` — full step-by-step guide
- `deploy/deploy.sh` — automated build & restart script
- `deploy/nginx.conf.example` — Nginx reverse proxy + SSL ready
- `deploy/ecosystem.config.cjs` — PM2 config
- `deploy/love-proposal.service` — systemd unit

## Scripts
- `npm run dev` — start Vite dev server
- `npm run server` / `npm start` — start full-stack Node.js server
- `npm run build` — typecheck (`tsc -b`) and production build (`vite build`)
- `npm run typecheck` — strict TypeScript check (`tsc --noEmit`)
- `npm run preview` — preview built frontend
