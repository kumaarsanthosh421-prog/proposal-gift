import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Heart } from 'lucide-react';
import { apiFetchContent, resolveBackendMode, type BackendMode } from '../lib/backend';
import { parseLetterPayload, slugifyRomanticPath } from '../lib/letterPages';
import {
  getLocalMemoriesWithPhotos,
  getLocalReasons,
  getLocalSettings,
  PHOTO_PAGE_1_MARKER,
  PHOTO_PAGE_2_MARKER,
} from '../lib/localPreviewStore';
import {
  ALBUM_PAGE_POPUPS,
  buildChapterPath,
  CHAPTER_MAP,
  CHAPTERS,
  LETTER_PAGE_POPUPS,
  parseChapterFromPathname,
  parseSlugFromPathname,
  type ChapterId,
} from '../lib/routes';
import { supabase } from '../lib/supabase';
import { useStorageUrl } from '../lib/useStorageUrl';
import type { Memory, MemoryPhoto, Reason, SiteSettings } from '../types/database';
import { AmbientEffects } from './AmbientEffects';
import { ChapterNav } from './ChapterNav';
import { PasscodeGate } from './PasscodeGate';
import { IntroEnvelope } from './IntroEnvelope';
import { MusicPlayerButton } from './MusicPlayerButton';
import { PagePopup, type PopupNotice } from './PagePopup';
import { HeroSection } from './HeroSection';
import { MemoriesTimeline } from './MemoriesTimeline';
import { PhotoAlbumSection } from './PhotoAlbumSection';
import { ReasonsSection } from './ReasonsSection';
import { LoveLetterSection } from './LoveLetterSection';
import { ProposalSection } from './ProposalSection';

const CONFIGURED_PASSCODE = import.meta.env.VITE_PASSCODE?.trim() ?? '';

/**
 * Public experience at `/` or `/for/<romantic-slug>` (plus unique chapter URLs
 * `/for/<slug>/memories`, `/album`, `/reasons`, `/letter`, `/forever`).
 * Supports Supabase, Self-Hosted Node.js Server (`/api/*`), and Local Preview Mode.
 */
