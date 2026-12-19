import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookHeart,
  CalendarHeart,
  Camera,
  ExternalLink,
  Heart,
  LogOut,
  Settings,
  Sparkles,
} from 'lucide-react';
import {
  apiGetSession,
  apiLogout,
  resolveBackendMode,
  type BackendMode,
} from '../../lib/backend';
import { supabase } from '../../lib/supabase';
import { PagePopup, type PopupNotice } from '../PagePopup';
import { AdminLogin } from './AdminLogin';
import { AnswerCard } from './AnswerCard';
import { SettingsEditor } from './SettingsEditor';
import { LoveLetterEditor } from './LoveLetterEditor';
import { PhotoPagesManager } from './PhotoPagesManager';
import { MemoriesManager } from './MemoriesManager';
import { ReasonsManager } from './ReasonsManager';

type AdminTab =
  | 'letter'
  | 'photos'
  | 'settings'
  | 'memories'
  | 'reasons'
  | 'answer';

const TAB_POPUPS: Record<AdminTab, { badge: string; title: string; message: string; emoji: string }> = {
  settings: {
    badge: 'Admin • Site & Hero',
    title: 'Your Love Universe',
    message: 'Names, DOB, met date, romantic URL slug & music edit pannunga!',
    emoji: '⚙️',
  },
  letter: {
    badge: 'Admin • 6-Page Letter',
    title: 'Kadidham Studio',
    message: 'Ovvoru page-layum unga manasula irukkara vaarthaigalai ezhudhunga!',
    emoji: '💌',
  },
  photos: {
    badge: 'Admin • 2 Photo Pages',
    title: 'Photo Book Editor',
    message: 'Page 1 & Page 2-la azhagaana photos upload pannunga!',
    emoji: '📸',
  },
  memories: {
    badge: 'Admin • Timeline',
    title: 'Memories Manager',
    message: 'First meet, favorite dates, special places add & reorder pannunga!',
    emoji: '🕰️',
  },
  reasons: {
    badge: 'Admin • Reasons',
    title: 'Reasons I Love You',
    message: 'Avanga sirikka vechura cute kaaranangalai add pannunga!',
    emoji: '💗',
  },
  answer: {
    badge: 'Admin • Proposal Status',
    title: 'Her Answer',
    message: 'Avanga "Yes!" sonna neram & No button chase count inga theriyum!',
    emoji: '💍',
  },
};

/**
 * Mobile-friendly Admin Dashboard at `/admin`.
 * Supports Supabase, Self-Hosted Node.js Server (`/api/*`), and Local Preview Mode.
 */
