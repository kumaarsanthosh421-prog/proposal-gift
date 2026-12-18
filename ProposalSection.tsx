import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Heart, Sparkles } from 'lucide-react';
import { apiSubmitResponse, resolveBackendMode } from '../lib/backend';
import { addLocalResponse } from '../lib/localPreviewStore';
import { supabase } from '../lib/supabase';

interface ProposalSectionProps {
  herName: string;
  yourName: string;
  question: string | null;
  subtext: string | null;
  yesTitle: string | null;
  yesMessage: string | null;
}

const NO_MESSAGES = [
  'Please yosichu paaru...',
  'Aiyo! Thappaa click pannita pola!',
  'Innoru vaati yosi chellam...',
  'No button-lam inga work aagadhu!',
  'Un manasu enakku theriyum, Yes click pannu!',
  'Enna ipdi panra? Seri, Yes pakkam po!',
];

/**
 * Full-screen proposal finale:
 * - "Yes" button grows every time she tries to tap/hover "No".
 * - "No" button runs away to random coordinates inside the arena, cycles funny Tanglish
 *   messages, shrinks after several attempts, and can never truly be clicked.
 * - On "Yes": heart confetti burst, celebration message, gentle transition to
 *   "Forever starts now" screen, and inserts a row into `proposal_responses`.
 */
