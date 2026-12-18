import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Cake, CalendarHeart, ChevronDown, Heart } from 'lucide-react';

interface HeroSectionProps {
  herName: string;
  yourName: string;
  heroText: string | null;
  startDate: string | null;
  herDob?: string;
  yourDob?: string;
}

interface TimeElapsed {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function formatReadableDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function computeElapsed(startDate: string | null): TimeElapsed | null {
  if (!startDate) return null;
  const start = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return null;

  const diffMs = Math.max(0, Date.now() - start.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds };
}

/**
 * Hero welcome section with both names, her date of birth, the date they met,
 * romantic intro text, and a live ticking togetherness counter.
 */
export function HeroSection({
  herName,
  yourName,
  heroText,
  startDate,
  herDob,
  yourDob,
}: HeroSectionProps) {
  const [elapsed, setElapsed] = useState<TimeElapsed | null>(() =>
    computeElapsed(startDate)
  );

  useEffect(() => {
    setElapsed(computeElapsed(startDate));
    if (!startDate) return;

    const timer = window.setInterval(() => {
      setElapsed(computeElapsed(startDate));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [startDate]);

  const formattedMetDate = formatReadableDate(startDate);
  const formattedHerDob = formatReadableDate(herDob);
  const formattedYourDob = formatReadableDate(yourDob);

  return (
    <section
      id="story"
      className="relative z-10 flex min-h-[92vh] flex-col items-center justify-center px-4 pt-16 pb-12 text-center sm:px-6"
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
        className="mx-auto max-w-2xl"
      >
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-rose-300/20 bg-white/5 px-4 py-1.5 text-xs tracking-widest text-gold-200 uppercase">
          <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
          <span>
            {yourName?.trim()
              ? `${yourName} & ${herName || 'Chellam'}`
              : 'Our Little Universe'}
          </span>
        </div>

        <h1 className="font-script text-5xl leading-tight text-transparent bg-clip-text bg-gradient-to-r from-blush-100 via-gold-200 to-blush-300 sm:text-7xl">
          Hey {herName || 'Chellam'}
        </h1>

        <p className="mx-auto mt-6 max-w-xl font-serif text-lg italic leading-relaxed text-blush-100/90 sm:text-2xl">
          {heroText || 'Naan unkitta oru mukkiyamaana vishayam sollanum...'}
        </p>

        {/* Key personal dates: First Met + Birthday */}
        {(formattedMetDate || formattedHerDob || formattedYourDob) && (
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            {formattedMetDate && (
              <span className="glass-card inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-blush-100">
                <CalendarHeart className="h-4 w-4 text-rose-400" />
                <span>
                  Met on <strong className="text-gold-200">{formattedMetDate}</strong>
                </span>
              </span>
            )}
            {formattedHerDob && (
              <span className="glass-card inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-blush-100">
                <Cake className="h-4 w-4 text-gold-300" />
                <span>
                  {herName || 'Her'}&apos;s Birthday:{' '}
                  <strong className="text-gold-200">{formattedHerDob}</strong>
                </span>
              </span>
            )}
            {formattedYourDob && (
              <span className="glass-card inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-blush-100">
                <Cake className="h-4 w-4 text-blush-300" />
                <span>
                  {yourName || 'My'} Birthday:{' '}
                  <strong className="text-gold-200">{formattedYourDob}</strong>
                </span>
              </span>
            )}
          </div>
        )}

        {/* Live counter since the day we met */}
        <div className="mt-8">
          {elapsed ? (
            <div className="glass-card mx-auto max-w-lg rounded-3xl p-5 sm:p-7">
              <p className="text-xs font-medium uppercase tracking-[0.22em] text-gold-300/90">
                Since We Met • {formattedMetDate}
              </p>

              <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-4">
                {[
                  { label: 'Days', value: elapsed.days },
                  { label: 'Hours', value: elapsed.hours },
                  { label: 'Mins', value: elapsed.minutes },
                  { label: 'Secs', value: elapsed.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-2xl border border-rose-200/10 bg-wine-950/60 px-2 py-3 sm:py-4"
                  >
                    <div className="font-serif text-2xl font-semibold text-gold-200 tabular-nums sm:text-3xl">
                      {String(unit.value).padStart(2, '0')}
                    </div>
                    <div className="mt-1 text-[11px] uppercase tracking-wider text-blush-300/75">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="glass-card mx-auto inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm text-blush-200/80">
              <Heart className="h-4 w-4 text-rose-400" />
              <span>Every moment with you is my favorite memory</span>
            </div>
          )}
        </div>
      </motion.div>

      <a
        href="#memories"
        aria-label="Scroll to memories"
        className="mt-12 inline-flex flex-col items-center gap-1 text-xs uppercase tracking-widest text-blush-300/70 transition hover:text-gold-200"
      >
        <span>Scroll down</span>
        <ChevronDown className="h-5 w-5 animate-bounce" />
      </a>
    </section>
  );
}
