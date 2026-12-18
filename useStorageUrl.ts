import { useEffect, useState } from 'react';
import { getLocalBlobUrl } from './localPreviewStore';
import { getStoragePublicUrl } from './supabase';

function isDirectUrl(path: string): boolean {
  return (
    path.startsWith('/uploads/') ||
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('data:') ||
    path.startsWith('blob:')
  );
}

/**
 * Resolves a self-hosted `/uploads/...` URL, direct HTTP(S) URL, Supabase `memories`
 * bucket path, or `local://` IndexedDB key into a displayable URL.
 */
export function useStorageUrl(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => {
    if (!path || path.startsWith('local://')) return null;
    if (isDirectUrl(path)) return path;
    return getStoragePublicUrl(path);
  });

  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;

    if (!path) {
      setUrl(null);
      return;
    }

    if (isDirectUrl(path)) {
      setUrl(path);
      return;
    }

    if (!path.startsWith('local://')) {
      setUrl(getStoragePublicUrl(path));
      return;
    }

    getLocalBlobUrl(path).then((resolved) => {
      if (!active) {
        if (resolved) URL.revokeObjectURL(resolved);
        return;
      }
      createdObjectUrl = resolved;
      setUrl(resolved);
    });

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [path]);

  return url;
}
