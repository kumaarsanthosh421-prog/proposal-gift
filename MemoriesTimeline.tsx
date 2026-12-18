import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Heart,
  Image as ImageIcon,
  Layers,
  MapPin,
  X,
} from 'lucide-react';
import { useStorageUrl } from '../lib/useStorageUrl';
import type { Memory, MemoryPhoto } from '../types/database';

interface MemoriesTimelineProps {
  memories: Memory[];
  loading: boolean;
}

export interface LightboxState {
  memoryTitle: string;
  photos: MemoryPhoto[];
  index: number;
}

/**
 * Lazy-loaded image with skeleton shimmer and graceful fallback if an image fails to load.
 */
export function LazyMemoryImage({
  photoPath,
  alt,
  className = '',
}: {
  photoPath: string;
  alt: string;
  className?: string;
}) {
  const url = useStorageUrl(photoPath);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!url || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-wine-800 to-wine-950 text-blush-300/50 ${className}`}
      >
        <Heart className="h-8 w-8 opacity-50" />
        <span className="mt-2 text-xs">Memory photo</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-wine-950/60 ${className}`}>
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-wine-900 via-wine-800/70 to-wine-900" />
      )}
      <img
        src={url}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover transition duration-500 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}

/**
 * Stacked polaroid-style gallery for memories with one or more photos.
 */
