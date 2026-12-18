import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface FloatingHeart {
  id: number;
  left: string;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

/**
 * Renders subtle floating rose hearts in the background and a delicate
 * custom heart cursor on fine-pointer (desktop) devices.
 */
export function AmbientEffects({ showCursor = true }: { showCursor?: boolean }) {
  const prefersReduced = useReducedMotion();
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [isFinePointer, setIsFinePointer] = useState(false);

  const hearts = useMemo<FloatingHeart[]>(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        left: `${((i * 19) % 94) + 3}%`,
        size: 10 + (i % 4) * 5,
        duration: 14 + (i % 5) * 4,
        delay: (i % 7) * 1.6,
        opacity: 0.1 + (i % 3) * 0.06,
      })),
    []
  );

  useEffect(() => {
    if (!showCursor || prefersReduced) return;
    const mq = window.matchMedia('(pointer: fine)');
    setIsFinePointer(mq.matches);

    const onMove = (e: MouseEvent) => {
      setCursorPos({ x: e.clientX, y: e.clientY });
    };
    const onLeave = () => setCursorPos(null);

    if (mq.matches) {
      window.addEventListener('mousemove', onMove, { passive: true });
      document.addEventListener('mouseleave', onLeave);
    }
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [showCursor, prefersReduced]);

  return (
    <>
      {/* Subtle floating hearts layer */}
      {!prefersReduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          {hearts.map((h) => (
            <motion.div
              key={h.id}
              className="absolute -bottom-10 text-blush-300"
              style={{ left: h.left, opacity: h.opacity }}
              animate={{
                y: ['0vh', '-115vh'],
                x: [0, h.id % 2 === 0 ? 18 : -18, 0],
                rotate: [0, h.id % 2 === 0 ? 14 : -14, 0],
              }}
              transition={{
                duration: h.duration,
                delay: h.delay,
                repeat: Infinity,
                ease: 'linear',
              }}
            >
              <svg
                width={h.size}
                height={h.size}
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </motion.div>
          ))}
        </div>
      )}

      {/* Custom desktop heart cursor follower */}
      {showCursor && !prefersReduced && isFinePointer && cursorPos && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 transition-transform duration-75 ease-out"
          style={{ left: cursorPos.x, top: cursorPos.y }}
        >
          <div className="relative flex items-center justify-center">
            <div className="absolute h-8 w-8 rounded-full bg-rose-400/20 blur-md" />
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="#fda4af"
              className="drop-shadow-[0_0_8px_rgba(253,164,175,0.65)]"
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </div>
        </div>
      )}
    </>
  );
}
