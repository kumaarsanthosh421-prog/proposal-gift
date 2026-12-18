import type {
  Memory,
  MemoryPhoto,
  ProposalResponse,
  Reason,
  SiteSettings,
} from '../types/database';

const DB_NAME = 'love_proposal_local_v1';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_BLOBS = 'blobs';

const KEY_SETTINGS = 'site_settings';
const KEY_MEMORIES = 'memories';
const KEY_PHOTOS = 'memory_photos';
const KEY_REASONS = 'reasons';
const KEY_RESPONSES = 'proposal_responses';

export const PHOTO_PAGE_1_MARKER = '__PHOTO_PAGE_1__';
export const PHOTO_PAGE_2_MARKER = '__PHOTO_PAGE_2__';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function kvGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_KV, 'readonly');
    const req = tx.objectStore(STORE_KV).get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function kvSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_KV, 'readwrite');
    tx.objectStore(STORE_KV).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveLocalBlob(path: string, blob: Blob): Promise<string> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).put(blob, path);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return `local://${path}`;
}

export async function getLocalBlobUrl(localPath: string): Promise<string | null> {
  if (!localPath.startsWith('local://')) return null;
  const key = localPath.slice('local://'.length);
  const db = await openDb();
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readonly');
    const req = tx.objectStore(STORE_BLOBS).get(key);
    req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
  return blob ? URL.createObjectURL(blob) : null;
}

export async function deleteLocalBlob(localPath: string): Promise<void> {
  if (!localPath.startsWith('local://')) return;
  const key = localPath.slice('local://'.length);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getLocalSettings(): Promise<SiteSettings> {
  const existing = await kvGet<SiteSettings>(KEY_SETTINGS);
  if (existing) return existing;
  return {
    id: 1,
    her_name: 'Chellam',
    your_name: '',
    start_date: null,
    hero_text: 'Naan unkitta oru mukkiyamaana vishayam sollanum...',
    letter: '',
    proposal_question: 'Will you be mine?',
    proposal_subtext: '',
    yes_title: 'Yaaaay! Nee Yes sonnadhu!',
    yes_message: '',
    music_path: null,
    passcode_hint: null,
  };
}

export async function saveLocalSettings(
  patch: Partial<SiteSettings>
): Promise<SiteSettings> {
  const current = await getLocalSettings();
  const next: SiteSettings = {
    ...current,
    ...patch,
    id: 1,
    updated_at: new Date().toISOString(),
  };
  await kvSet(KEY_SETTINGS, next);
  return next;
}

export async function getLocalMemoriesWithPhotos(): Promise<Memory[]> {
  const [memories, photos] = await Promise.all([
    kvGet<Memory[]>(KEY_MEMORIES),
    kvGet<MemoryPhoto[]>(KEY_PHOTOS),
  ]);
  const list = memories ?? [];
  const allPhotos = photos ?? [];

  const byMemory = new Map<string, MemoryPhoto[]>();
  for (const p of allPhotos) {
    const arr = byMemory.get(p.memory_id) ?? [];
    arr.push(p);
    byMemory.set(p.memory_id, arr);
  }

  return [...list]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((m) => ({
      ...m,
      memory_photos: [...(byMemory.get(m.id) ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
      ),
    }));
}

export async function saveLocalMemories(memories: Memory[]): Promise<void> {
  const stripped = memories.map(({ memory_photos: _mp, ...rest }) => rest);
  await kvSet(KEY_MEMORIES, stripped);
}

export async function getLocalPhotos(): Promise<MemoryPhoto[]> {
  return (await kvGet<MemoryPhoto[]>(KEY_PHOTOS)) ?? [];
}

export async function saveLocalPhotos(photos: MemoryPhoto[]): Promise<void> {
  await kvSet(KEY_PHOTOS, photos);
}

export async function getLocalReasons(): Promise<Reason[]> {
  const list = (await kvGet<Reason[]>(KEY_REASONS)) ?? [];
  return [...list].sort((a, b) => a.sort_order - b.sort_order);
}

export async function saveLocalReasons(reasons: Reason[]): Promise<void> {
  await kvSet(KEY_REASONS, reasons);
}

export async function getLocalResponses(): Promise<ProposalResponse[]> {
  const list = (await kvGet<ProposalResponse[]>(KEY_RESPONSES)) ?? [];
  return [...list].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function addLocalResponse(noClicks: number): Promise<void> {
  const existing = await getLocalResponses();
  const next: ProposalResponse = {
    id: crypto.randomUUID(),
    answer: 'yes',
    no_clicks: noClicks,
    created_at: new Date().toISOString(),
  };
  await kvSet(KEY_RESPONSES, [next, ...existing]);
}