function PolaroidStack({
  memoryTitle,
  photos,
  onOpenLightbox,
}: {
  memoryTitle: string;
  photos: MemoryPhoto[];
  onOpenLightbox: (index: number) => void;
}) {
  if (photos.length === 0) {
    return (
      <div className="flex h-52 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-rose-300/20 bg-wine-950/40 text-center text-blush-300/55">
        <ImageIcon className="h-8 w-8 opacity-60" />
        <p className="mt-2 text-xs">Photos yet to be added</p>
      </div>
    );
  }

  if (photos.length === 1) {
    const photo = photos[0];
    return (
      <button
        type="button"
        onClick={() => onOpenLightbox(0)}
        className="group relative block w-full overflow-hidden rounded-2xl bg-[#fff8f1] p-2.5 pb-4 text-left shadow-xl transition hover:-rotate-1 hover:scale-[1.01] focus:outline-none focus:ring-2 focus:ring-gold-300/60"
      >
        <LazyMemoryImage
          photoPath={photo.photo_path}
          alt={photo.caption || memoryTitle}
          className="aspect-[4/3] w-full rounded-xl"
        />
        {photo.caption && (
          <p className="mt-2.5 px-1 font-script text-lg text-wine-800">
            {photo.caption}
          </p>
        )}
      </button>
    );
  }

  const topPhoto = photos[0];
  const stackCards = photos.slice(1, 3);

  return (
    <div className="space-y-3">
      <div className="relative mx-auto pt-2 pb-1">
        {stackCards.map((card, idx) => (
          <div
            key={card.id}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2 top-2 bottom-1 rounded-2xl bg-[#f7eadf] shadow-lg"
            style={{
              transform:
                idx === 0
                  ? 'rotate(3.5deg) translateX(6px)'
                  : 'rotate(-3deg) translateX(-6px)',
              opacity: idx === 0 ? 0.88 : 0.72,
              zIndex: 2 - idx,
            }}
          />
        ))}

        <button
          type="button"
          onClick={() => onOpenLightbox(0)}
          className="group relative z-10 block w-full rounded-2xl bg-[#fff8f1] p-2.5 pb-4 text-left shadow-2xl transition hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-gold-300/60"
        >
          <div className="relative">
            <LazyMemoryImage
              photoPath={topPhoto.photo_path}
              alt={topPhoto.caption || memoryTitle}
              className="aspect-[4/3] w-full rounded-xl"
            />
            <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-full bg-wine-950/80 px-3 py-1 text-xs font-medium text-gold-200 backdrop-blur-sm">
              <Layers className="h-3.5 w-3.5" />
              <span>{photos.length} photos</span>
            </span>
          </div>

          {topPhoto.caption && (
            <p className="mt-2.5 px-1 font-script text-lg text-wine-800">
              {topPhoto.caption}
            </p>
          )}
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {photos.map((photo, idx) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => onOpenLightbox(idx)}
            aria-label={`View photo ${idx + 1} of ${memoryTitle}`}
            className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-rose-200/25 transition hover:scale-105 hover:border-gold-300"
          >
            <LazyMemoryImage
              photoPath={photo.photo_path}
              alt={photo.caption || `${memoryTitle} ${idx + 1}`}
              className="h-full w-full"
            />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Full-screen swipeable lightbox for viewing photos.
 */
export function PhotoLightbox({
  lightbox,
  onClose,
  onChangeIndex,
}: {
  lightbox: LightboxState | null;
  onClose: () => void;
  onChangeIndex: (newIndex: number) => void;
}) {
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const current = lightbox ? lightbox.photos[lightbox.index] : null;
  const url = useStorageUrl(current?.photo_path);

  useEffect(() => {
    if (!lightbox) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        onChangeIndex((lightbox.index + 1) % lightbox.photos.length);
      }
      if (e.key === 'ArrowLeft') {
        onChangeIndex(
          (lightbox.index - 1 + lightbox.photos.length) % lightbox.photos.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightbox, onClose, onChangeIndex]);

  if (!lightbox || !current) return null;

  const total = lightbox.photos.length;
  const goPrev = () => onChangeIndex((lightbox.index - 1 + total) % total);
  const goNext = () => onChangeIndex((lightbox.index + 1) % total);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        role="dialog"
        aria-modal="true"
        aria-label={lightbox.memoryTitle}
        className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black/92 p-4 backdrop-blur-md"
        onClick={onClose}
        onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchStartX === null) return;
          const diff = e.changedTouches[0].clientX - touchStartX;
          if (diff > 45) goPrev();
          else if (diff < -45) goNext();
          setTouchStartX(null);
        }}
      >
        <div
          className="flex w-full max-w-4xl items-center justify-between text-blush-100"
          onClick={(e) => e.stopPropagation()}
        >
          <div>
            <p className="font-script text-2xl text-gold-200">
              {lightbox.memoryTitle}
            </p>
            <p className="text-xs text-blush-300/75">
              {lightbox.index + 1} / {total}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lightbox"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className="relative flex max-h-[74vh] w-full max-w-4xl flex-1 items-center justify-center py-4"
          onClick={(e) => e.stopPropagation()}
        >
          {total > 1 && (
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous photo"
              className="absolute left-1 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/80 sm:left-3"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          {url ? (
            <img
              src={url}
              alt={current.caption || lightbox.memoryTitle}
              className="max-h-[70vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
          ) : (
            <div className="flex h-64 w-64 items-center justify-center rounded-2xl bg-wine-900 text-blush-300">
              Loading image...
            </div>
          )}

          {total > 1 && (
            <button
              type="button"
              onClick={goNext}
              aria-label="Next photo"
              className="absolute right-1 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/80 sm:right-3"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>

        <div
          className="min-h-[36px] max-w-2xl text-center"
          onClick={(e) => e.stopPropagation()}
        >
          {current.caption && (
            <p className="font-serif italic text-base text-blush-100 sm:text-lg">
              {current.caption}
            </p>
          )}
          {total > 1 && (
            <p className="mt-1 text-[11px] text-blush-300/60">
              Swipe left or right to browse
            </p>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Alternating desktop timeline / single-column mobile timeline for memories.
 */
export function MemoriesTimeline({ memories, loading }: MemoriesTimelineProps) {
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  return (
    <section id="memories" className="relative z-10 mx-auto max-w-5xl px-4 py-20 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.7 }}
        className="mb-14 text-center"
      >
        <p className="text-xs font-medium uppercase tracking-[0.25em] text-gold-300/90">
          Namma Kadhai
        </p>
        <h2 className="mt-2 font-script text-4xl text-blush-100 sm:text-5xl">
          Our Favorite Memories
        </h2>
        <div className="mx-auto mt-4 h-px w-24 bg-gradient-to-r from-transparent via-gold-300/60 to-transparent" />
      </motion.div>

      {loading ? (
        <div className="space-y-8">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="glass-card animate-pulse rounded-3xl p-6 sm:p-8"
            >
              <div className="h-6 w-48 rounded-lg bg-white/10" />
              <div className="mt-3 h-4 w-32 rounded-lg bg-white/10" />
              <div className="mt-5 h-52 w-full rounded-2xl bg-white/10" />
              <div className="mt-4 h-4 w-full rounded-lg bg-white/10" />
            </div>
          ))}
        </div>
      ) : memories.length === 0 ? (
        <div className="glass-card mx-auto max-w-lg rounded-3xl p-8 text-center">
          <Heart className="mx-auto h-8 w-8 text-rose-400/70" />
          <p className="mt-3 font-serif italic text-lg text-blush-100">
            Our timeline is waiting for its first chapter...
          </p>
          <p className="mt-1 text-sm text-blush-300/70">
            Memories added from the admin dashboard will appear here.
          </p>
        </div>
      ) : (
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute top-0 bottom-0 left-4 w-px bg-gradient-to-b from-transparent via-rose-300/35 to-transparent md:left-1/2 md:-translate-x-1/2"
          />

          <div className="space-y-12 md:space-y-16">
            {memories.map((memory, index) => {
              const isLeft = index % 2 === 0;
              const photos = [...(memory.memory_photos || [])].sort(
                (a, b) => a.sort_order - b.sort_order
              );

              const formattedDate = memory.memory_date
                ? new Date(`${memory.memory_date}T00:00:00`).toLocaleDateString(
                    'en-US',
                    { year: 'numeric', month: 'short', day: 'numeric' }
                  )
                : null;

              return (
                <motion.article
                  key={memory.id}
                  initial={{ opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  className="relative pl-12 md:grid md:grid-cols-2 md:gap-12 md:pl-0"
                >
                  <div
                    aria-hidden="true"
                    className="absolute left-4 top-6 z-10 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border border-gold-300/40 bg-wine-900 text-rose-400 shadow-glow md:left-1/2"
                  >
                    <Heart className="h-3.5 w-3.5 fill-current" />
                  </div>

                  <div
                    className={`${
                      isLeft
                        ? 'md:col-start-1 md:pr-4'
                        : 'md:col-start-2 md:pl-4'
                    }`}
                  >
                    <div className="glass-card rounded-3xl p-5 sm:p-6">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-gold-200/90">
                        {formattedDate && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1">
                            <Calendar className="h-3.5 w-3.5 text-gold-300" />
                            {formattedDate}
                          </span>
                        )}
                        {memory.place && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1">
                            <MapPin className="h-3.5 w-3.5 text-rose-300" />
                            {memory.place}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 font-serif text-2xl font-semibold text-blush-100">
                        {memory.title}
                      </h3>

                      <div className="mt-4">
                        <PolaroidStack
                          memoryTitle={memory.title}
                          photos={photos}
                          onOpenLightbox={(photoIdx) =>
                            setLightbox({
                              memoryTitle: memory.title,
                              photos,
                              index: photoIdx,
                            })
                          }
                        />
                      </div>

                      {memory.story && (
                        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-blush-100/85 sm:text-base">
                          {memory.story}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      )}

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
