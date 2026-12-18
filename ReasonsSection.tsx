import { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, Sparkles } from 'lucide-react';
import type { Reason } from '../types/database';

interface ReasonsSectionProps {
  reasons: Reason[];
  loading: boolean;
}

/**
 * Interactive romantic cards showing reasons why he loves her.
 * Cards reveal with staggered fade-in and gently flip/highlight on tap.
 */
function ReasonCard({ reason, index }: { reason: Reason; index: number }) {
  const [flipped, setFlipped] = useState(false);

  return (
    <motion.button
      type="button"
      onClick={() => setFlipped((prev) => !prev)}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.55, delay: Math.min(index * 0.06, 0.35) }}
      whileHover={{ y: -4 }}
      className="glass-card group relative flex min-h-[148px] w-full flex-col justify-between rounded-3xl p-6 text-left transition hover:border-gold-300/35 focus:outline-none focus:ring-2 focus:ring-gold-300/40"
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/20 text-xs font-semibold text-gold-200">
          #{index + 1}
        </span>
        <Heart
          className={`h-4 w-4 transition ${
            flipped
              ? 'scale-125 fill-rose-400 text-rose-400'
              : 'text-rose-300/60 group-hover:text-rose-400'
          }`}
        />
      </div>

      <motion.p
        animate={{ scale: flipped ? 1.02 : 1 }}
        transition={{ duration: 0.25 }}
        className="mt-4 font-serif text-lg italic leading-relaxed text-blush-100"
      >
        “{reason.text}”
      </motion.p>
    </motion.button>
  );
}

export function ReasonsSection({ reasons, loading }: ReasonsSectionProps) {
  return (
    <section id="reasons" className="relative z-10 mx-auto max-w-5xl px-4 py-20 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.7 }}
        className="mb-12 text-center"
      >
        <p className="text-xs font-medium uppercase tracking-[0.25em] text-gold-300/90">
          Enakku Pidicha Kaaranangal
        </p>
        <h2 className="mt-2 font-script text-4xl text-blush-100 sm:text-5xl">
          Reasons I Love You
        </h2>
        <div className="mx-auto mt-4 h-px w-24 bg-gradient-to-r from-transparent via-gold-300/60 to-transparent" />
      </motion.div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="glass-card h-36 animate-pulse rounded-3xl p-6"
            />
          ))}
        </div>
      ) : reasons.length === 0 ? (
        <div className="glass-card mx-auto max-w-lg rounded-3xl p-8 text-center">
          <Sparkles className="mx-auto h-7 w-7 text-gold-300/70" />
          <p className="mt-3 font-serif italic text-lg text-blush-100">
            There are a million reasons...
          </p>
          <p className="mt-1 text-sm text-blush-300/70">
            Add your favorite reasons in the admin dashboard.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reasons.map((reason, idx) => (
            <ReasonCard key={reason.id} reason={reason} index={idx} />
          ))}
        </div>
      )}
    </section>
  );
}
