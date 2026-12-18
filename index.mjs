/**
 * Self-hosted Full-Stack Server for Love Proposal Website
 * Zero external dependencies — pure Node.js (20+).
 *
 * Serves:
 * - Production frontend build (`dist/`) with SPA fallback for all romantic URLs & `/admin`
 * - Uploaded media files (`server/data/uploads/*`) at `/uploads/*`
 * - Full REST API (`/api/*`) backed by atomic JSON persistence (`server/data/db.json`)
 *
 * Usage:
 *   npm run build && npm start
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Load .env without overwriting existing process environment variables
function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@example.com').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_JSON_BYTES = 25 * 1024 * 1024; // 25 MB for compressed images / audio

const ALLOWED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'svg',
  'mp3',
  'wav',
  'm4a',
  'ogg',
  'webm',
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
  '.txt': 'text/plain; charset=utf-8',
};

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function defaultDb() {
  return {
    site_settings: {
      id: 1,
      her_name: 'Chellam',
      your_name: '',
      start_date: null,
      hero_text: 'Naan unkitta oru mukkiyamaana vishayam sollanum...',
      letter: '',
      proposal_question: 'Will you be mine?',
      proposal_subtext: 'No solla try panna kooda, en manasu unnai vidaadhu!',
      yes_title: 'Yaaaay! Nee Yes sonnadhu!',
      yes_message:
        'Thank you for choosing me, chellam! Namma azhagaana journey ippo thaan aarambikkudhu.',
      music_path: null,
      passcode_hint: null,
      updated_at: new Date().toISOString(),
    },
    memories: [],
    memory_photos: [],
    reasons: [],
    proposal_responses: [],
  };
}

function readDb() {
  if (!fs.existsSync(DB_FILE)) {
    const initial = defaultDb();
    writeDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...defaultDb(),
      ...parsed,
      site_settings: {
        ...defaultDb().site_settings,
        ...(parsed.site_settings || {}),
        id: 1,
      },
      memories: Array.isArray(parsed.memories) ? parsed.memories : [],
      memory_photos: Array.isArray(parsed.memory_photos) ? parsed.memory_photos : [],
      reasons: Array.isArray(parsed.reasons) ? parsed.reasons : [],
      proposal_responses: Array.isArray(parsed.proposal_responses)
        ? parsed.proposal_responses
        : [],
    };
  } catch (err) {
    console.error('[server] Failed reading db.json, resetting to defaults:', err);
    const fallback = defaultDb();
    writeDb(fallback);
    return fallback;
  }
}

function writeDb(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

// Initialize db.json immediately on startup
readDb();

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...securityHeaders(),
  });
  res.end(body);
}

function securityHeaders() {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(email) {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + TOKEN_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return { email: String(parsed.email || ADMIN_EMAIL), exp: parsed.exp };
  } catch {
    return null;
  }
}

function requireAdmin(req, res) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const session = match ? verifyToken(match[1].trim()) : null;
  if (!session) {
    sendJson(res, 401, { error: 'Unauthorized — please sign in as admin.' });
    return null;
  }
  return session;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_JSON_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeExt(filename, fallback = 'jpg') {
  const rawExt = path.extname(String(filename || '')).replace(/^\./, '').toLowerCase();
  if (ALLOWED_EXTENSIONS.has(rawExt)) return rawExt;
  return fallback;
}

function saveBase64Upload(dataBase64, filename, fallbackExt = 'jpg') {
  const cleaned = String(dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(cleaned, 'base64');
  if (!buffer.length) {
    throw new Error('EMPTY_FILE');
  }
  const ext = sanitizeExt(filename, fallbackExt);
  const uniqueName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const fullPath = path.join(UPLOADS_DIR, uniqueName);
  fs.writeFileSync(fullPath, buffer);
  return `/uploads/${uniqueName}`;
}

function removeUploadedFile(publicPath) {
  if (!publicPath || typeof publicPath !== 'string' || !publicPath.startsWith('/uploads/')) {
    return;
  }
  const fileName = path.basename(publicPath);
  const target = path.join(UPLOADS_DIR, fileName);
  if (target.startsWith(UPLOADS_DIR) && fs.existsSync(target)) {
    try {
      fs.unlinkSync(target);
    } catch {
      // Ignore cleanup errors
    }
  }
}

function mergeMemoriesWithPhotos(db) {
  const byMemory = new Map();
  for (const photo of db.memory_photos) {
    const arr = byMemory.get(photo.memory_id) || [];
    arr.push(photo);
    byMemory.set(photo.memory_id, arr);
  }

  return [...db.memories]
    .sort((a, b) => {
      const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.memory_date || '').localeCompare(String(b.memory_date || ''));
    })
    .map((m) => ({
      ...m,
      memory_photos: [...(byMemory.get(m.id) || [])].sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      ),
    }));
}

function serveStaticFile(res, filePath, cacheControl = 'public, max-age=3600') {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
    ...securityHeaders(),
  });
  fs.createReadStream(filePath).pipe(res);
}

async function handleApi(req, res, pathname) {
  const method = req.method || 'GET';

  // CORS support for separate dev origins (Vite proxy doesn't need it, but harmless for health checks)
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      ...securityHeaders(),
    });
    res.end();
    return true;
  }

  // Health check
  if (pathname === '/api/health' && method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      service: 'love-proposal-fullstack',
      storage: 'file-db',
      adminConfigured: Boolean(ADMIN_PASSWORD),
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
    return true;
  }

  // Public content payload
  if (pathname === '/api/content' && method === 'GET') {
    const db = readDb();
    const reasons = [...db.reasons].sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );
    sendJson(res, 200, {
      settings: db.site_settings,
      memories: mergeMemoriesWithPhotos(db),
      reasons,
    });
    return true;
  }

  // Public proposal response insert
  if (pathname === '/api/responses' && method === 'POST') {
    const body = await readJsonBody(req);
    const noClicks = Math.max(0, Math.floor(Number(body.no_clicks) || 0));
    const db = readDb();
    const entry = {
      id: crypto.randomUUID(),
      answer: 'yes',
      no_clicks: noClicks,
      created_at: new Date().toISOString(),
    };
    db.proposal_responses.unshift(entry);
    writeDb(db);
    sendJson(res, 201, entry);
    return true;
  }

  // Admin login
  if (pathname === '/api/admin/login' && method === 'POST') {
    if (!ADMIN_PASSWORD) {
      sendJson(res, 503, {
        error:
          'ADMIN_PASSWORD is not set in .env on the server. Set ADMIN_EMAIL and ADMIN_PASSWORD and restart.',
      });
      return true;
    }
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!safeEqual(email, ADMIN_EMAIL) || !safeEqual(password, ADMIN_PASSWORD)) {
      sendJson(res, 401, { error: 'Invalid admin email or password.' });
      return true;
    }
    const token = signToken(ADMIN_EMAIL);
    sendJson(res, 200, {
      token,
      user: { email: ADMIN_EMAIL },
    });
    return true;
  }

  // Protected admin routes
  if (pathname.startsWith('/api/admin/')) {
    const session = requireAdmin(req, res);
    if (!session) return true;

    if (pathname === '/api/admin/session' && method === 'GET') {
      sendJson(res, 200, { user: { email: session.email } });
      return true;
    }

    if (pathname === '/api/admin/settings' && method === 'PUT') {
      const body = await readJsonBody(req);
      const db = readDb();
      const allowed = [
        'her_name',
        'your_name',
        'start_date',
        'hero_text',
        'letter',
        'proposal_question',
        'proposal_subtext',
        'yes_title',
        'yes_message',
        'music_path',
        'passcode_hint',
      ];
      const next = { ...db.site_settings };
      for (const field of allowed) {
        if (Object.prototype.hasOwnProperty.call(body, field)) {
          next[field] = body[field];
        }
      }
      if (next.music_path !== db.site_settings.music_path && db.site_settings.music_path) {
        removeUploadedFile(db.site_settings.music_path);
      }
      next.id = 1;
      next.updated_at = new Date().toISOString();
      db.site_settings = next;
      writeDb(db);
      sendJson(res, 200, next);
      return true;
    }

    if (pathname === '/api/admin/music/upload' && method === 'POST') {
      const body = await readJsonBody(req);
      const urlPath = saveBase64Upload(body.dataBase64, body.filename, 'mp3');
      const db = readDb();
      if (db.site_settings.music_path) {
        removeUploadedFile(db.site_settings.music_path);
      }
      db.site_settings.music_path = urlPath;
      db.site_settings.updated_at = new Date().toISOString();
      writeDb(db);
      sendJson(res, 201, { music_path: urlPath });
      return true;
    }

    // Memories CRUD
    if (pathname === '/api/admin/memories' && method === 'GET') {
      const db = readDb();
      sendJson(res, 200, mergeMemoriesWithPhotos(db));
      return true;
    }

    if (pathname === '/api/admin/memories' && method === 'POST') {
      const body = await readJsonBody(req);
      const db = readDb();
      const row = {
        id: crypto.randomUUID(),
        title: String(body.title || '').trim() || 'Untitled Memory',
        story: body.story ?? '',
        memory_date: body.memory_date || null,
        place: body.place ?? null,
        sort_order: typeof body.sort_order === 'number' ? body.sort_order : db.memories.length,
        created_at: new Date().toISOString(),
      };
      db.memories.push(row);
      writeDb(db);
      sendJson(res, 201, { ...row, memory_photos: [] });
      return true;
    }

    const memoryMatch = pathname.match(/^\/api\/admin\/memories\/([^/]+)$/);
    if (memoryMatch) {
      const id = decodeURIComponent(memoryMatch[1]);
      const db = readDb();
      const idx = db.memories.findIndex((m) => m.id === id);
      if (idx === -1) {
        sendJson(res, 404, { error: 'Memory not found.' });
        return true;
      }

      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const current = db.memories[idx];
        const updated = {
          ...current,
          ...(body.title !== undefined ? { title: String(body.title) } : {}),
          ...(body.story !== undefined ? { story: body.story } : {}),
          ...(body.memory_date !== undefined ? { memory_date: body.memory_date || null } : {}),
          ...(body.place !== undefined ? { place: body.place } : {}),
          ...(typeof body.sort_order === 'number' ? { sort_order: body.sort_order } : {}),
        };
        db.memories[idx] = updated;
        writeDb(db);
        sendJson(res, 200, updated);
        return true;
      }

      if (method === 'DELETE') {
        const photosToDelete = db.memory_photos.filter((p) => p.memory_id === id);
        for (const p of photosToDelete) {
          removeUploadedFile(p.photo_path);
        }
        db.memory_photos = db.memory_photos.filter((p) => p.memory_id !== id);
        db.memories.splice(idx, 1);
        writeDb(db);
        sendJson(res, 200, { ok: true });
        return true;
      }
    }

    // Photos upload / update / delete
    if (pathname === '/api/admin/photos/upload' && method === 'POST') {
      const body = await readJsonBody(req);
      const memoryId = String(body.memory_id || '').trim();
      if (!memoryId) {
        sendJson(res, 400, { error: 'memory_id is required.' });
        return true;
      }
      const db = readDb();
      if (!db.memories.some((m) => m.id === memoryId)) {
        sendJson(res, 404, { error: 'Target memory not found.' });
        return true;
      }
      const urlPath = saveBase64Upload(body.dataBase64, body.filename, 'jpg');
      const photoRow = {
        id: crypto.randomUUID(),
        memory_id: memoryId,
        photo_path: urlPath,
        caption: body.caption ?? null,
        sort_order: typeof body.sort_order === 'number' ? body.sort_order : 0,
        created_at: new Date().toISOString(),
      };
      db.memory_photos.push(photoRow);
      writeDb(db);
      sendJson(res, 201, photoRow);
      return true;
    }

    const photoMatch = pathname.match(/^\/api\/admin\/photos\/([^/]+)$/);
    if (photoMatch) {
      const id = decodeURIComponent(photoMatch[1]);
      const db = readDb();
      const idx = db.memory_photos.findIndex((p) => p.id === id);
      if (idx === -1) {
        sendJson(res, 404, { error: 'Photo not found.' });
        return true;
      }

      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const current = db.memory_photos[idx];
        const updated = {
          ...current,
          ...(body.caption !== undefined ? { caption: body.caption } : {}),
          ...(typeof body.sort_order === 'number' ? { sort_order: body.sort_order } : {}),
        };
        db.memory_photos[idx] = updated;
        writeDb(db);
        sendJson(res, 200, updated);
        return true;
      }

      if (method === 'DELETE') {
        const removed = db.memory_photos[idx];
        removeUploadedFile(removed.photo_path);
        db.memory_photos.splice(idx, 1);
        writeDb(db);
        sendJson(res, 200, { ok: true });
        return true;
      }
    }

    // Reasons CRUD
    if (pathname === '/api/admin/reasons' && method === 'GET') {
      const db = readDb();
      const sorted = [...db.reasons].sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      );
      sendJson(res, 200, sorted);
      return true;
    }

    if (pathname === '/api/admin/reasons' && method === 'POST') {
      const body = await readJsonBody(req);
      const text = String(body.text || '').trim();
      if (!text) {
        sendJson(res, 400, { error: 'text is required.' });
        return true;
      }
      const db = readDb();
      const row = {
        id: crypto.randomUUID(),
        text,
        sort_order: typeof body.sort_order === 'number' ? body.sort_order : db.reasons.length,
        created_at: new Date().toISOString(),
      };
      db.reasons.push(row);
      writeDb(db);
      sendJson(res, 201, row);
      return true;
    }

    const reasonMatch = pathname.match(/^\/api\/admin\/reasons\/([^/]+)$/);
    if (reasonMatch) {
      const id = decodeURIComponent(reasonMatch[1]);
      const db = readDb();
      const idx = db.reasons.findIndex((r) => r.id === id);
      if (idx === -1) {
        sendJson(res, 404, { error: 'Reason not found.' });
        return true;
      }

      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const current = db.reasons[idx];
        const updated = {
          ...current,
          ...(body.text !== undefined ? { text: String(body.text).trim() } : {}),
          ...(typeof body.sort_order === 'number' ? { sort_order: body.sort_order } : {}),
        };
        db.reasons[idx] = updated;
        writeDb(db);
        sendJson(res, 200, updated);
        return true;
      }

      if (method === 'DELETE') {
        db.reasons.splice(idx, 1);
        writeDb(db);
        sendJson(res, 200, { ok: true });
        return true;
      }
    }

    // Proposal responses list
    if (pathname === '/api/admin/responses' && method === 'GET') {
      const db = readDb();
      const sorted = [...db.proposal_responses].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      sendJson(res, 200, sorted);
      return true;
    }
  }

  sendJson(res, 404, { error: `API route not found: ${method} ${pathname}` });
  return true;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    // 1. REST API
    if (pathname.startsWith('/api/')) {
      await handleApi(req, res, pathname);
      return;
    }

    // 2. Uploaded media files (/uploads/*)
    if (pathname.startsWith('/uploads/')) {
      const safeName = path.basename(pathname);
      const filePath = path.join(UPLOADS_DIR, safeName);
      if (filePath.startsWith(UPLOADS_DIR) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        serveStaticFile(res, filePath, 'public, max-age=31536000, immutable');
        return;
      }
      sendJson(res, 404, { error: 'Upload not found.' });
      return;
    }

    // 3. Static production frontend (dist/) with SPA fallback
    if (!fs.existsSync(DIST_DIR)) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', ...securityHeaders() });
      res.end('Frontend build not found. Run `npm run build` first.');
      return;
    }

    const requestedRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const candidate = path.resolve(DIST_DIR, requestedRel);

    if (
      candidate.startsWith(DIST_DIR) &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile()
    ) {
      const isHashedAsset = pathname.startsWith('/assets/');
      serveStaticFile(
        res,
        candidate,
        isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache'
      );
      return;
    }

    // SPA fallback for /for/:slug, /for/:slug/letter, /love/:slug, /admin, etc.
    const indexHtml = path.join(DIST_DIR, 'index.html');
    serveStaticFile(res, indexHtml, 'no-cache');
  } catch (err) {
    const code = err && err.message === 'PAYLOAD_TOO_LARGE' ? 413 : err && err.message === 'INVALID_JSON' ? 400 : 500;
    console.error('[server] Request error:', err);
    if (!res.headersSent) {
      sendJson(res, code, {
        error:
          code === 413
            ? 'Uploaded file is too large (max 25MB).'
            : code === 400
            ? 'Invalid JSON payload.'
            : 'Internal server error.',
      });
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n💖 Love Proposal Full-Stack Server running:`);
  console.log(`   → Local:   http://127.0.0.1:${PORT}`);
  console.log(`   → Health:  http://127.0.0.1:${PORT}/api/health`);
  console.log(`   → Data:    ${DB_FILE}`);
  if (!ADMIN_PASSWORD) {
    console.warn(
      '   ⚠ ADMIN_PASSWORD is not set in .env — set ADMIN_EMAIL & ADMIN_PASSWORD for /admin login!'
    );
  }
  if (!process.env.ADMIN_TOKEN_SECRET) {
    console.warn(
      '   ⚠ ADMIN_TOKEN_SECRET is not set in .env — using a random session secret for this boot.'
    );
  }
  console.log('');
});

function shutdown(signal) {
  console.log(`\n[server] Received ${signal}, shutting down gracefully...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
