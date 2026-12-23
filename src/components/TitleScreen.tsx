import { useEffect } from 'react';
import { BarChart3, BookOpen, Play } from 'lucide-react';
import type { GlobalStats } from '../shared/protocol';
import { SquiggleUnderline, TitleMascots } from './Doodles';

interface TitleScreenProps {
  stats: GlobalStats;
  onPlay: () => void;
  onOpenRules: () => void;
  onOpenStats: () => void;
}

export function TitleScreen({
  stats,
  onPlay,
  onOpenRules,
  onOpenStats,
}: TitleScreenProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlay]);

  return (
    <main className="relative min-h-screen w-full overflow-hidden doodle-paper text-[#1F1E1B] flex flex-col">
      {/* Top bar: online count on the left, Global Trust & Rules on the right */}
      <div className="relative z-10 flex items-center justify-between gap-4 px-6 sm:px-10 pt-5">
        <div
          aria-live="polite"
          className="inline-flex items-center gap-2 text-sm sm:text-base font-display font-medium text-[#1F1E1B] whitespace-nowrap"
        >
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full bg-[#5CE1B8] border-2 border-[#1F1E1B] shrink-0"
          />
          <span className="font-mono-num font-semibold">{stats.onlineCount}</span>
          <span className="text-[#4A4740]">online</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenStats}
            className="sketch-btn-sm bg-white hover:bg-[#FFE066] h-9 px-3.5 inline-flex items-center gap-1.5 text-sm font-display font-medium text-[#1F1E1B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4" />
            Global Trust
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="sketch-btn-sm bg-white hover:bg-[#FFE066] h-9 px-3.5 inline-flex items-center gap-1.5 text-sm font-display font-medium text-[#1F1E1B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            Rules
          </button>
        </div>
      </div>

      {/* Main Centered Sketchbook Stage — clean below the Play button */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-10 text-center">
        <div className="max-w-2xl w-full flex flex-col items-center">
          <TitleMascots />

          <h1
            className="mt-7 font-display font-bold text-[#1F1E1B] tracking-tight leading-[1.05]"
            style={{ fontSize: 'clamp(2.85rem, 7vw, 4.75rem)', textWrap: 'balance' }}
          >
            <span className="highlight-mint">Split</span> or{' '}
            <span className="highlight-coral">Steal</span>
          </h1>

          <SquiggleUnderline className="w-56 sm:w-72 h-4 mt-1 opacity-80" />

          <p className="mt-4 text-lg sm:text-xl text-[#4A4740] max-w-md leading-snug">
            Get paired with a random stranger, chat it out, and secretly decide who gets the points.
          </p>

          <button
            type="button"
            data-start="true"
            onClick={onPlay}
            className="mt-8 sketch-btn bg-[#FFE066] hover:bg-[#FFD43B] text-[#1F1E1B] font-display font-bold text-2xl h-16 px-12 inline-flex items-center justify-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1F1E1B]/25"
          >
            <Play className="w-6 h-6 fill-[#1F1E1B]" />
            Play
          </button>
        </div>
      </section>
    </main>
  );
}
