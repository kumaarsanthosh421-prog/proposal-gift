import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';

export interface PopupNotice {
  key: string | number;
  badge: string;
  title: string;
  message: string;
  emoji?: string;
}

interface PagePopupProps {
  notice: PopupNotice | null;
  onDismiss: () => void;
  durationMs?: number;
}

/**
 * Cute, creative animated pop-up card displayed whenever she opens a page,
 * flips the album, turns a love letter page, or enters the Admin Studio.
 */
export function PagePopup({
  notice,
  onDismiss,
  durationMs = 3400,
}: PagePopupProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [notice, durationMs, onDismiss]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4 sm:top-6">
      <AnimatePresence mode="wait">
        {notice && (
          <motion.div
            key={notice.key}
            role="status"
            aria-live="polite"
            initial={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: -28, scale: 0.9 }
            }
            animate={
              prefersReduced
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: -18, scale: 0.94 }
            }
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-3xl border border-gold-300/35 bg-gradient-to-br from-wine-900/95 via-[#350a1b]/95 to-wine-950/95 p-4 text-left shadow-[0_18px_50px_rgba(0,0,0,0.55),0_0_28px_rgba(244,63,94,0.28)] backdrop-blur-xl"
          >
            {/* Subtle sparkle corner */}
            <Sparkles
              aria-hidden="true"
              className="pointer-events-none absolute right-10 top-3 h-3.5 w-3.5 text-gold-300/60"
            />

            <div className="flex items-start gap-3">
              <motion.div
                animate={
                  prefersReduced
                    ? {}
                    : { rotate: [0, -8, 8, -4, 0], scale: [1, 1.12, 1] }
                }
                transition={{ duration: 0.9 }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-rose-200/25 bg-gradient-to-br from-rose-500/30 to-amber-500/20 text-xl shadow-inner"
              >
                <span aria-hidden="true">{notice.emoji || '💖'}</span>
              </motion.div>

              <div className="min-w-0 flex-1 pr-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300/95">
                  {notice.badge}
                </p>
                <p className="mt-0.5 font-script text-2xl leading-tight text-blush-100">
                  {notice.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-blush-200/85">
                  {notice.message}
                </p>
              </div>

              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close pop-up"
                className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full text-blush-300/70 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Smooth auto-dismiss progress bar */}
            {!prefersReduced && (
              <motion.div
                key={`bar-${notice.key}`}
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: durationMs / 1000, ease: 'linear' }}
                style={{ transformOrigin: 'left center' }}
                className="mt-3 h-0.5 w-full rounded-full bg-gradient-to-r from-rose-400 via-gold-300 to-rose-400 opacity-80"
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