export function AdminDashboard() {
  const [backendMode, setBackendMode] = useState<BackendMode>('local');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('settings');
  const [popup, setPopup] = useState<PopupNotice | null>(null);
  const popupCounter = useRef(0);

  const showTabPopup = useCallback((tab: AdminTab) => {
    const info = TAB_POPUPS[tab];
    popupCounter.current += 1;
    setPopup({
      key: popupCounter.current,
      badge: info.badge,
      title: info.title,
      message: info.message,
      emoji: info.emoji,
    });
  }, []);

  useEffect(() => {
    document.title = 'Admin Dashboard — Love Proposal';
    let active = true;
    let unsubscribe: (() => void) | undefined;

    async function init() {
      const mode = await resolveBackendMode();
      if (!active) return;
      setBackendMode(mode);

      if (mode === 'local') {
        setCheckingAuth(false);
        return;
      }

      if (mode === 'server') {
        const user = await apiGetSession();
        if (!active) return;
        setUserEmail(user?.email ?? null);
        setCheckingAuth(false);
        return;
      }

      // Supabase mode
      if (!supabase) {
        setCheckingAuth(false);
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (!active) return;
      setUserEmail(data.session?.user?.email ?? null);
      setCheckingAuth(false);

      const { data: listener } = supabase.auth.onAuthStateChange(
        (_event, nextSession) => {
          setUserEmail(nextSession?.user?.email ?? null);
        }
      );
      unsubscribe = () => listener.subscription.unsubscribe();
    }

    init();
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!checkingAuth && (backendMode === 'local' || userEmail)) {
      popupCounter.current += 1;
      setPopup({
        key: popupCounter.current,
        badge: 'Admin Studio Ready',
        title: 'Welcome Back!',
        message: 'Everything is ready to craft an unforgettable surprise!',
        emoji: '✨',
      });
    }
  }, [checkingAuth, backendMode, userEmail]);

  const handleSelectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    showTabPopup(tab);
  };

  const handleSignOut = () => {
    if (backendMode === 'server') {
      apiLogout();
      setUserEmail(null);
      return;
    }
    supabase?.auth.signOut();
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-blush-200">
        Checking admin session...
      </div>
    );
  }

  if ((backendMode === 'supabase' || backendMode === 'server') && !userEmail) {
    return (
      <AdminLogin
        mode={backendMode}
        onServerLogin={(email) => setUserEmail(email)}
      />
    );
  }

  const tabs: { id: AdminTab; label: string; icon: typeof Heart }[] = [
    { id: 'letter', label: '6-Page Letter', icon: BookHeart },
    { id: 'photos', label: '2 Photo Pages', icon: Camera },
    { id: 'settings', label: 'Site & Hero', icon: Settings },
    { id: 'memories', label: 'Timeline', icon: CalendarHeart },
    { id: 'reasons', label: 'Reasons', icon: Sparkles },
    { id: 'answer', label: 'Her Answer', icon: Heart },
  ];

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-10">
      <PagePopup notice={popup} onDismiss={() => setPopup(null)} />

      <div className="mx-auto max-w-5xl space-y-6">
        {backendMode === 'local' && (
          <div className="rounded-2xl border border-gold-300/30 bg-wine-900/80 px-5 py-3.5 text-xs leading-relaxed text-gold-200">
            <strong>Local Preview Mode:</strong> Changes save inside this browser (IndexedDB). Run <code className="font-mono">npm run server</code> for the self-hosted full-stack backend, or add Supabase keys to <code className="font-mono">.env</code>.
          </div>
        )}

        {backendMode === 'server' && (
          <div className="rounded-2xl border border-emerald-300/25 bg-emerald-950/40 px-5 py-3 text-xs text-emerald-200">
            <strong>Full-Stack Server Connected:</strong> All photos, music, love letter pages &amp; answers are saved persistently on your server (<code className="font-mono">server/data/</code>).
          </div>
        )}

        {/* Top bar */}
        <header className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4 sm:px-7">
          <div>
            <h1 className="font-script text-3xl text-gold-200">
              Love Proposal Editor
            </h1>
            <p className="text-xs text-blush-300/75">
              {userEmail
                ? `Signed in as ${userEmail}`
                : 'Edit every page — Love Letter (6 pages), Photo Album (2 pages), & more'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={import.meta.env.BASE_URL || '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-gold-300/35 bg-gold-300/10 px-4 text-xs font-medium text-gold-200 transition hover:bg-gold-300/20"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Preview</span>
            </a>

            {userEmail && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-200/20 bg-white/5 px-4 text-xs font-medium text-blush-100 transition hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile-friendly 6-tab bar */}
        <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTab(t.id)}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border px-3 text-xs font-medium transition ${
                  active
                    ? 'border-gold-300/45 bg-gradient-to-r from-rose-600/80 to-rose-500/70 text-white shadow-glow'
                    : 'border-rose-200/15 bg-white/5 text-blush-200 hover:bg-white/10'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active panel */}
        {activeTab === 'letter' && <LoveLetterEditor />}
        {activeTab === 'photos' && <PhotoPagesManager />}
        {activeTab === 'settings' && <SettingsEditor />}
        {activeTab === 'memories' && <MemoriesManager />}
        {activeTab === 'reasons' && <ReasonsManager />}
        {activeTab === 'answer' && <AnswerCard />}
      </div>
    </div>
  );
}
