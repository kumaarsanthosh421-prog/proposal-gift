import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Heart, Sparkles } from 'lucide-react';

interface IntroEnvelopeProps {
  herName: string;
  yourName?: string;
  onOpen: () => void;
}

/**
 * Full-screen dark-rose intro with a beating glowing envelope.
 * Tapping "Open pannunga" opens the flap, fires soft confetti, and starts music.
 */
export function IntroEnvelope({
  herName,
  yourName,
  onOpen,
}: IntroEnvelopeProps) {
  const [opening, setOpening] = useState(false);
  const prefersReduced = useReducedMotion();

  const handleOpen = () => {
    if (opening) return;
    setOpening(true);

    if (!prefersReduced) {
      confetti({
        particleCount: 55,
        spread: 70,
        origin: { y: 0.58 },
        colors: ['#fda4af', '#fb7185', '#f5d08a', '#ffe4e6'],
      });
    }

    // Trigger parent callback immediately so audio plays in direct response to user tap
    onOpen();
  };

  return (
    <motion.div
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.7, ease: 'easeInOut' }}
      className="relative z-10 flex min-h-screen flex-col items-center justify-center px-6 py-12 text-center"
    >
      {/* Ambient radial glow behind the envelope */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-72 w-72 rounded-full bg-rose-600/20 blur-3xl sm:h-96 sm:w-96"
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="relative flex flex-col items-center"
      >
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-gold-300/25 bg-white/5 px-3.5 py-1 text-xs uppercase tracking-[0.2em] text-gold-200">
          <Sparkles className="h-3.5 w-3.5 text-gold-300" />
          <span>
            {yourName?.trim()
              ? `${yourName} ❤️ ${herName || 'You'}`
              : `For ${herName || 'You'}`}
          </span>
        </div>

        <h1 className="font-script text-4xl text-blush-100 sm:text-5xl">
          Oru surprise irukku...
        </h1>

        {/* Glowing beating envelope */}
        <motion.button
          type="button"
          onClick={handleOpen}
          aria-label="Open envelope"
          animate={
            opening || prefersReduced
              ? {}
              : { scale: [1, 1.04, 1, 1.03, 1] }
          }
          transition={{
            duration: 2.2,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="group relative mt-10 mb-10 cursor-pointer focus:outline-none"
        >
          <div className="absolute -inset-4 rounded-3xl bg-gradient-to-tr from-rose-500/30 via-pink-400/15 to-gold-300/25 opacity-75 blur-xl transition group-hover:opacity-100" />

          <div className="relative h-44 w-64 overflow-hidden rounded-2xl border border-rose-200/25 bg-gradient-to-b from-[#4f1028] to-[#2c0816] shadow-2xl sm:h-52 sm:w-80">
            {/* Inner letter peeking out */}
            <motion.div
              animate={opening ? { y: -38 } : { y: 8 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="absolute inset-x-4 top-4 bottom-4 rounded-xl bg-[#fff8f0] p-4 shadow-inner"
            >
              <div className="h-1.5 w-14 rounded-full bg-rose-300/60" />
              <div className="mt-2.5 h-1.5 w-24 rounded-full bg-rose-200/70" />
              <div className="mt-2 h-1.5 w-20 rounded-full bg-rose-200/50" />
            </motion.div>

            {/* Bottom triangle pocket */}
            <svg
              viewBox="0 0 320 200"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <polygon
                points="0,200 160,92 320,200"
                fill="#3a0b1d"
                stroke="rgba(253,164,175,0.2)"
                strokeWidth="1"
              />
              <polygon
                points="0,0 160,104 0,200"
                fill="#440d22"
              />
              <polygon
                points="320,0 160,104 320,200"
                fill="#440d22"
              />
            </svg>

            {/* Top flap */}
            <motion.div
              initial={false}
              animate={opening ? { rotateX: 180, opacity: 0.2 } : { rotateX: 0 }}
              transition={{ duration: 0.55 }}
              style={{ transformOrigin: 'top center' }}
              className="pointer-events-none absolute inset-x-0 top-0 h-28 sm:h-32"
            >
              <svg
                viewBox="0 0 320 120"
                preserveAspectRatio="none"
                className="h-full w-full drop-shadow-md"
              >
                <polygon
                  points="0,0 320,0 160,115"
                  fill="#5e1431"
                  stroke="rgba(245,208,138,0.28)"
                  strokeWidth="1.2"
                />
              </svg>
            </motion.div>

            {/* Gold/Rose wax seal */}
            <motion.div
              animate={opening ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-gold-200/50 bg-gradient-to-br from-rose-500 to-rose-800 shadow-lg"
            >
              <Heart className="h-5 w-5 fill-gold-200 text-gold-200" />
            </motion.div>
          </div>
        </motion.button>

        <button
          type="button"
          onClick={handleOpen}
          disabled={opening}
          className="inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-full border border-gold-300/40 bg-gradient-to-r from-rose-600 via-rose-500 to-rose-600 px-8 py-3.5 text-base font-medium text-white shadow-glow transition hover:scale-[1.03] hover:brightness-110 active:scale-[0.98] disabled:opacity-75"
        >
          <Heart className="h-4 w-4 fill-current" />
          <span>Open pannunga</span>
        </button>

        <p className="mt-4 text-xs text-blush-300/60">
          Tap to open your letter
        </p>
      </motion.div>
    </motion.div>
  );
}
