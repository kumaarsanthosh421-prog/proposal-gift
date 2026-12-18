import { ChangeEvent, DragEvent, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  ImagePlus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  apiCreateMemory,
  apiDeletePhoto,
  apiFetchMemories,
  apiUpdateMemory,
  apiUpdatePhoto,
  apiUploadMemoryPhoto,
  resolveBackendMode,
} from '../../lib/backend';
import { compressImage } from '../../lib/imageCompression';
import {
  deleteLocalBlob,
  getLocalMemoriesWithPhotos,
  getLocalPhotos,
  PHOTO_PAGE_1_MARKER,
  PHOTO_PAGE_2_MARKER,
  saveLocalBlob,
  saveLocalMemories,
  saveLocalPhotos,
} from '../../lib/localPreviewStore';
import { MEMORIES_BUCKET, supabase } from '../../lib/supabase';
import { useStorageUrl } from '../../lib/useStorageUrl';
import type { Memory, MemoryPhoto } from '../../types/database';

interface QueuedPreview {
  id: string;
  file: File;
  previewUrl: string;
  status: 'pending' | 'compressing' | 'uploading' | 'done' | 'error';
}

function PhotoThumb({ photoPath, alt }: { photoPath: string; alt: string }) {
  const url = useStorageUrl(photoPath);
  if (!url) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-wine-900 text-xs text-blush-300/60">
        Loading...
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      className="h-full w-full object-cover"
    />
  );
}

let ensurePagesInFlight: Promise<[Memory | null, Memory | null]> | null = null;

async function fetchOrCreatePhotoPages(): Promise<[Memory | null, Memory | null]> {
  const mode = await resolveBackendMode();
  if (mode === 'supabase' && supabase) {
    const [memRes, photoRes] = await Promise.all([
      supabase
        .from('memories')
        .select('*')
        .in('place', [PHOTO_PAGE_1_MARKER, PHOTO_PAGE_2_MARKER])
        .order('created_at', { ascending: true }),
      supabase
        .from('memory_photos')
        .select('*')
        .order('sort_order', { ascending: true }),
    ]);

    const existing = (memRes.data as Memory[] | null) ?? [];
    let p1 = existing.find((m) => m.place === PHOTO_PAGE_1_MARKER) ?? null;
    let p2 = existing.find((m) => m.place === PHOTO_PAGE_2_MARKER) ?? null;

    if (!p1) {
      const { data } = await supabase
        .from('memories')
        .insert({
          title: 'Photo Page 1 — Namma Azhagaana Moments',
          story: 'Every smile we captured together lives right here.',
          place: PHOTO_PAGE_1_MARKER,
          sort_order: -2,
        })
        .select()
        .single();
      p1 = (data as Memory | null) ?? null;
    }

    if (!p2) {
      const { data } = await supabase
        .from('memories')
        .insert({
          title: 'Photo Page 2 — Forever Us',
          story: 'More snapshots of our favorite days together.',
          place: PHOTO_PAGE_2_MARKER,
          sort_order: -1,
        })
        .select()
        .single();
      p2 = (data as Memory | null) ?? null;
    }

    const allPhotos = (photoRes.data as MemoryPhoto[] | null) ?? [];
    if (p1) {
      p1 = {
        ...p1,
        memory_photos: allPhotos.filter((ph) => ph.memory_id === p1!.id),
      };
    }
    if (p2) {
      p2 = {
        ...p2,
        memory_photos: allPhotos.filter((ph) => ph.memory_id === p2!.id),
      };
    }

    return [p1, p2];
  }

  if (mode === 'server') {
    const existing = await apiFetchMemories();
    let p1 = existing.find((m) => m.place === PHOTO_PAGE_1_MARKER) ?? null;
    let p2 = existing.find((m) => m.place === PHOTO_PAGE_2_MARKER) ?? null;

    if (!p1) {
      p1 = await apiCreateMemory({
        title: 'Photo Page 1 — Namma Azhagaana Moments',
        story: 'Every smile we captured together lives right here.',
        place: PHOTO_PAGE_1_MARKER,
        sort_order: -2,
      });
    }
    if (!p2) {
      p2 = await apiCreateMemory({
        title: 'Photo Page 2 — Forever Us',
        story: 'More snapshots of our favorite days together.',
        place: PHOTO_PAGE_2_MARKER,
        sort_order: -1,
      });
    }
    return [p1, p2];
  }

  // Local Preview Mode
  const allLocal = await getLocalMemoriesWithPhotos();
  let p1 = allLocal.find((m) => m.place === PHOTO_PAGE_1_MARKER) ?? null;
  let p2 = allLocal.find((m) => m.place === PHOTO_PAGE_2_MARKER) ?? null;

  const toAdd: Memory[] = [];
  if (!p1) {
    p1 = {
      id: crypto.randomUUID(),
      title: 'Photo Page 1 — Namma Azhagaana Moments',
      story: 'Every smile we captured together lives right here.',
      memory_date: null,
      place: PHOTO_PAGE_1_MARKER,
      sort_order: -2,
      memory_photos: [],
    };
    toAdd.push(p1);
  }
  if (!p2) {
    p2 = {
      id: crypto.randomUUID(),
      title: 'Photo Page 2 — Forever Us',
      story: 'More snapshots of our favorite days together.',
      memory_date: null,
      place: PHOTO_PAGE_2_MARKER,
      sort_order: -1,
      memory_photos: [],
    };
    toAdd.push(p2);
  }

  if (toAdd.length > 0) {
    await saveLocalMemories([...allLocal, ...toAdd]);
  }

  return [p1, p2];
}

