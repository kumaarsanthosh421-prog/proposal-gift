import { ChangeEvent, DragEvent, FormEvent, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  GripVertical,
  ImagePlus,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  apiCreateMemory,
  apiDeleteMemory,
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

function AdminPhotoThumb({
  photoPath,
  alt,
}: {
  photoPath: string;
  alt: string;
}) {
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

/**
 * Memories Timeline Manager:
 * - Add, edit, delete timeline memories (title, story, date, place)
 * - Drag-and-drop (and mobile arrow) reordering of memories
 * - Drag-and-drop multi-photo upload with thumbnails, progress bar, and 1600px compression
 */
export function MemoriesManager() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [memoryDate, setMemoryDate] = useState('');
  const [place, setPlace] = useState('');
  const [story, setStory] = useState('');
  const [savingMemory, setSavingMemory] = useState(false);

  const [draggedMemoryId, setDraggedMemoryId] = useState<string | null>(null);
  const [draggedPhoto, setDraggedPhoto] = useState<{
    memoryId: string;
    photoId: string;
  } | null>(null);

  const [uploadQueueByMemory, setUploadQueueByMemory] = useState<
    Record<string, QueuedPreview[]>
  >({});
  const [uploadProgressByMemory, setUploadProgressByMemory] = useState<
    Record<string, number>
  >({});
  const [dropActiveMemoryId, setDropActiveMemoryId] = useState<string | null>(
    null
  );

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus(''), 3000);
  };

  const loadMemories = async () => {
    setLoading(true);
    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const [memRes, photoRes] = await Promise.all([
        supabase
          .from('memories')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('memory_date', { ascending: true }),
        supabase
          .from('memory_photos')
          .select('*')
          .order('sort_order', { ascending: true }),
      ]);

      const photoMap = new Map<string, MemoryPhoto[]>();
      for (const p of (photoRes.data as MemoryPhoto[] | null) ?? []) {
        const list = photoMap.get(p.memory_id) ?? [];
        list.push(p);
        photoMap.set(p.memory_id, list);
      }

      const merged = ((memRes.data as Memory[] | null) ?? [])
        .filter(
          (m) =>
            m.place !== PHOTO_PAGE_1_MARKER && m.place !== PHOTO_PAGE_2_MARKER
        )
        .map((m) => ({
          ...m,
          memory_photos: photoMap.get(m.id) ?? [],
        }));
      setMemories(merged);
    } else if (mode === 'server') {
      const all = await apiFetchMemories();
      setMemories(
        all.filter(
          (m) =>
            m.place !== PHOTO_PAGE_1_MARKER && m.place !== PHOTO_PAGE_2_MARKER
        )
      );
    } else {
      const all = await getLocalMemoriesWithPhotos();
      setMemories(
        all.filter(
          (m) =>
            m.place !== PHOTO_PAGE_1_MARKER && m.place !== PHOTO_PAGE_2_MARKER
        )
      );
    }
    setLoading(false);
  };

  useEffect(() => {
    loadMemories();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setMemoryDate('');
    setPlace('');
    setStory('');
  };

  const startEdit = (m: Memory) => {
    setEditingId(m.id);
    setTitle(m.title);
    setMemoryDate(m.memory_date ?? '');
    setPlace(m.place ?? '');
    setStory(m.story ?? '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveMemory = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSavingMemory(true);

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      if (editingId) {
        const { error } = await supabase
          .from('memories')
          .update({
            title: title.trim(),
            memory_date: memoryDate || null,
            place: place.trim() || null,
            story: story.trim(),
          })
          .eq('id', editingId);

        if (!error) {
          setMemories((prev) =>
            prev.map((m) =>
              m.id === editingId
                ? {
                    ...m,
                    title: title.trim(),
                    memory_date: memoryDate || null,
                    place: place.trim() || null,
                    story: story.trim(),
                  }
                : m
            )
          );
          flash('Memory updated!');
          resetForm();
        }
      } else {
        const nextOrder =
          memories.length > 0
            ? Math.max(...memories.map((m) => m.sort_order), 0) + 1
            : 0;

        const { data, error } = await supabase
          .from('memories')
          .insert({
            title: title.trim(),
            memory_date: memoryDate || null,
            place: place.trim() || null,
            story: story.trim(),
            sort_order: nextOrder,
          })
          .select()
          .single();

        if (!error && data) {
          setMemories((prev) => [
            ...prev,
            { ...(data as Memory), memory_photos: [] },
          ]);
          flash('Memory added! Now drop photos below.');
          resetForm();
        }
      }
    } else if (mode === 'server') {
      if (editingId) {
        await apiUpdateMemory(editingId, {
          title: title.trim(),
          memory_date: memoryDate || null,
          place: place.trim() || null,
          story: story.trim(),
        });
        setMemories((prev) =>
          prev.map((m) =>
            m.id === editingId
              ? {
                  ...m,
                  title: title.trim(),
                  memory_date: memoryDate || null,
                  place: place.trim() || null,
                  story: story.trim(),
                }
              : m
          )
        );
        flash('Memory updated on server!');
        resetForm();
      } else {
        const nextOrder =
          memories.length > 0
            ? Math.max(...memories.map((m) => m.sort_order), 0) + 1
            : 0;
        const created = await apiCreateMemory({
          title: title.trim(),
          memory_date: memoryDate || null,
          place: place.trim() || null,
          story: story.trim(),
          sort_order: nextOrder,
        });
        setMemories((prev) => [...prev, { ...created, memory_photos: [] }]);
        flash('Memory added! Now drop photos below.');
        resetForm();
      }
    } else {
      const all = await getLocalMemoriesWithPhotos();
      if (editingId) {
        const updatedAll = all.map((m) =>
          m.id === editingId
            ? {
                ...m,
                title: title.trim(),
                memory_date: memoryDate || null,
                place: place.trim() || null,
                story: story.trim(),
              }
            : m
        );
        await saveLocalMemories(updatedAll);
        setMemories((prev) =>
          prev.map((m) =>
            m.id === editingId
              ? {
                  ...m,
                  title: title.trim(),
                  memory_date: memoryDate || null,
                  place: place.trim() || null,
                  story: story.trim(),
                }
              : m
          )
        );
        flash('Memory updated!');
        resetForm();
      } else {
        const nextOrder =
          memories.length > 0
            ? Math.max(...memories.map((m) => m.sort_order), 0) + 1
            : 0;
        const created: Memory = {
          id: crypto.randomUUID(),
          title: title.trim(),
          memory_date: memoryDate || null,
          place: place.trim() || null,
          story: story.trim(),
          sort_order: nextOrder,
          created_at: new Date().toISOString(),
          memory_photos: [],
        };
        await saveLocalMemories([...all, created]);
        setMemories((prev) => [...prev, created]);
        flash('Memory added locally!');
        resetForm();
      }
    }

    setSavingMemory(false);
  };

  const handleDeleteMemory = async (memory: Memory) => {
    const paths = (memory.memory_photos ?? []).map((p) => p.photo_path);

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      if (paths.length > 0) {
        await supabase.storage.from(MEMORIES_BUCKET).remove(paths);
      }
      const { error } = await supabase
        .from('memories')
        .delete()
        .eq('id', memory.id);
      if (!error) {
        setMemories((prev) => prev.filter((m) => m.id !== memory.id));
        if (editingId === memory.id) resetForm();
        flash('Memory deleted');
      }
    } else if (mode === 'server') {
      await apiDeleteMemory(memory.id);
      setMemories((prev) => prev.filter((m) => m.id !== memory.id));
      if (editingId === memory.id) resetForm();
      flash('Memory deleted');
    } else {
      for (const p of paths) await deleteLocalBlob(p);
      const [allMem, allPhotos] = await Promise.all([
        getLocalMemoriesWithPhotos(),
        getLocalPhotos(),
      ]);
      await Promise.all([
        saveLocalMemories(allMem.filter((m) => m.id !== memory.id)),
        saveLocalPhotos(allPhotos.filter((p) => p.memory_id !== memory.id)),
      ]);
      setMemories((prev) => prev.filter((m) => m.id !== memory.id));
      if (editingId === memory.id) resetForm();
      flash('Memory deleted');
    }
  };

  const persistMemoryOrder = async (reordered: Memory[]) => {
    const normalized = reordered.map((m, idx) => ({ ...m, sort_order: idx }));
    setMemories(normalized);

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      await Promise.all(
        normalized.map((m, idx) =>
          supabase!.from('memories').update({ sort_order: idx }).eq('id', m.id)
        )
      );
    } else if (mode === 'server') {
      await Promise.all(
        normalized.map((m, idx) => apiUpdateMemory(m.id, { sort_order: idx }))
      );
    } else {
      const all = await getLocalMemoriesWithPhotos();
      const photoPages = all.filter(
        (m) =>
          m.place === PHOTO_PAGE_1_MARKER || m.place === PHOTO_PAGE_2_MARKER
      );
      await saveLocalMemories([...photoPages, ...normalized]);
    }
    flash('Timeline order updated');
  };

  const moveMemory = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= memories.length) return;
    const copy = [...memories];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    persistMemoryOrder(copy);
  };

  const handleDropMemory = (targetId: string) => {
    if (!draggedMemoryId || draggedMemoryId === targetId) return;
    const fromIdx = memories.findIndex((m) => m.id === draggedMemoryId);
    const toIdx = memories.findIndex((m) => m.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const copy = [...memories];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setDraggedMemoryId(null);
    persistMemoryOrder(copy);
  };

  const uploadPhotosForMemory = async (
    memoryId: string,
    files: FileList | File[]
  ) => {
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

    setUploadQueueByMemory((prev) => ({ ...prev, [memoryId]: queue }));
    setUploadProgressByMemory((prev) => ({ ...prev, [memoryId]: 0 }));

    const targetMemory = memories.find((m) => m.id === memoryId);
    let nextOrder =
      targetMemory?.memory_photos && targetMemory.memory_photos.length > 0
        ? Math.max(...targetMemory.memory_photos.map((p) => p.sort_order)) + 1
        : 0;

    const uploadedRows: MemoryPhoto[] = [];

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        setUploadQueueByMemory((prev) => ({
          ...prev,
          [memoryId]: prev[memoryId].map((q) =>
            q.id === item.id ? { ...q, status: 'compressing' } : q
          ),
        }));

        const { blob, extension, contentType } = await compressImage(
          item.file,
          1600,
          0.84
        );

        setUploadQueueByMemory((prev) => ({
          ...prev,
          [memoryId]: prev[memoryId].map((q) =>
            q.id === item.id ? { ...q, status: 'uploading' } : q
          ),
        }));

        const filePath = `${memoryId}/${Date.now()}-${i}.${extension}`;

        const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
          const { error: uploadErr } = await supabase.storage
            .from(MEMORIES_BUCKET)
            .upload(filePath, blob, { contentType, upsert: false });

          if (uploadErr) throw uploadErr;

          const { data: row, error: insertErr } = await supabase
            .from('memory_photos')
            .insert({
              memory_id: memoryId,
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
            memory_id: memoryId,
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
            memory_id: memoryId,
            photo_path: localPath,
            caption: null,
            sort_order: nextOrder++,
            created_at: new Date().toISOString(),
          };
          const existingPhotos = await getLocalPhotos();
          await saveLocalPhotos([...existingPhotos, row]);
          uploadedRows.push(row);
        }

        setUploadQueueByMemory((prev) => ({
          ...prev,
          [memoryId]: prev[memoryId].map((q) =>
            q.id === item.id ? { ...q, status: 'done' } : q
          ),
        }));
      } catch {
        setUploadQueueByMemory((prev) => ({
          ...prev,
          [memoryId]: prev[memoryId].map((q) =>
            q.id === item.id ? { ...q, status: 'error' } : q
          ),
        }));
      }

      const pct = Math.round(((i + 1) / queue.length) * 100);
      setUploadProgressByMemory((prev) => ({ ...prev, [memoryId]: pct }));
    }

    if (uploadedRows.length > 0) {
      setMemories((prev) =>
        prev.map((m) =>
          m.id === memoryId
            ? {
                ...m,
                memory_photos: [...(m.memory_photos ?? []), ...uploadedRows],
              }
            : m
        )
      );
      flash(`${uploadedRows.length} photo(s) uploaded!`);
    }

    window.setTimeout(() => {
      queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
      setUploadQueueByMemory((prev) => {
        const copy = { ...prev };
        delete copy[memoryId];
        return copy;
      });
      setUploadProgressByMemory((prev) => {
        const copy = { ...prev };
        delete copy[memoryId];
        return copy;
      });
    }, 1200);
  };

  const handlePhotoDropZone = (
    e: DragEvent<HTMLLabelElement>,
    memoryId: string
  ) => {
    e.preventDefault();
    setDropActiveMemoryId(null);
    if (e.dataTransfer.files?.length) {
      uploadPhotosForMemory(memoryId, e.dataTransfer.files);
    }
  };

  const handlePhotoInput = (
    e: ChangeEvent<HTMLInputElement>,
    memoryId: string
  ) => {
    if (e.target.files?.length) {
      uploadPhotosForMemory(memoryId, e.target.files);
      e.target.value = '';
    }
  };

  const handleUpdateCaption = async (
    memoryId: string,
    photo: MemoryPhoto
  ) => {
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

    setMemories((prev) =>
      prev.map((m) =>
        m.id === memoryId
          ? {
              ...m,
              memory_photos: (m.memory_photos ?? []).map((p) =>
                p.id === photo.id ? photo : p
              ),
            }
          : m
      )
    );
  };

  const handleDeletePhoto = async (memoryId: string, photo: MemoryPhoto) => {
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

    setMemories((prev) =>
      prev.map((m) =>
        m.id === memoryId
          ? {
              ...m,
              memory_photos: (m.memory_photos ?? []).filter(
                (p) => p.id !== photo.id
              ),
            }
          : m
      )
    );
    flash('Photo deleted');
  };

  const persistPhotoOrder = async (
    memoryId: string,
    reordered: MemoryPhoto[]
  ) => {
    setMemories((prev) =>
      prev.map((m) =>
        m.id === memoryId ? { ...m, memory_photos: reordered } : m
      )
    );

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
        reordered.map((p, idx) => apiUpdatePhoto(p.id, { sort_order: idx }))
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

  const handleDropPhoto = (memoryId: string, targetPhotoId: string) => {
    if (
      !draggedPhoto ||
      draggedPhoto.memoryId !== memoryId ||
      draggedPhoto.photoId === targetPhotoId
    ) {
      return;
    }
    const mem = memories.find((m) => m.id === memoryId);
    const photos = [...(mem?.memory_photos ?? [])];
    const fromIdx = photos.findIndex((p) => p.id === draggedPhoto.photoId);
    const toIdx = photos.findIndex((p) => p.id === targetPhotoId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = photos.splice(fromIdx, 1);
    photos.splice(toIdx, 0, moved);
    setDraggedPhoto(null);
    persistPhotoOrder(memoryId, photos);
  };

  const movePhoto = (
    memoryId: string,
    index: number,
    direction: -1 | 1
  ) => {
    const mem = memories.find((m) => m.id === memoryId);
    const photos = [...(mem?.memory_photos ?? [])];
    const target = index + direction;
    if (target < 0 || target >= photos.length) return;
    const [moved] = photos.splice(index, 1);
    photos.splice(target, 0, moved);
    persistPhotoOrder(memoryId, photos);
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSaveMemory}
        className="glass-card space-y-4 rounded-3xl p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl font-semibold text-blush-100">
            {editingId ? 'Edit Timeline Memory' : 'Add Timeline Memory'}
          </h2>
          <div className="flex items-center gap-2">
            {status && (
              <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs text-emerald-200">
                {status}
              </span>
            )}
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs text-blush-200"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-blush-200">
              Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="First Coffee Date"
              className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-blush-200">
              Date
            </label>
            <input
              type="date"
              value={memoryDate}
              onChange={(e) => setMemoryDate(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-blush-200">
              Place
            </label>
            <input
              type="text"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="Besant Nagar Beach"
              className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Story
          </label>
          <textarea
            rows={3}
            value={story}
            onChange={(e) => setStory(e.target.value)}
            placeholder="Annikki nadandha azhagaana vishayam..."
            className="w-full rounded-xl border border-rose-200/20 bg-wine-950/70 p-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingMemory || !title.trim()}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 px-6 text-sm font-medium text-white shadow-glow transition hover:brightness-110 disabled:opacity-50"
          >
            {editingId ? (
              <>
                <Save className="h-4 w-4" />
                <span>{savingMemory ? 'Updating...' : 'Update Memory'}</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>{savingMemory ? 'Adding...' : 'Add Memory'}</span>
              </>
            )}
          </button>
        </div>
      </form>

      <div className="space-y-5">
        {loading ? (
          <div className="glass-card h-40 animate-pulse rounded-3xl" />
        ) : memories.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center text-sm text-blush-300/75">
            No timeline memories yet. Add a memory above (or use the &ldquo;2 Photo Pages&rdquo; tab to upload all of your album photos!).
          </div>
        ) : (
          memories.map((memory, idx) => {
            const photos = memory.memory_photos ?? [];
            const queue = uploadQueueByMemory[memory.id] ?? [];
            const progress = uploadProgressByMemory[memory.id];

            return (
              <div
                key={memory.id}
                draggable
                onDragStart={() => setDraggedMemoryId(memory.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropMemory(memory.id)}
                className="glass-card rounded-3xl p-5 sm:p-7"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <GripVertical className="mt-1 hidden h-5 w-5 cursor-grab text-blush-300/50 sm:block" />
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-blush-100">
                        {memory.title}
                      </h3>
                      <p className="text-xs text-gold-200/80">
                        {[memory.memory_date, memory.place]
                          .filter(Boolean)
                          .join(' • ') || 'No date/place'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveMemory(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move memory up"
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-blush-200 hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveMemory(idx, 1)}
                      disabled={idx === memories.length - 1}
                      aria-label="Move memory down"
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-blush-200 hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(memory)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg bg-white/10 px-3 text-xs text-blush-100 hover:bg-white/15"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMemory(memory)}
                      aria-label="Delete memory"
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {memory.story && (
                  <p className="mt-3 text-sm text-blush-200/80">
                    {memory.story}
                  </p>
                )}

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropActiveMemoryId(memory.id);
                  }}
                  onDragLeave={() => setDropActiveMemoryId(null)}
                  onDrop={(e) => handlePhotoDropZone(e, memory.id)}
                  className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
                    dropActiveMemoryId === memory.id
                      ? 'border-gold-300 bg-rose-500/15'
                      : 'border-rose-200/20 bg-wine-950/40 hover:border-rose-300/40'
                  }`}
                >
                  <ImagePlus className="h-6 w-6 text-gold-300" />
                  <p className="mt-2 text-xs font-medium text-blush-100">
                    Drop multiple photos here or tap to select
                  </p>
                  <p className="mt-0.5 text-[11px] text-blush-300/65">
                    Auto-compressed to 1600px max width before upload
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => handlePhotoInput(e, memory.id)}
                    className="hidden"
                  />
                </label>

                {queue.length > 0 && (
                  <div className="mt-4 space-y-3 rounded-2xl bg-wine-950/60 p-4">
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
                    <div className="flex flex-wrap gap-2">
                      {queue.map((q) => (
                        <div
                          key={q.id}
                          className="relative h-16 w-16 overflow-hidden rounded-xl border border-rose-200/20"
                        >
                          <img
                            src={q.previewUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center text-[9px] text-white">
                            {q.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {photos.length > 0 && (
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {photos.map((photo, pIdx) => (
                      <div
                        key={photo.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedPhoto({
                            memoryId: memory.id,
                            photoId: photo.id,
                          });
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.stopPropagation();
                          handleDropPhoto(memory.id, photo.id);
                        }}
                        className="rounded-2xl border border-rose-200/15 bg-wine-950/60 p-3"
                      >
                        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-wine-900">
                          <AdminPhotoThumb
                            photoPath={photo.photo_path}
                            alt={photo.caption || memory.title}
                          />
                        </div>

                        <input
                          type="text"
                          value={photo.caption ?? ''}
                          placeholder="Add caption..."
                          onChange={(e) => {
                            const val = e.target.value;
                            setMemories((prev) =>
                              prev.map((m) =>
                                m.id === memory.id
                                  ? {
                                      ...m,
                                      memory_photos: (
                                        m.memory_photos ?? []
                                      ).map((p) =>
                                        p.id === photo.id
                                          ? { ...p, caption: val }
                                          : p
                                      ),
                                    }
                                  : m
                              )
                            );
                          }}
                          className="mt-2.5 min-h-[38px] w-full rounded-lg border border-rose-200/15 bg-wine-900/60 px-2.5 text-xs text-blush-100 placeholder:text-blush-300/35 focus:border-gold-300/50 focus:outline-none"
                        />

                        <div className="mt-2 flex items-center justify-between gap-1">
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => movePhoto(memory.id, pIdx, -1)}
                              disabled={pIdx === 0}
                              aria-label="Move photo left"
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-blush-200 disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                            </button>
                            <button
                              type="button"
                              onClick={() => movePhoto(memory.id, pIdx, 1)}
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
                              onClick={() =>
                                handleUpdateCaption(memory.id, photo)
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 text-[11px] text-emerald-200 hover:bg-emerald-500/30"
                            >
                              <Save className="h-3 w-3" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeletePhoto(memory.id, photo)
                              }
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
          })
        )}
      </div>
    </div>
  );
}
