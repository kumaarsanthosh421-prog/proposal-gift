import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

function isValidSupabaseUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const hasValidUrl = isValidSupabaseUrl(supabaseUrl);

if (supabaseUrl && !hasValidUrl) {
  console.warn(
    '[supabase] VITE_SUPABASE_URL is not a valid http(s) URL. Falling back to Local Preview Mode.'
  );
}

export const isSupabaseConfigured = Boolean(hasValidUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export const MEMORIES_BUCKET = 'memories';

/**
 * Resolve a storage object path inside the public `memories` bucket into a full URL.
 */
export function getStoragePublicUrl(path: string | null | undefined): string | null {
  if (!path || !supabase) return null;
  const { data } = supabase.storage.from(MEMORIES_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
