import { Volume2, VolumeX } from 'lucide-react';

interface MusicPlayerButtonProps {
  hasMusic: boolean;
  isMuted: boolean;
  onToggle: () => void;
}

/**
 * Persistent floating mute/unmute toggle whenever background music is configured.
 */
export function MusicPlayerButton({
  hasMusic,
  isMuted,
  onToggle,
}: MusicPlayerButtonProps) {
  if (!hasMusic) return null;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isMuted ? 'Unmute background music' : 'Mute background music'}
      title={isMuted ? 'Play music' : 'Mute music'}
      className="glass-card fixed right-4 bottom-4 z-40 flex h-11 w-11 items-center justify-center rounded-full text-gold-200 transition hover:scale-105 hover:border-gold-300/40 active:scale-95 sm:right-6 sm:bottom-6"
    >
      {isMuted ? (
        <VolumeX className="h-5 w-5 text-blush-300/80" />
      ) : (
        <Volume2 className="h-5 w-5 animate-pulse text-gold-300" />
      )}
    </button>
  );
}