export function ProposalSection({
  herName,
  yourName,
  question,
  subtext,
  yesTitle,
  yesMessage,
}: ProposalSectionProps) {
  const prefersReduced = useReducedMotion();
  const arenaRef = useRef<HTMLDivElement | null>(null);

  const [noTries, setNoTries] = useState(0);
  const [noPos, setNoPos] = useState<{ x: number; y: number } | null>(null);
  const [phase, setPhase] = useState<'ask' | 'celebrating' | 'forever'>('ask');
  const [saving, setSaving] = useState(false);

  const dodgeNoButton = () => {
    setNoTries((prev) => prev + 1);

    const arena = arenaRef.current;
    if (!arena) return;

    const rect = arena.getBoundingClientRect();
    const maxOffsetX = Math.max(80, Math.min(180, rect.width / 2 - 70));
    const maxOffsetY = Math.max(60, Math.min(130, rect.height / 2 - 36));

    // Pick a random coordinate away from the center
    const randomX = Math.round((Math.random() * 2 - 1) * maxOffsetX);
    const randomY = Math.round((Math.random() * 2 - 1) * maxOffsetY);
    setNoPos({ x: randomX, y: randomY });
  };

  const fireHeartConfetti = () => {
    if (prefersReduced) return;

    const heartShape = confetti.shapeFromPath({
      path: 'M167 72c19,-38 37,-56 75,-56 42,0 76,33 76,75 0,76 -76,151 -151,227 -76,-76 -151,-151 -151,-227 0,-42 33,-75 75,-75 38,0 57,18 76,56z',
    });

    const colors = ['#fb7185', '#fda4af', '#f5d08a', '#f43f5e', '#ffe4e6'];

    confetti({
      particleCount: 70,
      spread: 90,
      origin: { y: 0.55 },
      shapes: [heartShape, 'circle'],
      colors,
      scalar: 1.4,
    });

    window.setTimeout(() => {
      confetti({
        particleCount: 50,
        angle: 60,
        spread: 65,
        origin: { x: 0.1, y: 0.65 },
        shapes: [heartShape],
        colors,
        scalar: 1.3,
      });
      confetti({
        particleCount: 50,
        angle: 120,
        spread: 65,
        origin: { x: 0.9, y: 0.65 },
        shapes: [heartShape],
        colors,
        scalar: 1.3,
      });
    }, 350);
  };

  const handleYes = async () => {
    if (phase !== 'ask' || saving) return;
    setSaving(true);
    setPhase('celebrating');
    fireHeartConfetti();

    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      try {
        await supabase.from('proposal_responses').insert({
          answer: 'yes',
          no_clicks: noTries,
        });
      } catch {
        // Never block her celebration even if offline briefly
      }
    } else if (mode === 'server') {
      try {
        await apiSubmitResponse(noTries);
      } catch {
        // Never block her celebration even if offline briefly
      }
    } else {
      try {
        await addLocalResponse(noTries);
      } catch {
        // Ignore local preview storage errors
      }
    }

    setSaving(false);
    window.setTimeout(() => {
      setPhase('forever');
    }, 4200);
  };

  // Yes button grows with each No attempt, capped cleanly for mobile
  const yesScale = Math.min(1 + noTries * 0.11, 1.85);
  // No button starts shrinking after 3 tries
  const noScale = noTries >= 3 ? Math.max(0.55, 1 - (noTries - 2) * 0.08) : 1;
  const activeNoMessage =
    noTries > 0 ? NO_MESSAGES[(noTries - 1) % NO_MESSAGES.length] : null;

  return (
    <section
      id="forever"
      className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 py-20 text-center sm:px-6"
    >
      <AnimatePresence mode="wait">
        {phase === 'ask' && (
          <motion.div
            key="ask"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7 }}
            className="glass-card relative w-full max-w-2xl overflow-hidden rounded-[2rem] px-6 py-12 sm:px-12 sm:py-16"
          >
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/20 text-rose-300 ring-1 ring-rose-300/30">
              <Heart className="h-7 w-7 fill-rose-400 text-rose-400" />
            </div>

            <p className="text-xs font-medium uppercase tracking-[0.25em] text-gold-300">
              One Last Question, {herName || 'Chellam'}
            </p>

            <h2 className="mt-4 font-script text-4xl leading-tight text-blush-100 sm:text-6xl">
              {question?.trim() || 'Will you be mine?'}
            </h2>

            {subtext && (
              <p className="mx-auto mt-4 max-w-lg font-serif italic text-base text-blush-200/85 sm:text-lg">
                {subtext}
              </p>
            )}

            {/* Rotating funny Tanglish message when she tries No */}
            <div className="mt-6 min-h-[28px]">
              {activeNoMessage && (
                <motion.p
                  key={noTries}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-sm font-medium text-gold-200"
                >
                  {activeNoMessage}
                </motion.p>
              )}
            </div>

            {/* Interactive button arena */}
            <div
              ref={arenaRef}
              className="relative mt-6 flex min-h-[190px] w-full flex-col items-center justify-center gap-5 sm:min-h-[210px] sm:flex-row"
            >
              <motion.button
                type="button"
                onClick={handleYes}
                animate={{ scale: yesScale }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                whileHover={{ scale: yesScale * 1.03 }}
                whileTap={{ scale: yesScale * 0.96 }}
                className="relative z-20 inline-flex min-h-[54px] min-w-[150px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500/85 px-9 py-3.5 text-lg font-semibold text-white shadow-[0_0_35px_rgba(244,63,94,0.45)] transition hover:brightness-110 focus:outline-none focus:ring-4 focus:ring-rose-300/40"
              >
                <Heart className="h-5 w-5 fill-current" />
                <span>Yes!</span>
              </motion.button>

              <motion.button
                type="button"
                tabIndex={-1}
                aria-label="No (playful runaway button)"
                onMouseEnter={dodgeNoButton}
                onTouchStart={(e) => {
                  e.preventDefault();
                  dodgeNoButton();
                }}
                onClick={(e) => {
                  e.preventDefault();
                  dodgeNoButton();
                }}
                animate={{
                  x: noPos ? noPos.x : 0,
                  y: noPos ? noPos.y : 0,
                  scale: noScale,
                }}
                transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                className="z-10 inline-flex min-h-[46px] min-w-[110px] cursor-not-allowed select-none items-center justify-center rounded-full border border-rose-200/25 bg-white/5 px-6 py-2.5 text-sm font-medium text-blush-200/80 backdrop-blur-sm"
              >
                No
              </motion.button>
            </div>
          </motion.div>
        )}

        {phase === 'celebrating' && (
          <motion.div
            key="celebrating"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.7 }}
            className="glass-card max-w-xl rounded-[2rem] px-8 py-14 shadow-glow"
          >
            <motion.div
              animate={{ scale: [1, 1.18, 1] }}
              transition={{ duration: 1.2, repeat: Infinity }}
              className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-rose-500/25 text-rose-300"
            >
              <Heart className="h-10 w-10 fill-rose-400 text-rose-400" />
            </motion.div>

            <h2 className="font-script text-4xl text-gold-200 sm:text-5xl">
              {yesTitle?.trim() || 'Yaaaay! Nee Yes sonnadhu!'}
            </h2>

            <p className="mt-5 whitespace-pre-line font-serif italic text-lg leading-relaxed text-blush-100/90 sm:text-xl">
              {yesMessage?.trim() ||
                'En vazhkaiyoda azhagaana chapter ippo thaan start aagudhu. I love you forever!'}
            </p>
          </motion.div>
        )}

        {phase === 'forever' && (
          <motion.div
            key="forever"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1 }}
            className="glass-card max-w-xl rounded-[2rem] px-8 py-14"
          >
            <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-gold-300/30 bg-white/5 px-4 py-1.5 text-xs uppercase tracking-[0.25em] text-gold-200">
              <Sparkles className="h-3.5 w-3.5 text-gold-300" />
              <span>Always &amp; Forever</span>
            </div>

            <h2 className="font-script text-5xl text-transparent bg-clip-text bg-gradient-to-r from-blush-100 via-gold-200 to-blush-300 sm:text-6xl">
              Forever starts now
            </h2>

            <p className="mt-4 font-serif italic text-lg text-blush-100/90">
              {yourName || 'Me'} &amp; {herName || 'You'}
            </p>

            {yesMessage && (
              <p className="mt-4 text-sm leading-relaxed text-blush-200/80 sm:text-base">
                {yesMessage}
              </p>
            )}

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="mt-8 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-rose-200/25 bg-white/5 px-6 py-2.5 text-xs font-medium uppercase tracking-widest text-blush-200 transition hover:bg-white/10"
            >
              Revisit our story
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
