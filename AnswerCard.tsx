import { useEffect, useState } from 'react';
import { Clock, Heart, Laugh, RefreshCw, Sparkles } from 'lucide-react';
import { apiFetchResponses, resolveBackendMode } from '../../lib/backend';
import { getLocalResponses } from '../../lib/localPreviewStore';
import { supabase } from '../../lib/supabase';
import type { ProposalResponse } from '../../types/database';

function getNoClicksQuip(count: number): string {
  if (count === 0) return 'Zero No clicks! Direct-aa Yes sonnanga!';
  if (count <= 2) return 'Konjam tease panni paathanga, apram Yes!';
  if (count <= 6) return 'Haha! No button pinnadiye odi odi tired aayitanga!';
  return 'Semma comedy! Evlo vaati No click panna try pannirukkanga paarunga!';
}

/**
 * Displays her proposal answer status, timestamp, and playful No-click count.
 */
export function AnswerCard() {
  const [responses, setResponses] = useState<ProposalResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchResponses = async () => {
    setLoading(true);
    const mode = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { data } = await supabase
        .from('proposal_responses')
        .select('*')
        .order('created_at', { ascending: false });
      setResponses((data as ProposalResponse[] | null) ?? []);
    } else if (mode === 'server') {
      try {
        const list = await apiFetchResponses();
        setResponses(list);
      } catch {
        setResponses([]);
      }
    } else {
      const local = await getLocalResponses();
      setResponses(local);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchResponses();
  }, []);

  const latest = responses[0] ?? null;

  return (
    <div className="glass-card rounded-3xl p-6 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-gold-300">
            Proposal Status
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-blush-100">
            Her Answer
          </h2>
        </div>

        <button
          type="button"
          onClick={fetchResponses}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200/20 bg-white/5 px-3.5 text-xs font-medium text-blush-100 transition hover:bg-white/10"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <div className="mt-6 h-28 animate-pulse rounded-2xl bg-white/5" />
      ) : !latest ? (
        <div className="mt-6 rounded-2xl border border-dashed border-rose-200/20 bg-wine-950/40 p-6 text-center">
          <Clock className="mx-auto h-7 w-7 text-blush-300/60" />
          <p className="mt-2 font-medium text-blush-100">
            Innum answer varala!
          </p>
          <p className="mt-1 text-xs text-blush-300/70">
            Once she clicks &ldquo;Yes&rdquo; on the proposal page, it will show up right here.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-gold-300/30 bg-gradient-to-br from-rose-500/20 to-amber-500/10 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-lg font-semibold text-gold-200">
                <Heart className="h-5 w-5 fill-rose-400 text-rose-400" />
                <span>She said YES!</span>
                <Sparkles className="h-4 w-4 text-gold-300" />
              </div>

              <span className="text-xs text-blush-200/80">
                {new Date(latest.created_at).toLocaleString()}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-3 rounded-xl bg-wine-950/60 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-gold-300">
                <Laugh className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-blush-100">
                  Tried to click &ldquo;No&rdquo;: {latest.no_clicks}{' '}
                  {latest.no_clicks === 1 ? 'time' : 'times'}
                </p>
                <p className="mt-0.5 text-xs text-gold-200/90">
                  {getNoClicksQuip(latest.no_clicks)}
                </p>
              </div>
            </div>
          </div>

          {responses.length > 1 && (
            <p className="text-xs text-blush-300/70">
              Total recorded celebrations: {responses.length}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
