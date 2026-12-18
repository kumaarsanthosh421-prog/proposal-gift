import { FormEvent, useEffect, useState } from 'react';
import { BookHeart, Save, Sparkles } from 'lucide-react';
import {
  createEmptyLetterPages,
  LETTER_PAGE_COUNT,
  LetterPage,
  LetterProfileMeta,
  parseLetterPayload,
  serializeLetterPayload,
} from '../../lib/letterPages';
import { apiFetchContent, apiSaveSettings, resolveBackendMode } from '../../lib/backend';
import { getLocalSettings, saveLocalSettings } from '../../lib/localPreviewStore';
import { supabase } from '../../lib/supabase';

const STARTER_SIX_PAGES: LetterPage[] = [
  {
    title: 'Page 1 — Mudhal Paarvai',
    body: 'Unnai mudhal vaati paatha andha nimisham innum en kannu munnadiye irukku. Appo enakku theriyadhu, nee thaan en ulagame aaga pora nu...',
  },
  {
    title: 'Page 2 — Namma Sirippu',
    body: 'Un kooda pesura ovvoru second-um, namma chinna chinna jokes-um, nee kovama sirikkura azhagum en manasa full-aa nirappudhu.',
  },
  {
    title: 'Page 3 — Enakkana Strength',
    body: 'Naan sogama irundha podhellam nee pakkathula ninnu dhairiyam sonna. Nee irundhaale podhum, edhuvum perusa theriyadhu.',
  },
  {
    title: 'Page 4 — Unnai Enakku Romba Pidikkum',
    body: 'Un kannula irukkara anbu, un care, nee enna paathukkara vidham — idhellam vida vera enna venum vazhkaiyila?',
  },
  {
    title: 'Page 5 — Namma Kanavugal',
    body: 'Innum neraiya trips, late-night talks, rain walks, coffee dates ellame un kooda serndhu vaazhanum nu aasai paduren.',
  },
  {
    title: 'Page 6 — En Vaakkurudhi',
    body: 'Endha situation vandhaalum un kaiya vida maatten. Innaikkum, eppovume, un kooda mattum thaan. I love you so much!',
  },
];

/**
 * Dedicated editor for all 6 pages of the Love Letter.
 */
export function LoveLetterEditor() {
  const [pages, setPages] = useState<LetterPage[]>(createEmptyLetterPages);
  const [profileMeta, setProfileMeta] = useState<LetterProfileMeta>({});
  const [activeIdx, setActiveIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      const mode = await resolveBackendMode();
      if (mode === 'supabase' && supabase) {
        const { data } = await supabase
          .from('site_settings')
          .select('letter')
          .eq('id', 1)
          .maybeSingle();
        const parsed = parseLetterPayload(data?.letter);
        setPages(parsed.pages);
        setProfileMeta(parsed.profile);
      } else if (mode === 'server') {
        const content = await apiFetchContent();
        const parsed = parseLetterPayload(content.settings?.letter);
        setPages(parsed.pages);
        setProfileMeta(parsed.profile);
      } else {
        const local = await getLocalSettings();
        const parsed = parseLetterPayload(local.letter);
        setPages(parsed.pages);
        setProfileMeta(parsed.profile);
      }
      setLoading(false);
    }
    load();
  }, []);

  const flash = (msg: string) => {
    setMessage(msg);
    window.setTimeout(() => setMessage(''), 3000);
  };

  const updatePage = (idx: number, patch: Partial<LetterPage>) => {
    setPages((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const serialized = serializeLetterPayload(pages, profileMeta);
    const mode = await resolveBackendMode();

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('site_settings')
        .upsert(
          {
            id: 1,
            letter: serialized,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      flash(error ? `Error: ${error.message}` : 'All 6 letter pages saved!');
    } else if (mode === 'server') {
      try {
        await apiSaveSettings({ letter: serialized });
        flash('All 6 letter pages saved to server!');
      } catch (err) {
        flash(err instanceof Error ? `Error: ${err.message}` : 'Save failed');
      }
    } else {
      await saveLocalSettings({ letter: serialized });
      flash('All 6 letter pages saved locally!');
    }
    setSaving(false);
  };

  const seedEmptyPages = () => {
    setPages((prev) =>
      prev.map((p, idx) =>
        p.body.trim()
          ? p
          : {
              title: STARTER_SIX_PAGES[idx].title,
              body: STARTER_SIX_PAGES[idx].body,
            }
      )
    );
    flash('Starter Tanglish text filled into empty pages — click Save!');
  };

  if (loading) {
    return (
      <div className="glass-card h-72 animate-pulse rounded-3xl p-6 sm:p-8" />
    );
  }

  const current = pages[activeIdx];

  return (
    <form
      onSubmit={handleSave}
      className="glass-card space-y-6 rounded-3xl p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-blush-100">
            Love Letter (6 Pages)
          </h2>
          <p className="text-xs text-blush-300/75">
            Write and customize each of the 6 pages in your own words.
          </p>
        </div>

        <button
          type="button"
          onClick={seedEmptyPages}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gold-300/30 bg-gold-300/10 px-3.5 text-xs font-medium text-gold-200 transition hover:bg-gold-300/20"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Fill Empty Pages</span>
        </button>
      </div>

      {/* 6 page selector tabs */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {Array.from({ length: LETTER_PAGE_COUNT }, (_, idx) => {
          const hasText = Boolean(pages[idx].body.trim());
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-xs font-medium transition ${
                activeIdx === idx
                  ? 'border-gold-300/50 bg-rose-600/80 text-white shadow-glow'
                  : 'border-rose-200/15 bg-wine-950/60 text-blush-200 hover:bg-white/10'
              }`}
            >
              <span>Page {idx + 1}</span>
              <span className="text-[10px] opacity-75">
                {hasText ? 'Written' : 'Empty'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active page editor */}
      <div className="space-y-4 rounded-2xl border border-rose-200/15 bg-wine-950/50 p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-gold-200">
            <BookHeart className="h-4 w-4" />
            <span className="text-sm font-medium">
              Editing Page {activeIdx + 1} of {LETTER_PAGE_COUNT}
            </span>
          </div>
          <span className="text-xs text-blush-300/70">
            {current.body.length} chars
          </span>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Page {activeIdx + 1} Heading
          </label>
          <input
            type="text"
            value={current.title}
            onChange={(e) => updatePage(activeIdx, { title: e.target.value })}
            placeholder={`Page ${activeIdx + 1}`}
            className="min-h-[44px] w-full rounded-xl border border-rose-200/20 bg-wine-900/60 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Page {activeIdx + 1} Letter Text
          </label>
          <textarea
            rows={8}
            value={current.body}
            onChange={(e) => updatePage(activeIdx, { body: e.target.value })}
            placeholder={`Write page ${activeIdx + 1} of your love letter here...`}
            className="w-full rounded-xl border border-rose-200/20 bg-wine-900/60 p-3.5 text-sm leading-relaxed text-blush-100 placeholder:text-blush-300/35 focus:border-gold-300/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-emerald-300">{message}</span>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 px-6 text-sm font-medium text-white shadow-glow transition hover:brightness-110 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Saving...' : 'Save All 6 Pages'}</span>
        </button>
      </div>
    </form>
  );
}
