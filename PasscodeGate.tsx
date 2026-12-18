import { FormEvent, useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, Lock } from 'lucide-react';

interface PasscodeGateProps {
  expectedPasscode: string;
  hint: string | null;
  onUnlock: () => void;
}

/**
 * Optional tiny privacy lock before the intro envelope screen.
 * Enabled only when VITE_PASSCODE is configured.
 */
export function PasscodeGate({ expectedPasscode, hint, onUnlock }: PasscodeGateProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (value.trim().toLowerCase() === expectedPasscode.trim().toLowerCase()) {
      setError('');
      onUnlock();
      return;
    }

    setError('Konjam yosi chellam... thappaa irukku!');
    setShake(true);
    setTimeout(() => setShake(false), 450);
  };

  return (
    <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{
          opacity: 1,
          y: 0,
          x: shake ? [-10, 10, -8, 8, 0] : 0,
        }}
        transition={{ duration: 0.45 }}
        className="glass-card w-full max-w-sm rounded-3xl p-7 text-center sm:p-8"
      >
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/20 text-blush-300 ring-1 ring-rose-300/30">
          <Lock className="h-6 w-6" />
        </div>

        <h1 className="font-script text-3xl text-gold-200">
          Unakkaga mattum...
        </h1>
        <p className="mt-2 text-sm text-blush-200/80">
          Secret code pottu ulla vaa
        </p>

        {hint && (
          <p className="mt-3 rounded-xl bg-white/5 px-3 py-2 text-xs text-gold-300/90">
            Hint: {hint}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="password"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError('');
            }}
            placeholder="Passcode enter pannunga..."
            autoComplete="off"
            className="min-h-[48px] w-full rounded-2xl border border-rose-300/25 bg-wine-950/70 px-4 text-center text-base tracking-widest text-blush-100 placeholder:tracking-normal placeholder:text-blush-300/40 focus:border-gold-300/60 focus:outline-none focus:ring-2 focus:ring-gold-300/25"
          />

          {error && (
            <p className="text-xs font-medium text-rose-300">{error}</p>
          )}

          <button
            type="submit"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500/80 px-6 font-medium text-white shadow-glow transition hover:brightness-110 active:scale-[0.98]"
          >
            <Heart className="h-4 w-4 fill-current" />
            <span>Unlock Pannu</span>
          </button>
        </form>
      </motion.div>
    </div>
  );
}
