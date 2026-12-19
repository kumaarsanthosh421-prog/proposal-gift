import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Music,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  createEmptyLetterPages,
  LetterPage,
  parseLetterPayload,
  serializeLetterPayload,
  slugifyRomanticPath,
} from '../../lib/letterPages';
import {
  apiFetchContent,
  apiSaveSettings,
  apiUploadMusic,
  resolveBackendMode,
} from '../../lib/backend';
import {
  deleteLocalBlob,
  getLocalSettings,
  saveLocalBlob,
  saveLocalSettings,
} from '../../lib/localPreviewStore';
import { MEMORIES_BUCKET, supabase } from '../../lib/supabase';
import { useStorageUrl } from '../../lib/useStorageUrl';
import type { SiteSettings } from '../../types/database';

const DEFAULT_FORM = {
  her_name: 'Chellam',
  your_name: '',
  her_dob: '',
  your_dob: '',
  start_date: '',
  romantic_slug: 'for-my-chellam',
  hero_text: 'Naan unkitta oru mukkiyamaana vishayam sollanum...',
  proposal_question: 'Will you be mine?',
  proposal_subtext: '',
  yes_title: 'Yaaaay! Nee Yes sonnadhu!',
  yes_message: '',
  music_path: null as string | null,
  passcode_hint: '',
};

const STARTER_DEFAULTS = {
  hero_text:
    'Un kooda irukkara ovvoru naalum enakku oru azhagaana kanavu maari irukku...',
  proposal_question: 'En kooda eppovume iruppiya? Will you be mine?',
  proposal_subtext:
    'No solla try panna kooda, en manasu unnai vidaadhu!',
  yes_title: 'Yaaaay! Nee Yes sonnadhu!',
  yes_message:
    'Thank you for choosing me, chellam! Namma azhagaana journey ippo thaan aarambikkudhu.',
  passcode_hint: 'Namma special date (DDMM)',
};

/**
 * Admin editor for names, dates (her DOB, your DOB, date we met),
 * impressive custom romantic URL slug, hero text, proposal, celebration, and music.
 */
