import { motion } from 'framer-motion';
import {
  BookHeart,
  CalendarHeart,
  Camera,
  Heart,
  Home,
  Sparkles,
} from 'lucide-react';
import { CHAPTERS, type ChapterId } from '../lib/routes';

interface ChapterNavProps {
  activeChapter: ChapterId;
  onSelect: (chapterId: ChapterId) => void;
}

const ICONS: Record<ChapterId, typeof Heart> = {
  story: Home,
  memories: CalendarHeart,
  album: Camera,
  reasons: Sparkles,
  letter: BookHeart,
  forever: Heart,
};

/**
 * Floating romantic glass navigation dock for jumping directly to any chapter
 * with unique URL updates and cute transition pop-ups.
 */
export function ChapterNav({ activeChapter, onSelect }: ChapterNavProps) {
  return (
    <nav
      aria-label="Story chapters"
      className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-2 sm:bottom-5"
    >
      <div className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-rose-200/20 bg-wine-950/85 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:gap-1">
        {CHAPTERS.map((chapter) => {
          const Icon = ICONS[chapter.id];
          const active = activeChapter === chapter.id;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => onSelect(chapter.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-medium transition sm:px-3.5 sm:text-xs ${
                active ? 'text-white' : 'text-blush-200/75 hover:text-white'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="activeChapterPill"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-rose-600 to-rose-500 shadow-glow"
                />
              )}
              <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-gold-200' : ''}`} />
              <span className="hidden sm:inline">{chapter.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
