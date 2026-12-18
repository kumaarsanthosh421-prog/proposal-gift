import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  apiCreateReason,
  apiDeleteReason,
  apiFetchReasons,
  apiUpdateReason,
  resolveBackendMode,
} from '../../lib/backend';
import { getLocalReasons, saveLocalReasons } from '../../lib/localPreviewStore';
import { supabase } from '../../lib/supabase';
import type { Reason } from '../../types/database';

/**
 * Manage "Reasons I love you" cards: add, edit, delete, and reorder.
 */
export function ReasonsManager() {
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [loading, setLoading] = useState(true);
  const [newText, setNewText] = useState('');
  const [adding, setAdding] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [status, setStatus] = useState('');

  const loadReasons = async () => {
    setLoading(true);
    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { data } = await supabase
        .from('reasons')
        .select('*')
        .order('sort_order', { ascending: true });
      setReasons((data as Reason[] | null) ?? []);
    } else if (mode === 'server') {
      const list = await apiFetchReasons();
      setReasons(list);
    } else {
      const local = await getLocalReasons();
      setReasons(local);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadReasons();
  }, []);

  const flashStatus = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus(''), 2500);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    setAdding(true);

    const nextOrder =
      reasons.length > 0
        ? Math.max(...reasons.map((r) => r.sort_order)) + 1
        : 0;

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('reasons')
        .insert({ text: newText.trim(), sort_order: nextOrder })
        .select()
        .single();

      if (!error && data) {
        setReasons((prev) => [...prev, data as Reason]);
        setNewText('');
        flashStatus('Reason added');
      }
    } else if (mode === 'server') {
      try {
        const created = await apiCreateReason(newText.trim(), nextOrder);
        setReasons((prev) => [...prev, created]);
        setNewText('');
        flashStatus('Reason added to server');
      } catch (err) {
        flashStatus(err instanceof Error ? err.message : 'Add failed');
      }
    } else {
      const row: Reason = {
        id: crypto.randomUUID(),
        text: newText.trim(),
        sort_order: nextOrder,
        created_at: new Date().toISOString(),
      };
      const updated = [...reasons, row];
      await saveLocalReasons(updated);
      setReasons(updated);
      setNewText('');
      flashStatus('Reason added locally');
    }

    setAdding(false);
  };

  const handleUpdateText = async (reason: Reason) => {
    if (!reason.text.trim()) return;
    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('reasons')
        .update({ text: reason.text.trim() })
        .eq('id', reason.id);
      if (!error) flashStatus('Saved');
    } else if (mode === 'server') {
      try {
        await apiUpdateReason(reason.id, { text: reason.text.trim() });
        flashStatus('Saved');
      } catch (err) {
        flashStatus(err instanceof Error ? err.message : 'Save failed');
      }
    } else {
      await saveLocalReasons(reasons);
      flashStatus('Saved');
    }
  };

  const handleDelete = async (id: string) => {
    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('reasons').delete().eq('id', id);
      if (!error) {
        setReasons((prev) => prev.filter((r) => r.id !== id));
        flashStatus('Deleted');
      }
    } else if (mode === 'server') {
      await apiDeleteReason(id);
      setReasons((prev) => prev.filter((r) => r.id !== id));
      flashStatus('Deleted');
    } else {
      const updated = reasons.filter((r) => r.id !== id);
      await saveLocalReasons(updated);
      setReasons(updated);
      flashStatus('Deleted');
    }
  };

  const persistOrder = async (reordered: Reason[]) => {
    const normalized = reordered.map((item, idx) => ({
      ...item,
      sort_order: idx,
    }));
    setReasons(normalized);

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      await Promise.all(
        normalized.map((item, idx) =>
          supabase!
            .from('reasons')
            .update({ sort_order: idx })
            .eq('id', item.id)
        )
      );
    } else if (mode === 'server') {
      await Promise.all(
        normalized.map((item, idx) =>
          apiUpdateReason(item.id, { sort_order: idx })
        )
      );
    } else {
      await saveLocalReasons(normalized);
    }
    flashStatus('Order saved');
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= reasons.length) return;
    const copy = [...reasons];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    persistOrder(copy);
  };

  const handleDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const fromIdx = reasons.findIndex((r) => r.id === draggedId);
    const toIdx = reasons.findIndex((r) => r.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const copy = [...reasons];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setDraggedId(null);
    persistOrder(copy);
  };

  return (
    <div className="glass-card rounded-3xl p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-blush-100">
            Reasons I Love You
          </h2>
          <p className="text-xs text-blush-300/75">
            Drag cards (or use arrows on mobile) to reorder.
          </p>
        </div>
        {status && (
          <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs text-emerald-200">
            {status}
          </span>
        )}
      </div>

      <form onSubmit={handleAdd} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder="e.g., Nee sirikkum podhu en ulagame azhagaagum..."
          className="min-h-[46px] flex-1 rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 placeholder:text-blush-300/35 focus:border-gold-300/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={adding || !newText.trim()}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-medium text-white transition hover:bg-rose-500 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>{adding ? 'Adding...' : 'Add Reason'}</span>
        </button>
      </form>

      <div className="mt-6 space-y-3">
        {loading ? (
          <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
        ) : reasons.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-rose-200/20 p-6 text-center text-sm text-blush-300/70">
            No reasons added yet.
          </p>
        ) : (
          reasons.map((reason, idx) => (
            <div
              key={reason.id}
              draggable
              onDragStart={() => setDraggedId(reason.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(reason.id)}
              className="flex flex-col gap-3 rounded-2xl border border-rose-200/15 bg-wine-950/50 p-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2">
                <GripVertical className="hidden h-4 w-4 shrink-0 cursor-grab text-blush-300/50 sm:block" />
                <span className="w-6 text-xs font-semibold text-gold-300">
                  #{idx + 1}
                </span>
              </div>

              <input
                type="text"
                value={reason.text}
                onChange={(e) => {
                  const val = e.target.value;
                  setReasons((prev) =>
                    prev.map((r) =>
                      r.id === reason.id ? { ...r, text: val } : r
                    )
                  );
                }}
                className="min-h-[42px] flex-1 rounded-xl border border-rose-200/15 bg-wine-900/50 px-3 text-sm text-blush-100 focus:border-gold-300/50 focus:outline-none"
              />

              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => moveItem(idx, -1)}
                  disabled={idx === 0}
                  aria-label="Move up"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-blush-200 hover:bg-white/10 disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(idx, 1)}
                  disabled={idx === reasons.length - 1}
                  aria-label="Move down"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-blush-200 hover:bg-white/10 disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateText(reason)}
                  aria-label="Save reason"
                  className="flex h-9 items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(reason.id)}
                  aria-label="Delete reason"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