export function SettingsEditor() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [savedPages, setSavedPages] = useState<LetterPage[]>(
    createEmptyLetterPages
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingMusic, setUploadingMusic] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      let s: SiteSettings | null = null;
      const mode = await resolveBackendMode();
      if (mode === 'supabase' && supabase) {
        const { data } = await supabase
          .from('site_settings')
          .select('*')
          .eq('id', 1)
          .maybeSingle();
        s = (data as SiteSettings | null) ?? null;
      } else if (mode === 'server') {
        const content = await apiFetchContent();
        s = content.settings;
      } else {
        s = await getLocalSettings();
      }

      if (s) {
        const parsed = parseLetterPayload(s.letter);
        setSavedPages(parsed.pages);
        setForm({
          her_name: s.her_name ?? 'Chellam',
          your_name: s.your_name ?? '',
          her_dob: parsed.profile.her_dob ?? '',
          your_dob: parsed.profile.your_dob ?? '',
          start_date: s.start_date ?? '',
          romantic_slug: parsed.profile.romantic_slug || 'for-my-chellam',
          hero_text: s.hero_text ?? '',
          proposal_question: s.proposal_question ?? 'Will you be mine?',
          proposal_subtext: s.proposal_subtext ?? '',
          yes_title: s.yes_title ?? 'Yaaaay! Nee Yes sonnadhu!',
          yes_message: s.yes_message ?? '',
          music_path: s.music_path ?? null,
          passcode_hint: s.passcode_hint ?? '',
        });
      }
      setLoading(false);
    }
    load();
  }, []);

  const flash = (msg: string) => {
    setMessage(msg);
    window.setTimeout(() => setMessage(''), 3000);
  };

  const cleanSlug =
    slugifyRomanticPath(form.romantic_slug) || 'for-my-chellam';
  const basePrefix =
    (import.meta.env.BASE_URL || '/') === '/'
      ? ''
      : (import.meta.env.BASE_URL || '').replace(/\/+$/, '');
  const romanticFullUrl = `${window.location.origin}${basePrefix}/for/${cleanSlug}`;

  const suggestedSlugFromNames = (() => {
    const a = slugifyRomanticPath(form.your_name);
    const b = slugifyRomanticPath(form.her_name);
    if (a && b) return `${a}-loves-${b}`;
    if (b) return `forever-${b}`;
    return 'en-uyire';
  })();

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(romanticFullUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      flash(`Copy URL: ${romanticFullUrl}`);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const serializedLetter = serializeLetterPayload(savedPages, {
      her_dob: form.her_dob,
      your_dob: form.your_dob,
      romantic_slug: cleanSlug,
    });

    const payload = {
      her_name: form.her_name.trim() || 'Chellam',
      your_name: form.your_name.trim(),
      start_date: form.start_date || null,
      hero_text: form.hero_text?.trim() || '',
      letter: serializedLetter,
      proposal_question: form.proposal_question?.trim() || 'Will you be mine?',
      proposal_subtext: form.proposal_subtext?.trim() || '',
      yes_title: form.yes_title?.trim() || 'Yaaaay! Nee Yes sonnadhu!',
      yes_message: form.yes_message?.trim() || '',
      music_path: form.music_path || null,
      passcode_hint: form.passcode_hint?.trim() || null,
    };

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('site_settings')
        .upsert(
          { id: 1, ...payload, updated_at: new Date().toISOString() },
          { onConflict: 'id' }
        );
      flash(error ? `Error: ${error.message}` : 'All details & URL saved!');
    } else if (mode === 'server') {
      try {
        await apiSaveSettings(payload);
        flash('All details & URL saved to server!');
      } catch (err) {
        flash(err instanceof Error ? `Error: ${err.message}` : 'Save failed');
      }
    } else {
      await saveLocalSettings(payload);
      flash('All details & URL saved locally!');
    }

    setSaving(false);
  };

  const handleMusicUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingMusic(true);
    const ext = file.name.split('.').pop() || 'mp3';
    const path = `music/theme-${Date.now()}.${ext}`;

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { error: uploadError } = await supabase.storage
        .from(MEMORIES_BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type });

      if (uploadError) {
        flash(`Music upload failed: ${uploadError.message}`);
        setUploadingMusic(false);
        return;
      }

      if (form.music_path) {
        await supabase.storage.from(MEMORIES_BUCKET).remove([form.music_path]);
      }

      await supabase
        .from('site_settings')
        .upsert({ id: 1, music_path: path, updated_at: new Date().toISOString() });

      setForm((prev) => ({ ...prev, music_path: path }));
      flash('Background music uploaded!');
    } else if (mode === 'server') {
      try {
        const res = await apiUploadMusic(file);
        setForm((prev) => ({ ...prev, music_path: res.music_path }));
        flash('Background music uploaded to server!');
      } catch (err) {
        flash(err instanceof Error ? `Music upload failed: ${err.message}` : 'Music upload failed');
      }
    } else {
      if (form.music_path) {
        await deleteLocalBlob(form.music_path);
      }
      const localPath = await saveLocalBlob(path, file);
      await saveLocalSettings({ music_path: localPath });
      setForm((prev) => ({ ...prev, music_path: localPath }));
      flash('Background music saved locally!');
    }

    setUploadingMusic(false);
  };

  const handleRemoveMusic = async () => {
    if (!form.music_path) return;

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      await supabase.storage.from(MEMORIES_BUCKET).remove([form.music_path]);
      await supabase
        .from('site_settings')
        .upsert({ id: 1, music_path: null, updated_at: new Date().toISOString() });
    } else if (mode === 'server') {
      await apiSaveSettings({ music_path: null });
    } else {
      await deleteLocalBlob(form.music_path);
      await saveLocalSettings({ music_path: null });
    }

    setForm((prev) => ({ ...prev, music_path: null }));
    flash('Music removed');
  };

  const fillStarterDefaults = () => {
    setForm((prev) => ({
      ...prev,
      hero_text: prev.hero_text || STARTER_DEFAULTS.hero_text,
      proposal_question:
        prev.proposal_question || STARTER_DEFAULTS.proposal_question,
      proposal_subtext:
        prev.proposal_subtext || STARTER_DEFAULTS.proposal_subtext,
      yes_title: prev.yes_title || STARTER_DEFAULTS.yes_title,
      yes_message: prev.yes_message || STARTER_DEFAULTS.yes_message,
      passcode_hint: prev.passcode_hint || STARTER_DEFAULTS.passcode_hint,
    }));
    flash('Starter Tanglish defaults filled — click Save!');
  };

  const musicUrl = useStorageUrl(form.music_path);

  if (loading) {
    return (
      <div className="glass-card h-72 animate-pulse rounded-3xl p-6 sm:p-8" />
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="glass-card space-y-6 rounded-3xl p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-blush-100">
            Names, Dates, Romantic URL &amp; Settings
          </h2>
          <p className="text-xs text-blush-300/75">
            Set your name, her name, dates of birth, date you met, and a romantic custom URL for her.
          </p>
        </div>

        <button
          type="button"
          onClick={fillStarterDefaults}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gold-300/30 bg-gold-300/10 px-3.5 text-xs font-medium text-gold-200 transition hover:bg-gold-300/20"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Seed Starter Defaults</span>
        </button>
      </div>

      {/* Names & Key Dates */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Your Name (Ennoda Name)
          </label>
          <input
            type="text"
            value={form.your_name}
            onChange={(e) => setForm({ ...form, your_name: e.target.value })}
            placeholder="Your name"
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Her Name (Avanga Name)
          </label>
          <input
            type="text"
            required
            value={form.her_name}
            onChange={(e) => setForm({ ...form, her_name: e.target.value })}
            placeholder="Chellam"
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Her Date of Birth (Avanga Birthday)
          </label>
          <input
            type="date"
            value={form.her_dob}
            onChange={(e) => setForm({ ...form, her_dob: e.target.value })}
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Your Date of Birth (Optional)
          </label>
          <input
            type="date"
            value={form.your_dob}
            onChange={(e) => setForm({ ...form, your_dob: e.target.value })}
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Date We Met (Naanga Meet Panna Date)
          </label>
          <input
            type="date"
            value={form.start_date}
            onChange={(e) => setForm({ ...form, start_date: e.target.value })}
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Passcode Hint (optional)
          </label>
          <input
            type="text"
            value={form.passcode_hint}
            onChange={(e) =>
              setForm({ ...form, passcode_hint: e.target.value })
            }
            placeholder="e.g., Namma special date (DDMM)"
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Impressive Romantic URL Customizer */}
      <div className="space-y-3 rounded-2xl border border-gold-300/25 bg-gradient-to-br from-rose-950/60 to-wine-950/80 p-4 sm:p-5">
        <div className="flex items-center gap-2 text-gold-200">
          <Link2 className="h-4 w-4" />
          <p className="text-sm font-semibold">
            Impressive Romantic URL for Her
          </p>
        </div>

        <p className="text-xs text-blush-200/80">
          Customize the link path you send her (and when you deploy online on Vercel/Netlify, pick a domain like <code className="font-mono text-gold-200">for-{slugifyRomanticPath(form.her_name) || 'chellam'}.vercel.app</code>).
        </p>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center overflow-hidden rounded-xl border border-rose-200/20 bg-wine-950/80">
            <span className="shrink-0 border-r border-rose-200/15 px-3 text-xs text-blush-300/75">
              /for/
            </span>
            <input
              type="text"
              value={form.romantic_slug}
              onChange={(e) =>
                setForm({ ...form, romantic_slug: e.target.value })
              }
              placeholder="my-forever-chellam"
              className="min-h-[44px] w-full bg-transparent px-3 text-sm text-gold-200 focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gold-300/35 bg-gold-300/15 px-4 text-xs font-medium text-gold-200 transition hover:bg-gold-300/25"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy URL</span>
                </>
              )}
            </button>

            <a
              href={`/for/${cleanSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/10 px-4 text-xs font-medium text-blush-100 transition hover:bg-white/15"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open</span>
            </a>
          </div>
        </div>

        {/* Preset romantic slug chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-blush-300/65">Ideas:</span>
          {[
            suggestedSlugFromNames,
            'unakkaga-mattum',
            'en-uyire',
            'my-forever-love',
            'our-love-story',
          ]
            .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
            .map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setForm({ ...form, romantic_slug: preset })}
                className="rounded-full border border-rose-200/20 bg-white/5 px-2.5 py-1 text-[11px] text-blush-200 hover:border-gold-300/40 hover:text-gold-200"
              >
                /for/{preset}
              </button>
            ))}
        </div>

        <p className="truncate text-[11px] text-gold-300/80">
          Preview Link: <span className="font-mono">{romanticFullUrl}</span>
        </p>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-blush-200">
          Hero Text
        </label>
        <textarea
          rows={2}
          value={form.hero_text}
          onChange={(e) => setForm({ ...form, hero_text: e.target.value })}
          className="w-full rounded-xl border border-rose-200/20 bg-wine-950/70 p-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Proposal Question
          </label>
          <input
            type="text"
            value={form.proposal_question}
            onChange={(e) =>
              setForm({ ...form, proposal_question: e.target.value })
            }
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Proposal Subtext
          </label>
          <input
            type="text"
            value={form.proposal_subtext}
            onChange={(e) =>
              setForm({ ...form, proposal_subtext: e.target.value })
            }
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Yes Celebration Title
          </label>
          <input
            type="text"
            value={form.yes_title}
            onChange={(e) => setForm({ ...form, yes_title: e.target.value })}
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-blush-200">
            Yes Celebration Message
          </label>
          <input
            type="text"
            value={form.yes_message}
            onChange={(e) => setForm({ ...form, yes_message: e.target.value })}
            className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 focus:border-gold-300/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Background Music Upload */}
      <div className="rounded-2xl border border-rose-200/15 bg-wine-950/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Music className="h-5 w-5 text-gold-300" />
            <div>
              <p className="text-sm font-medium text-blush-100">
                Background Music (optional)
              </p>
              <p className="text-xs text-blush-300/70">
                Plays softly after she taps &ldquo;Open pannunga&rdquo;
              </p>
            </div>
          </div>

          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-rose-200/25 bg-white/5 px-4 text-xs font-medium text-blush-100 transition hover:bg-white/10">
            <Upload className="h-4 w-4" />
            <span>{uploadingMusic ? 'Uploading...' : 'Upload Audio'}</span>
            <input
              type="file"
              accept="audio/*"
              disabled={uploadingMusic}
              onChange={handleMusicUpload}
              className="hidden"
            />
          </label>
        </div>

        {musicUrl && (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <audio controls src={musicUrl} className="h-10 flex-1" />
            <button
              type="button"
              onClick={handleRemoveMusic}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-rose-500/15 px-3.5 text-xs text-rose-300 hover:bg-rose-500/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <span className="text-xs text-emerald-300">{message}</span>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 px-6 text-sm font-medium text-white shadow-glow transition hover:brightness-110 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>
    </form>
  );
}