/**
 * Dedicated editor for the 2 Photo Album Pages ("Engaloda Ella Photos").
 * Supports editing each page's title, note, and uploading/reordering/captioning/deleting all photos.
 */
export function PhotoPagesManager() {
  const [pages, setPages] = useState<[Memory | null, Memory | null]>([
    null,
    null,
  ]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [dropActiveIdx, setDropActiveIdx] = useState<number | null>(null);
  const [uploadQueue, setUploadQueue] = useState<Record<string, QueuedPreview[]>>(
    {}
  );
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>(
    {}
  );
  const [draggedPhoto, setDraggedPhoto] = useState<{
    pageIdx: 0 | 1;
    photoId: string;
  } | null>(null);

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus(''), 3000);
  };

  const ensureAndLoadPages = async () => {
    setLoading(true);
    if (!ensurePagesInFlight) {
      ensurePagesInFlight = fetchOrCreatePhotoPages().finally(() => {
        ensurePagesInFlight = null;
      });
    }
    const result = await ensurePagesInFlight;
    setPages(result);
    setLoading(false);
  };

  useEffect(() => {
    ensureAndLoadPages();
  }, []);

  const updatePageField = (
    pageIdx: 0 | 1,
    patch: Partial<Pick<Memory, 'title' | 'story'>>
  ) => {
    setPages((prev) => {
      const next: [Memory | null, Memory | null] = [...prev] as [
        Memory | null,
        Memory | null,
      ];
      if (next[pageIdx]) {
        next[pageIdx] = { ...next[pageIdx]!, ...patch };
      }
      return next;
    });
  };

  const handleSavePageDetails = async (pageIdx: 0 | 1) => {
    const page = pages[pageIdx];
    if (!page) return;

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('memories')
        .update({
          title: page.title.trim() || `Photo Page ${pageIdx + 1}`,
          story: page.story?.trim() || '',
        })
        .eq('id', page.id);
      flash(error ? `Error: ${error.message}` : `Photo Page ${pageIdx + 1} saved!`);
    } else if (mode === 'server') {
      try {
        await apiUpdateMemory(page.id, {
          title: page.title.trim() || `Photo Page ${pageIdx + 1}`,
          story: page.story?.trim() || '',
        });
        flash(`Photo Page ${pageIdx + 1} saved to server!`);
      } catch (err) {
        flash(err instanceof Error ? `Error: ${err.message}` : 'Save failed');
      }
    } else {
      const all = await getLocalMemoriesWithPhotos();
      const updated = all.map((m) =>
        m.id === page.id
          ? {
              ...m,
              title: page.title.trim() || `Photo Page ${pageIdx + 1}`,
              story: page.story?.trim() || '',
            }
          : m
      );
      await saveLocalMemories(updated);
      flash(`Photo Page ${pageIdx + 1} saved locally!`);
    }
  };

  const uploadPhotos = async (pageIdx: 0 | 1, files: FileList | File[]) => {
    const page = pages[pageIdx];
    if (!page) return;
    const imageFiles = Array.from(files).filter((f) =>
      f.type.startsWith('image/')
    );
    if (imageFiles.length === 0) return;

    const queue: QueuedPreview[] = imageFiles.map((file, idx) => ({
      id: `${Date.now()}-${idx}`,
      file,
      previewUrl: URL.createObjectURL(file),
      status: 'pending',
    }));

    setUploadQueue((prev) => ({ ...prev, [page.id]: queue }));
    setUploadProgress((prev) => ({ ...prev, [page.id]: 0 }));

    let nextOrder =
      page.memory_photos && page.memory_photos.length > 0
        ? Math.max(...page.memory_photos.map((p) => p.sort_order)) + 1
        : 0;

    const uploadedRows: MemoryPhoto[] = [];

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        setUploadQueue((prev) => ({
          ...prev,
          [page.id]: prev[page.id].map((q) =>
            q.id === item.id ? { ...q, status: 'compressing' } : q
          ),
        }));

        const { blob, extension, contentType } = await compressImage(
          item.file,
          1600,
          0.84
        );

        setUploadQueue((prev) => ({
          ...prev,
          [page.id]: prev[page.id].map((q) =>
            q.id === item.id ? { ...q, status: 'uploading' } : q
          ),
        }));

        const filePath = `${page.id}/${Date.now()}-${i}.${extension}`;
        const mode = await resolveBackendMode();

        if (mode === 'supabase' && supabase) {
          const { error: uploadErr } = await supabase.storage
            .from(MEMORIES_BUCKET)
            .upload(filePath, blob, { contentType, upsert: false });
          if (uploadErr) throw uploadErr;

          const { data: row, error: insertErr } = await supabase
            .from('memory_photos')
            .insert({
              memory_id: page.id,
              photo_path: filePath,
              caption: null,
              sort_order: nextOrder++,
            })
            .select()
            .single();
          if (insertErr) throw insertErr;
          if (row) uploadedRows.push(row as MemoryPhoto);
        } else if (mode === 'server') {
          const row = await apiUploadMemoryPhoto({
            memory_id: page.id,
            blob,
            filename: `${Date.now()}-${i}.${extension}`,
            caption: null,
            sort_order: nextOrder++,
          });
          uploadedRows.push(row);
        } else {
          const localPath = await saveLocalBlob(filePath, blob);
          const row: MemoryPhoto = {
            id: crypto.randomUUID(),
            memory_id: page.id,
            photo_path: localPath,
            caption: null,
            sort_order: nextOrder++,
            created_at: new Date().toISOString(),
          };
          const existingPhotos = await getLocalPhotos();
          await saveLocalPhotos([...existingPhotos, row]);
          uploadedRows.push(row);
        }

        setUploadQueue((prev) => ({
          ...prev,
          [page.id]: prev[page.id].map((q) =>
            q.id === item.id ? { ...q, status: 'done' } : q
          ),
        }));
      } catch {
        setUploadQueue((prev) => ({
          ...prev,
          [page.id]: prev[page.id].map((q) =>
            q.id === item.id ? { ...q, status: 'error' } : q
          ),
        }));
      }

      const pct = Math.round(((i + 1) / queue.length) * 100);
      setUploadProgress((prev) => ({ ...prev, [page.id]: pct }));
    }

    if (uploadedRows.length > 0) {
      setPages((prev) => {
        const next: [Memory | null, Memory | null] = [...prev] as [
          Memory | null,
          Memory | null,
        ];
        const target = next[pageIdx];
        if (target) {
          next[pageIdx] = {
            ...target,
            memory_photos: [...(target.memory_photos ?? []), ...uploadedRows],
          };
        }
        return next;
      });
      flash(`${uploadedRows.length} photo(s) added to Page ${pageIdx + 1}!`);
    }

    window.setTimeout(() => {
      queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
      setUploadQueue((prev) => {
        const copy = { ...prev };
        delete copy[page.id];
        return copy;
      });
      setUploadProgress((prev) => {
        const copy = { ...prev };
        delete copy[page.id];
        return copy;
      });
    }, 1000);
  };

  const handleSaveCaption = async (pageIdx: 0 | 1, photo: MemoryPhoto) => {
    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('memory_photos')
        .update({ caption: photo.caption?.trim() || null })
        .eq('id', photo.id);
      if (!error) flash('Caption saved');
    } else if (mode === 'server') {
      await apiUpdatePhoto(photo.id, { caption: photo.caption?.trim() || null });
      flash('Caption saved');
    } else {
      const all = await getLocalPhotos();
      await saveLocalPhotos(
        all.map((p) =>
          p.id === photo.id
            ? { ...p, caption: photo.caption?.trim() || null }
            : p
        )
      );
      flash('Caption saved');
    }

    setPages((prev) => {
      const next: [Memory | null, Memory | null] = [...prev] as [
        Memory | null,
        Memory | null,
      ];
      const target = next[pageIdx];
      if (target) {
        next[pageIdx] = {
          ...target,
          memory_photos: (target.memory_photos ?? []).map((p) =>
            p.id === photo.id ? photo : p
          ),
        };
      }
      return next;
    });
  };

  const handleDeletePhoto = async (pageIdx: 0 | 1, photo: MemoryPhoto) => {
    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      await supabase.storage.from(MEMORIES_BUCKET).remove([photo.photo_path]);
      await supabase.from('memory_photos').delete().eq('id', photo.id);
    } else if (mode === 'server') {
      await apiDeletePhoto(photo.id);
    } else {
      await deleteLocalBlob(photo.photo_path);
      const all = await getLocalPhotos();
      await saveLocalPhotos(all.filter((p) => p.id !== photo.id));
    }

    setPages((prev) => {
      const next: [Memory | null, Memory | null] = [...prev] as [
        Memory | null,
        Memory | null,
      ];
      const target = next[pageIdx];
      if (target) {
        next[pageIdx] = {
          ...target,
          memory_photos: (target.memory_photos ?? []).filter(
            (p) => p.id !== photo.id
          ),
        };
      }
      return next;
    });
    flash('Photo removed');
  };

  const persistPhotoOrder = async (pageIdx: 0 | 1, reordered: MemoryPhoto[]) => {
    setPages((prev) => {
      const next: [Memory | null, Memory | null] = [...prev] as [
        Memory | null,
        Memory | null,
      ];
      if (next[pageIdx]) {
        next[pageIdx] = { ...next[pageIdx]!, memory_photos: reordered };
      }
      return next;
    });

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      await Promise.all(
        reordered.map((p, idx) =>
          supabase!
            .from('memory_photos')
            .update({ sort_order: idx })
            .eq('id', p.id)
        )
      );
    } else if (mode === 'server') {
      await Promise.all(
        reordered.map((p, idx) =>
          apiUpdatePhoto(p.id, { sort_order: idx })
        )
      );
    } else {
      const all = await getLocalPhotos();
      const orderMap = new Map(reordered.map((p, idx) => [p.id, idx]));
      await saveLocalPhotos(
        all.map((p) =>
          orderMap.has(p.id) ? { ...p, sort_order: orderMap.get(p.id)! } : p
        )
      );
    }
    flash('Photo order saved');
  };

  const movePhoto = (pageIdx: 0 | 1, index: number, dir: -1 | 1) => {
    const photos = [...(pages[pageIdx]?.memory_photos ?? [])];
    const target = index + dir;
    if (target < 0 || target >= photos.length) return;
    const [moved] = photos.splice(index, 1);
    photos.splice(target, 0, moved);
    persistPhotoOrder(pageIdx, photos);
  };

  const handleDropPhoto = (pageIdx: 0 | 1, targetPhotoId: string) => {
    if (
      !draggedPhoto ||
      draggedPhoto.pageIdx !== pageIdx ||
      draggedPhoto.photoId === targetPhotoId
    ) {
      return;
    }
    const photos = [...(pages[pageIdx]?.memory_photos ?? [])];
    const fromIdx = photos.findIndex((p) => p.id === draggedPhoto.photoId);
    const toIdx = photos.findIndex((p) => p.id === targetPhotoId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = photos.splice(fromIdx, 1);
    photos.splice(toIdx, 0, moved);
    setDraggedPhoto(null);
    persistPhotoOrder(pageIdx, photos);
  };

  if (loading) {
    return (
      <div className="glass-card h-72 animate-pulse rounded-3xl p-6 sm:p-8" />
    );
  }

  return (
    <div className="space-y-8">
      <div className="glass-card flex flex-wrap items-center justify-between gap-2 rounded-3xl px-6 py-5">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-blush-100">
            Photo Album (2 Pages)
          </h2>
          <p className="text-xs text-blush-300/75">
            Upload all of your photos across Page 1 &amp; Page 2, edit page headings, captions, and order.
          </p>
        </div>
        {status && (
          <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs text-emerald-200">
            {status}
          </span>
        )}
      </div>

      {([0, 1] as const).map((pageIdx) => {
        const page = pages[pageIdx];
        if (!page) return null;
        const photos = page.memory_photos ?? [];
        const queue = uploadQueue[page.id] ?? [];
        const progress = uploadProgress[page.id];

        return (
          <div
            key={page.id}
            className="glass-card space-y-5 rounded-3xl p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/20 text-gold-200">
                  <Camera className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-semibold text-blush-100">
                    Photo Page {pageIdx + 1}
                  </h3>
                  <p className="text-xs text-blush-300/70">
                    {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleSavePageDetails(pageIdx)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-500/20 px-4 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/30"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Page {pageIdx + 1} Title</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-blush-200">
                  Page {pageIdx + 1} Heading
                </label>
                <input
                  type="text"
                  value={page.title}
                  onChange={(e) =>
                    updatePageField(pageIdx, { title: e.target.value })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-blush-200">
                  Page {pageIdx + 1} Note / Subtitle
                </label>
                <input
                  type="text"
                  value={page.story ?? ''}
                  onChange={(e) =>
                    updatePageField(pageIdx, { story: e.target.value })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
                />
              </div>
            </div>

            {/* Drag and drop multi-photo upload */}
            <label
              onDragOver={(e: DragEvent<HTMLLabelElement>) => {
                e.preventDefault();
                setDropActiveIdx(pageIdx);
              }}
              onDragLeave={() => setDropActiveIdx(null)}
              onDrop={(e: DragEvent<HTMLLabelElement>) => {
                e.preventDefault();
                setDropActiveIdx(null);
                if (e.dataTransfer.files?.length) {
                  uploadPhotos(pageIdx, e.dataTransfer.files);
                }
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
                dropActiveIdx === pageIdx
                  ? 'border-gold-300 bg-rose-500/15'
                  : 'border-rose-200/20 bg-wine-950/40 hover:border-rose-300/40'
              }`}
            >
              <ImagePlus className="h-7 w-7 text-gold-300" />
              <p className="mt-2 text-xs font-medium text-blush-100">
                Drop all photos for Page {pageIdx + 1} here or tap to select multiple
              </p>
              <p className="mt-0.5 text-[11px] text-blush-300/65">
                Auto-compressed to 1600px max width
              </p>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  if (e.target.files?.length) {
                    uploadPhotos(pageIdx, e.target.files);
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />
            </label>

            {queue.length > 0 && (
              <div className="space-y-3 rounded-2xl bg-wine-950/60 p-4">
                <div className="flex items-center justify-between text-xs text-gold-200">
                  <span>Uploading {queue.length} photo(s)...</span>
                  <span>{progress ?? 0}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-gold-300 transition-all duration-300"
                    style={{ width: `${progress ?? 0}%` }}
                  />
                </div>
              </div>
            )}

            {photos.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {photos.map((photo, pIdx) => (
                  <div
                    key={photo.id}
                    draggable
                    onDragStart={() =>
                      setDraggedPhoto({ pageIdx, photoId: photo.id })
                    }
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropPhoto(pageIdx, photo.id)}
                    className="rounded-2xl border border-rose-200/15 bg-wine-950/60 p-3"
                  >
                    <div className="aspect-[4/3] overflow-hidden rounded-xl bg-wine-900">
                      <PhotoThumb
                        photoPath={photo.photo_path}
                        alt={photo.caption || page.title}
                      />
                    </div>

                    <input
                      type="text"
                      value={photo.caption ?? ''}
                      placeholder="Add caption..."
                      onChange={(e) => {
                        const val = e.target.value;
                        setPages((prev) => {
                          const next: [Memory | null, Memory | null] = [
                            ...prev,
                          ] as [Memory | null, Memory | null];
                          const target = next[pageIdx];
                          if (target) {
                            next[pageIdx] = {
                              ...target,
                              memory_photos: (target.memory_photos ?? []).map(
                                (p) =>
                                  p.id === photo.id
                                    ? { ...p, caption: val }
                                    : p
                              ),
                            };
                          }
                          return next;
                        });
                      }}
                      className="mt-2.5 min-h-[38px] w-full rounded-lg border border-rose-200/15 bg-wine-900/60 px-2.5 text-xs text-blush-100 placeholder:text-blush-300/35 focus:border-gold-300/50 focus:outline-none"
                    />

                    <div className="mt-2 flex items-center justify-between gap-1">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => movePhoto(pageIdx, pIdx, -1)}
                          disabled={pIdx === 0}
                          aria-label="Move photo left"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-blush-200 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePhoto(pageIdx, pIdx, 1)}
                          disabled={pIdx === photos.length - 1}
                          aria-label="Move photo right"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-blush-200 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                        </button>
                      </div>

                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleSaveCaption(pageIdx, photo)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 text-[11px] text-emerald-200 hover:bg-emerald-500/30"
                        >
                          <Save className="h-3 w-3" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePhoto(pageIdx, photo)}
                          aria-label="Delete photo"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
