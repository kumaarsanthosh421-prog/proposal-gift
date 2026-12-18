import { FormEvent, useState } from 'react';
import { Heart, Lock, LogIn } from 'lucide-react';
import { apiLogin, type BackendMode } from '../../lib/backend';
import { supabase } from '../../lib/supabase';

interface AdminLoginProps {
  mode: BackendMode;
  onServerLogin?: (email: string) => void;
}

/**
 * Admin email + password login (supports both Supabase Auth and Self-Hosted Server API).
 */
export function AdminLogin({ mode, onServerLogin }: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (mode === 'server') {
        const res = await apiLogin(email.trim(), password);
        onServerLogin?.(res.user.email);
      } else if (mode === 'supabase' && supabase) {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) setError(authError.message);
      } else {
        setError('No backend auth configured.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="glass-card w-full max-w-md rounded-3xl p-7 sm:p-9">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/20 text-gold-200 ring-1 ring-rose-300/25">
          <Lock className="h-5 w-5" />
        </div>

        <h1 className="text-center font-script text-3xl text-blush-100">
          Proposal Admin
        </h1>
        <p className="mt-1 text-center text-xs text-blush-300/75">
          {mode === 'server'
            ? 'Sign in with your server ADMIN_EMAIL & ADMIN_PASSWORD'
            : 'Sign in with your Supabase admin account'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-blush-200">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 placeholder:text-blush-300/35 focus:border-gold-300/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-blush-200">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[46px] w-full rounded-xl border border-rose-200/20 bg-wine-950/70 px-3.5 text-sm text-blush-100 placeholder:text-blush-300/35 focus:border-gold-300/60 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-950/80 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 font-medium text-white shadow-glow transition hover:brightness-110 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-blush-300/60">
          <Heart className="h-3.5 w-3.5 text-rose-400" />
          <span>Sign-ups are disabled for privacy</span>
        </div>
      </div>
    </div>
  );
}
