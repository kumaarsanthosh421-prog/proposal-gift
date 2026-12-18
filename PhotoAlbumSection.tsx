import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import type { Memory } from '../types/database';
import {
  LazyMemoryImage,
  LightboxState,
  PhotoLightbox,
} from './MemoriesTimeline';

interface PhotoAlbumSectionProps {
  page1: Memory | null;
  page2: Memory | null;
  loading: boolean;
  onPageChange?: (pageNumber: 1 | 2) => void;
}

/**
 * Dedicated 2-Page Photo Album ("Engaloda Ella Photos") where she can flip
 * between Page 1 and Page 2, view every polaroid photo, and open the lightbox.
 */
export function PhotoAlbumSection({
  page1,
  page2,
  loading,
  onPageChange,
}: PhotoAlbumSectionProps) {
  const [activePage, setActivePage] = useState<0 | 1>(0);
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  const selectAlbumPage = (idx: 0 | 1) => {
    setActivePage(idx);
    onPageChange?.((idx + 1) as 1 | 2);
  };

  const pages = [
    {
      number: 1,
      title: page1?.title?.trim() || 'Photo Page 1 — Namma Azhagaana Moments',
      note:
        page1?.story?.trim() ||
        'Every smile we captured together lives right here.',
      photos: [...(page1?.memory_photos ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
      ),
    },
    {
      number: 2,
      title: page2?.title?.trim() || 'Photo Page 2 — Forever Us',
      note:
        page2?.story?.trim() ||
        'More snapshots of our favorite days together.',
      photos: [...(page2?.memory_photos ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
      ),
    },
  ];

  const current = pages[activePage];

  return (
    <section
      id="photo-album"
      className="relative z-10 mx-auto max-w-5xl px-4 py-20 sm:px-6"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.7 }}
        className="mb-10 text-center"
      >
        <p className="text-xs font-medium uppercase tracking-[0.25em] text-gold-300/90">
          Namma Photo Book
        </p>
        <h2 className="mt-2 font-script text-4xl text-blush-100 sm:text-5xl">
          Our Photo Album
        </h2>
        <div className="mx-auto mt-4 h-px w-24 bg-gradient-to-r from-transparent via-gold-300/60 to-transparent" />

        {/* 2-Page Switcher */}
        <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-rose-200/20 bg-white/5 p-1.5 backdrop-blur-md">
          {pages.map((p, idx) => (
            <button
              key={p.number}
              type="button"
              onClick={() => selectAlbumPage(idx as 0 | 1)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-xs font-medium transition sm:text-sm ${
                activePage === idx
                  ? 'bg-gradient-to-r from-rose-600 to-rose-500 text-white shadow-glow'
                  : 'text-blush-200/80 hover:text-white'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Page {p.number}</span>
              {p.photos.length > 0 && (
                <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px]">
                  {p.photos.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </motion.div>

      <div className="glass-card rounded-[2rem] p-5 sm:p-8">
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="aspect-[4/3] animate-pulse rounded-2xl bg-white/10"
              />
            ))}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={current.number}
              initial={{ opacity: 0, x: activePage === 0 ? -16 : 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: activePage === 0 ? 16 : -16 }}
              transition={{ duration: 0.35 }}
            >
              <div className="mb-6 text-center">
                <p className="text-xs uppercase tracking-[0.2em] text-gold-300/85">
                  Page {current.number} of 2
                </p>
                <h3 className="mt-1 font-serif text-2xl font-semibold text-blush-100 sm:text-3xl">
                  {current.title}
                </h3>
                {current.note && (
                  <p className="mx-auto mt-2 max-w-xl font-serif italic text-sm text-blush-200/80 sm:text-base">
                    {current.note}
                  </p>
                )}
              </div>

              {current.photos.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-rose-200/20 bg-wine-950/40 px-6 py-14 text-center">
                  <Heart className="h-8 w-8 text-rose-400/60" />
                  <p className="mt-3 font-serif italic text-base text-blush-100">
                    Page {current.number} is ready for your photos...
                  </p>
                  <p className="mt-1 text-xs text-blush-300/70">
                    Upload photos to Photo Page {current.number} in /admin.
                  </p>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {current.photos.map((photo, idx) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() =>
                        setLightbox({
                          memoryTitle: current.title,
                          photos: current.photos,
                          index: idx,
                        })
                      }
                      style={{
                        transform: `rotate(${idx % 2 === 0 ? '-0.8deg' : '0.8deg'})`,
                      }}
                      className="group block w-full rounded-2xl bg-[#fff8f1] p-2.5 pb-4 text-left shadow-xl transition hover:rotate-0 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-gold-300/60"
                    >
                      <LazyMemoryImage
                        photoPath={photo.photo_path}
                        alt={photo.caption || `${current.title} ${idx + 1}`}
                        className="aspect-[4/3] w-full rounded-xl"
                      />
                      {photo.caption ? (
                        <p className="mt-2.5 px-1 font-script text-lg text-wine-800">
                          {photo.caption}
                        </p>
                      ) : (
                        <p className="mt-2 px-1 text-[11px] text-wine-700/55">
                          Tap to view
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}

        {/* Bottom page turn controls */}
        <div className="mt-8 flex items-center justify-between border-t border-rose-200/10 pt-5">
          <button
            type="button"
            onClick={() => selectAlbumPage(0)}
            disabled={activePage === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-rose-200/20 bg-white/5 px-4 text-xs font-medium text-blush-100 transition hover:bg-white/10 disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Page 1</span>
          </button>

          <span className="text-xs text-gold-200/80">
            Album Page {activePage + 1} / 2
          </span>

          <button
            type="button"
            onClick={() => selectAlbumPage(1)}
            disabled={activePage === 1}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-rose-200/20 bg-white/5 px-4 text-xs font-medium text-blush-100 transition hover:bg-white/10 disabled:opacity-35"
          >
            <span>Page 2</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <PhotoLightbox
        lightbox={lightbox}
        onClose={() => setLightbox(null)}
        onChangeIndex={(idx) =>
          setLightbox((prev) => (prev ? { ...prev, index: idx } : null))
        }
      />
    </section>
  );
}
