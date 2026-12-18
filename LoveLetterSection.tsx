import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
} from 'framer-motion';
import { ChevronLeft, ChevronRight, Feather, Heart } from 'lucide-react';
import { LETTER_PAGE_COUNT, parseLetterPages } from '../lib/letterPages';

interface LoveLetterSectionProps {
  herName: string;
  yourName: string;
  letter: string | null;
  onPageChange?: (pageNumber: number) => void;
}

/**
 * 6-Page interactive Love Letter book on a parchment card with a typewriter
 * effect triggered when scrolled into view or when turning pages.
 */
export function LoveLetterSection({
  herName,
  yourName,
  letter,
  onPageChange,
}: LoveLetterSectionProps) {
  const pages = useMemo(() => {
    const parsed = parseLetterPages(letter);
    return parsed.map((p, idx) => ({
      title: p.title || `Page ${idx + 1}`,
      body:
        p.body.trim() ||
        (idx === 0
          ? 'Unakku oru 6-page kadidham... Nee en vazhkaiyila vandha naal lerndhu ellame azhaga maariduchu. (Edit all 6 pages in /admin!)'
          : `Page ${idx + 1} waiting for your words... (Edit in /admin)`),
    }));
  }, [letter]);

  const [pageIndex, setPageIndex] = useState(0);
  const currentPage = pages[pageIndex];

  const selectLetterPage = (idx: number) => {
    const clamped = Math.max(0, Math.min(LETTER_PAGE_COUNT - 1, idx));
    setPageIndex(clamped);
    onPageChange?.(clamped + 1);
  };

  const cardRef = useRef<HTMLDivElement | null>(null);
  const inView = useInView(cardRef, { once: true, amount: 0.1 });
  const prefersReduced = useReducedMotion();

  const [displayedCount, setDisplayedCount] = useState(0);
  const [skipAnimation, setSkipAnimation] = useState(false);

  // Reset typewriter when switching pages
  useEffect(() => {
    setDisplayedCount(0);
    setSkipAnimation(false);
  }, [pageIndex, currentPage.body]);

  const isComplete =
    Boolean(prefersReduced) ||
    skipAnimation ||
    displayedCount >= currentPage.body.length;

  useEffect(() => {
    if (!inView || isComplete) return;

    const timer = window.setInterval(() => {
      setDisplayedCount((prev) => {
        const next = prev + 3;
        if (next >= currentPage.body.length) {
          window.clearInterval(timer);
          return currentPage.body.length;
        }
        return next;
      });
    }, 24);

    return () => window.clearInterval(timer);
  }, [inView, isComplete, currentPage.body]);

  const visibleText = isComplete
    ? currentPage.body
    : currentPage.body.slice(0, displayedCount);

  return (
    <section
      id="love-letter"
      className="relative z-10 mx-auto max-w-3xl px-4 py-20 sm:px-6"
    >
      <motion.div
        ref={cardRef}
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.7 }}
        className="letter-paper relative overflow-hidden rounded-3xl p-6 sm:p-11"
      >
        {/* Top bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-rose-900/10 pb-4">
          <div className="flex items-center gap-2 text-rose-800/80">
            <Feather className="h-4 w-4" />
            <span className="text-xs font-medium uppercase tracking-[0.2em]">
              6-Page Love Letter • Page {pageIndex + 1} of {LETTER_PAGE_COUNT}
            </span>
          </div>
          {!isComplete && inView && (
            <button
              type="button"
              onClick={() => setSkipAnimation(true)}
              className="text-xs font-medium text-rose-700 underline underline-offset-4 hover:text-rose-900"
            >
              Read full page
            </button>
          )}
        </div>

        {/* Page number pills (1..6) */}
        <div className="mb-6 flex flex-wrap items-center gap-1.5">
          {pages.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => selectLetterPage(idx)}
              aria-label={`Read ${p.title}`}
              className={`min-h-[34px] min-w-[36px] rounded-full px-3 text-xs font-semibold transition ${
                pageIndex === idx
                  ? 'bg-rose-800 text-gold-200 shadow-sm'
                  : 'bg-rose-900/10 text-rose-900/70 hover:bg-rose-900/20'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>

        {/* Active page content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={pageIndex}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
          >
            {pageIndex === 0 && (
              <p className="font-script text-3xl text-rose-900 sm:text-4xl">
                Dear {herName || 'Chellam'},
              </p>
            )}

            <p className="mt-2 font-serif text-sm font-semibold uppercase tracking-widest text-rose-700/80">
              {currentPage.title}
            </p>

            <div className="mt-4 min-h-[180px] whitespace-pre-line font-serif text-base leading-relaxed text-[#421926] sm:text-lg sm:leading-loose">
              {visibleText}
              {!isComplete && inView && (
                <span className="ml-0.5 inline-block h-5 w-0.5 animate-pulse bg-rose-700 align-middle" />
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Bottom navigation & signature */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-rose-900/10 pt-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => selectLetterPage(pageIndex - 1)}
              disabled={pageIndex === 0}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-rose-900/10 px-3.5 text-xs font-medium text-rose-900 transition hover:bg-rose-900/20 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Prev</span>
            </button>

            <button
              type="button"
              onClick={() => selectLetterPage(pageIndex + 1)}
              disabled={pageIndex === LETTER_PAGE_COUNT - 1}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-rose-800 px-4 text-xs font-medium text-gold-200 transition hover:bg-rose-900 disabled:opacity-35"
            >
              <span>Next Page</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            {pageIndex === LETTER_PAGE_COUNT - 1 && (
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-widest text-rose-900/60">
                  Forever yours,
                </p>
                <p className="font-script text-2xl text-rose-900">
                  {yourName || 'Yours'}
                </p>
              </div>
            )}
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-800 text-gold-200 shadow-md">
              <Heart className="h-4 w-4 fill-current" />
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
