import { isSupabaseConfigured } from './supabase';
import type {
  Memory,
  MemoryPhoto,
  ProposalResponse,
  Reason,
  SiteSettings,
} from '../types/database';

export type BackendMode = 'supabase' | 'server' | 'local';

const TOKEN_STORAGE_KEY = 'love_proposal_server_token';
const CONFIGURED_MODE = (import.meta.env.VITE_BACKEND_MODE || 'auto').trim().toLowerCase();

let cachedModePromise: Promise<BackendMode> | null = null;
let lastResolvedMode: BackendMode = isSupabaseConfigured ? 'supabase' : 'local';

export function getCachedBackendMode(): BackendMode {
  return lastResolvedMode;
}

/**
 * Automatically detects the active backend mode:
 * - `supabase` when VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY are configured (or forced)
 * - `server` when the self-hosted Node.js backend (`/api/health`) is reachable (or forced)
 * - `local` browser IndexedDB preview mode fallback
 */
export function resolveBackendMode(): Promise<BackendMode> {
  if (cachedModePromise) return cachedModePromise;

  cachedModePromise = (async () => {
    if (CONFIGURED_MODE === 'supabase') {
      lastResolvedMode = isSupabaseConfigured ? 'supabase' : 'local';
      return lastResolvedMode;
    }
    if (CONFIGURED_MODE === 'local') {
      lastResolvedMode = 'local';
      return lastResolvedMode;
    }
    if (CONFIGURED_MODE === 'server') {
      lastResolvedMode = 'server';
      return lastResolvedMode;
    }

    // auto mode: prefer Supabase if configured, otherwise probe /api/health
    if (isSupabaseConfigured) {
      lastResolvedMode = 'supabase';
      return lastResolvedMode;
    }

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 1200);
      const res = await fetch('/api/health', {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      window.clearTimeout(timeout);
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean };
        if (data?.ok) {
          lastResolvedMode = 'server';
          return lastResolvedMode;
        }
      }
    } catch {
      // Server not running — fall back smoothly to Local Preview Mode
    }

    lastResolvedMode = 'local';
    return lastResolvedMode;
  })();

  return cachedModePromise;
}

export function getServerToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setServerToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  auth = false
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = getServerToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  const data = text ? (JSON.parse(text) as T & { error?: string }) : ({} as T & { error?: string });

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode file.'));
    reader.readAsDataURL(blob);
  });
}

// ---------- Public API ----------

export interface PublicContentPayload {
  settings: SiteSettings;
  memories: Memory[];
  reasons: Reason[];
}

export function apiFetchContent(): Promise<PublicContentPayload> {
  return apiRequest<PublicContentPayload>('/api/content');
}

export function apiSubmitResponse(noClicks: number): Promise<ProposalResponse> {
  return apiRequest<ProposalResponse>('/api/responses', {
    method: 'POST',
    body: JSON.stringify({ no_clicks: noClicks }),
  });
}

// ---------- Admin Auth ----------

export async function apiLogin(
  email: string,
  password: string
): Promise<{ token: string; user: { email: string } }> {
  const res = await apiRequest<{ token: string; user: { email: string } }>(
    '/api/admin/login',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }
  );
  setServerToken(res.token);
  return res;
}

export async function apiGetSession(): Promise<{ email: string } | null> {
  const token = getServerToken();
  if (!token) return null;
  try {
    const res = await apiRequest<{ user: { email: string } }>(
      '/api/admin/session',
      { method: 'GET' },
      true
    );
    return res.user;
  } catch {
    setServerToken(null);
    return null;
  }
}

export function apiLogout(): void {
  setServerToken(null);
}

// ---------- Admin Settings & Music ----------

export function apiSaveSettings(
  patch: Partial<SiteSettings>
): Promise<SiteSettings> {
  return apiRequest<SiteSettings>(
    '/api/admin/settings',
    {
      method: 'PUT',
      body: JSON.stringify(patch),
    },
    true
  );
}

export async function apiUploadMusic(file: File): Promise<{ music_path: string }> {
  const dataBase64 = await blobToBase64(file);
  return apiRequest<{ music_path: string }>(
    '/api/admin/music/upload',
    {
      method: 'POST',
      body: JSON.stringify({ dataBase64, filename: file.name }),
    },
    true
  );
}

// ---------- Admin Memories & Photos ----------

export function apiFetchMemories(): Promise<Memory[]> {
  return apiRequest<Memory[]>('/api/admin/memories', { method: 'GET' }, true);
}

export function apiCreateMemory(
  payload: Partial<Memory>
): Promise<Memory> {
  return apiRequest<Memory>(
    '/api/admin/memories',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    true
  );
}

export function apiUpdateMemory(
  id: string,
  payload: Partial<Memory>
): Promise<Memory> {
  return apiRequest<Memory>(
    `/api/admin/memories/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    true
  );
}

export function apiDeleteMemory(id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `/api/admin/memories/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    true
  );
}

export async function apiUploadMemoryPhoto(params: {
  memory_id: string;
  blob: Blob;
  filename: string;
  caption?: string | null;
  sort_order?: number;
}): Promise<MemoryPhoto> {
  const dataBase64 = await blobToBase64(params.blob);
  return apiRequest<MemoryPhoto>(
    '/api/admin/photos/upload',
    {
      method: 'POST',
      body: JSON.stringify({
        memory_id: params.memory_id,
        dataBase64,
        filename: params.filename,
        caption: params.caption ?? null,
        sort_order: params.sort_order ?? 0,
      }),
    },
    true
  );
}

export function apiUpdatePhoto(
  id: string,
  payload: Partial<Pick<MemoryPhoto, 'caption' | 'sort_order'>>
): Promise<MemoryPhoto> {
  return apiRequest<MemoryPhoto>(
    `/api/admin/photos/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    true
  );
}

export function apiDeletePhoto(id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `/api/admin/photos/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    true
  );
}

// ---------- Admin Reasons & Responses ----------

export function apiFetchReasons(): Promise<Reason[]> {
  return apiRequest<Reason[]>('/api/admin/reasons', { method: 'GET' }, true);
}

export function apiCreateReason(
  text: string,
  sort_order: number
): Promise<Reason> {
  return apiRequest<Reason>(
    '/api/admin/reasons',
    {
      method: 'POST',
      body: JSON.stringify({ text, sort_order }),
    },
    true
  );
}

export function apiUpdateReason(
  id: string,
  payload: Partial<Pick<Reason, 'text' | 'sort_order'>>
): Promise<Reason> {
  return apiRequest<Reason>(
    `/api/admin/reasons/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    true
  );
}

export function apiDeleteReason(id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `/api/admin/reasons/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    true
  );
}

export function apiFetchResponses(): Promise<ProposalResponse[]> {
  return apiRequest<ProposalResponse[]>(
    '/api/admin/responses',
    { method: 'GET' },
    true
  );
}