export function PublicExperience() {
  const [loading, setLoading] = useState(true);
  const [backendMode, setBackendMode] = useState<BackendMode>('local');
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [allMemories, setAllMemories] = useState<Memory[]>([]);
  const [reasons, setReasons] = useState<Reason[]>([]);

  const [unlocked, setUnlocked] = useState(() => !CONFIGURED_PASSCODE);
  const [opened, setOpened] = useState(false);

  const initialChapter = useMemo<ChapterId>(
    () => parseChapterFromPathname(window.location.pathname) ?? 'story',
    []
  );
  const [activeChapter, setActiveChapter] = useState<ChapterId>(initialChapter);
  const [popup, setPopup] = useState<PopupNotice | null>(null);
  const popupCounter = useRef(0);
  const scrolledToInitialDeepLink = useRef(false);
  const manualNavLockUntil = useRef(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const triggerPopup = useCallback(
    (badge: string, title: string, message: string, emoji?: string) => {
      popupCounter.current += 1;
      setPopup({
        key: popupCounter.current,
        badge,
        title,
        message,
        emoji,
      });
    },
    []
  );

  const showChapterPopup = useCallback(
    (chapterId: ChapterId) => {
      const meta = CHAPTER_MAP[chapterId];
      triggerPopup(meta.badge, meta.popupTitle, meta.popupMessage, meta.emoji);
    },
    [triggerPopup]
  );

  useEffect(() => {
    let active = true;

    async function loadContent() {
      const mode = await resolveBackendMode();
      if (!active) return;
      setBackendMode(mode);

      if (mode === 'local') {
        const [localSettings, localMemories, localReasons] = await Promise.all([
          getLocalSettings(),
          getLocalMemoriesWithPhotos(),
          getLocalReasons(),
        ]);
        if (!active) return;
        setSettings(localSettings);
        setAllMemories(localMemories);
        setReasons(localReasons);
        setLoading(false);
        return;
      }

      if (mode === 'server') {
        try {
          const payload = await apiFetchContent();
          if (!active) return;
          setSettings(payload.settings);
          setAllMemories(payload.memories ?? []);
          setReasons(payload.reasons ?? []);
        } catch {
          // Graceful fallback to local defaults if server hiccups
          const [localSettings, localMemories, localReasons] = await Promise.all([
            getLocalSettings(),
            getLocalMemoriesWithPhotos(),
            getLocalReasons(),
          ]);
          if (!active) return;
          setSettings(localSettings);
          setAllMemories(localMemories);
          setReasons(localReasons);
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      // Supabase mode
      if (!supabase) {
        setLoading(false);
        return;
      }

      try {
        const [settingsRes, memoriesRes, photosRes, reasonsRes] =
          await Promise.all([
            supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
            supabase
              .from('memories')
              .select('*')
              .order('sort_order', { ascending: true })
              .order('memory_date', { ascending: true }),
            supabase
              .from('memory_photos')
              .select('*')
              .order('sort_order', { ascending: true }),
            supabase
              .from('reasons')
              .select('*')
              .order('sort_order', { ascending: true }),
          ]);

        if (!active) return;

        if (settingsRes.data) {
          setSettings(settingsRes.data as SiteSettings);
        }

        const photosByMemory = new Map<string, MemoryPhoto[]>();
        for (const p of (photosRes.data as MemoryPhoto[] | null) ?? []) {
          const list = photosByMemory.get(p.memory_id) ?? [];
          list.push(p);
          photosByMemory.set(p.memory_id, list);
        }

        const mergedMemories = ((memoriesRes.data as Memory[] | null) ?? []).map(
          (m) => ({
            ...m,
            memory_photos: photosByMemory.get(m.id) ?? [],
          })
        );
        setAllMemories(mergedMemories);
        setReasons((reasonsRes.data as Reason[] | null) ?? []);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadContent();
    return () => {
      active = false;
    };
  }, []);

  const { profile } = useMemo(
    () => parseLetterPayload(settings?.letter),
    [settings?.letter]
  );

  const activeSlug = useMemo(() => {
    const configured = slugifyRomanticPath(profile.romantic_slug ?? '');
    if (configured) return configured;
    const fromUrl = parseSlugFromPathname(window.location.pathname);
    return fromUrl ? slugifyRomanticPath(fromUrl) || 'for-my-chellam' : 'for-my-chellam';
  }, [profile.romantic_slug]);

  const updateUrlForChapter = useCallback(
    (chapterId: ChapterId) => {
      const nextPath = buildChapterPath(activeSlug, chapterId);
      if (window.location.pathname !== nextPath) {
        window.history.replaceState(null, '', nextPath);
      }
    },
    [activeSlug]
  );

  // Cleanly upgrade `/` (or `/<repo>/`) -> `/for/<romantic-slug>` once slug is loaded
  useEffect(() => {
    const base = import.meta.env.BASE_URL || '/';
    if (window.location.pathname === '/' || window.location.pathname === base) {
      window.history.replaceState(null, '', buildChapterPath(activeSlug, 'story'));
    }
  }, [activeSlug]);

  // Show a cute pop-up on opening the envelope, and jump to deep-linked chapter if any
  useEffect(() => {
    if (!opened) return;

    if (!scrolledToInitialDeepLink.current && initialChapter !== 'story') {
      scrolledToInitialDeepLink.current = true;
      manualNavLockUntil.current = Date.now() + 1400;
      window.setTimeout(() => {
        const el = document.getElementById(CHAPTER_MAP[initialChapter].sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        showChapterPopup(initialChapter);
      }, 280);
      return;
    }

    showChapterPopup('story');
  }, [opened, initialChapter, showChapterPopup]);

  // Scroll-spy for updating active chapter highlight & unique URL smoothly
  useEffect(() => {
    if (!opened) return;

    const elements = CHAPTERS.map((ch) => ({
      id: ch.id,
      el: document.getElementById(ch.sectionId),
    })).filter((entry): entry is { id: ChapterId; el: HTMLElement } => Boolean(entry.el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < manualNavLockUntil.current) return;
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length === 0) return;
        const matched = elements.find((item) => item.el === visible[0].target);
        if (!matched) return;

        setActiveChapter((prev) => {
          if (prev !== matched.id) {
            updateUrlForChapter(matched.id);
          }
          return matched.id;
        });
      },
      {
        rootMargin: '-25% 0px -45% 0px',
        threshold: [0.1, 0.25, 0.5],
      }
    );

    for (const item of elements) {
      observer.observe(item.el);
    }

    return () => observer.disconnect();
  }, [opened, updateUrlForChapter]);

  const handleNavigateChapter = useCallback(
    (chapterId: ChapterId) => {
      setActiveChapter(chapterId);
      manualNavLockUntil.current = Date.now() + 1200;
      updateUrlForChapter(chapterId);
      showChapterPopup(chapterId);

      const target = document.getElementById(CHAPTER_MAP[chapterId].sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [updateUrlForChapter, showChapterPopup]
  );

  const handleAlbumPageChange = useCallback(
    (pageNumber: 1 | 2) => {
      const info = ALBUM_PAGE_POPUPS[pageNumber];
      triggerPopup(info.badge, info.title, info.message, info.emoji);
    },
    [triggerPopup]
  );

  const handleLetterPageChange = useCallback(
    (pageNumber: number) => {
      const info = LETTER_PAGE_POPUPS[pageNumber - 1] ?? LETTER_PAGE_POPUPS[0];
      triggerPopup(info.badge, info.title, info.message, info.emoji);
    },
    [triggerPopup]
  );

  const { photoPage1, photoPage2, timelineMemories } = useMemo(() => {
    let p1: Memory | null = null;
    let p2: Memory | null = null;
    const timeline: Memory[] = [];

    for (const m of allMemories) {
      if (m.place === PHOTO_PAGE_1_MARKER) p1 = m;
      else if (m.place === PHOTO_PAGE_2_MARKER) p2 = m;
      else timeline.push(m);
    }

    return { photoPage1: p1, photoPage2: p2, timelineMemories: timeline };
  }, [allMemories]);

  const musicUrl = useStorageUrl(settings?.music_path);

  useEffect(() => {
    if (!musicUrl) return;
    const audio = new Audio(musicUrl);
    audio.loop = true;
    audio.volume = 0.45;
    audioRef.current = audio;

    return () => {
      audio.pause();
      audioRef.current = null;
    };
  }, [musicUrl]);

  const handleOpenEnvelope = () => {
    setOpened(true);

    if (audioRef.current && !isMuted) {
      audioRef.current.play().catch(() => {
        setIsMuted(true);
      });
    }
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isMuted) {
      audio.muted = false;
      audio.play().catch(() => {});
      setIsMuted(false);
    } else {
      audio.muted = true;
      setIsMuted(true);
    }
  };

  const herName = settings?.her_name || 'Chellam';
  const yourName = settings?.your_name || '';

  useEffect(() => {
    if (opened && settings?.her_name) {
      document.title = yourName
        ? `${yourName} ❤️ ${settings.her_name}`
        : `For ${settings.her_name} ❤️`;
    } else if (settings?.her_name && settings.her_name !== 'Chellam') {
      document.title = `For ${settings.her_name} — Oru Surprise Irukku...`;
    } else {
      document.title = 'Oru Surprise Irukku...';
    }
  }, [opened, settings?.her_name, yourName]);

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <AmbientEffects showCursor />

      <PagePopup notice={popup} onDismiss={() => setPopup(null)} />

      {backendMode === 'local' && (
        <div className="relative z-40 border-b border-gold-300/20 bg-wine-900/90 px-4 py-2 text-center text-xs text-gold-200">
          Local Preview Mode — edit names, DOB, met date, romantic URL, 6-page letter &amp; 2 photo pages at{' '}
          <a href={`${import.meta.env.BASE_URL || '/'}admin`} className="font-semibold underline underline-offset-2">
            /admin
          </a>
        </div>
      )}

      {!unlocked && CONFIGURED_PASSCODE ? (
        <PasscodeGate
          expectedPasscode={CONFIGURED_PASSCODE}
          hint={settings?.passcode_hint ?? null}
          onUnlock={() => {
            setUnlocked(true);
            triggerPopup(
              'Unlocked',
              'Welcome Chellam!',
              'Un secret code correct-ah irukku! Tap envelope to open.',
              '🔓'
            );
          }}
        />
      ) : (
        <AnimatePresence mode="wait">
          {!opened ? (
            <IntroEnvelope
              key="intro"
              herName={herName}
              yourName={yourName}
              onOpen={handleOpenEnvelope}
            />
          ) : (
            <main key="experience" className="relative z-10 pb-24">
              <HeroSection
                herName={herName}
                yourName={yourName}
                heroText={settings?.hero_text ?? null}
                startDate={settings?.start_date ?? null}
                herDob={profile.her_dob}
                yourDob={profile.your_dob}
              />

              <MemoriesTimeline memories={timelineMemories} loading={loading} />

              <PhotoAlbumSection
                page1={photoPage1}
                page2={photoPage2}
                loading={loading}
                onPageChange={handleAlbumPageChange}
              />

              <ReasonsSection reasons={reasons} loading={loading} />

              <LoveLetterSection
                herName={herName}
                yourName={yourName || 'Yours'}
                letter={settings?.letter ?? null}
                onPageChange={handleLetterPageChange}
              />

              <ProposalSection
                herName={herName}
                yourName={yourName || 'Me'}
                question={settings?.proposal_question ?? null}
                subtext={settings?.proposal_subtext ?? null}
                yesTitle={settings?.yes_title ?? null}
                yesMessage={settings?.yes_message ?? null}
              />

              <footer className="relative z-10 border-t border-rose-200/10 px-4 py-8 text-center text-xs text-blush-300/70">
                <p className="inline-flex items-center gap-1.5">
                  <span>Made with</span>
                  <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
                  <span>by {yourName || 'Yours'}</span>
                </p>
              </footer>

              <ChapterNav
                activeChapter={activeChapter}
                onSelect={handleNavigateChapter}
              />
            </main>
          )}
        </AnimatePresence>
      )}

      <MusicPlayerButton
        hasMusic={Boolean(musicUrl)}
        isMuted={isMuted}
        onToggle={toggleMute}
      />
    </div>
  );
}
