import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Play, RefreshCw, Sparkles } from 'lucide-react';
import type {
  ActiveMatchState,
  Choice,
  GlobalStats,
  PlayerSummary,
  PracticeBotStrategy,
} from '../shared/protocol';
import { formatDurationCompact, getOutcomeDescription } from '../game/rules';
import { soundEngine } from '../utils/audio';
import { SearchDoodle, SplitDoodle, StealDoodle, TimeoutDoodle } from './Doodles';

interface GameTableProps {
  player: PlayerSummary | null;
  stats: GlobalStats;
  queued: boolean;
  queueJoinedAt: number | null;
  match: ActiveMatchState | null;
  onJoinQueue: () => void;
  onLeaveQueue: () => void;
  onSubmitMove: (choice: Choice) => void;
  onRequestRematch: () => void;
  onLeaveMatch: () => void;
  onStartPractice: (strategy: PracticeBotStrategy) => void;
}

function TokenBadge({
  variant,
  size = 'lg',
}: {
  variant: 'split' | 'steal' | 'timeout';
  size?: 'md' | 'lg';
}) {
  const cls = size === 'lg' ? 'w-16 h-16 sm:w-24 sm:h-24' : 'w-14 h-14';
  if (variant === 'split') return <SplitDoodle className={cls} />;
  if (variant === 'steal') return <StealDoodle className={cls} />;
  return <TimeoutDoodle className={cls} />;
}

export function GameTable({
  player,
  stats,
  queued,
  queueJoinedAt,
  match,
  onJoinQueue,
  onLeaveQueue,
  onSubmitMove,
  onRequestRematch,
  onLeaveMatch,
  onStartPractice,
}: GameTableProps) {
  const [hoveredChoice, setHoveredChoice] = useState<Choice | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const lastTickSecRef = useRef<number | null>(null);

  useEffect(() => {
    setHoveredChoice(null);
    lastTickSecRef.current = null;
  }, [match?.roomId, match?.roundNumber, match?.phase]);

  useEffect(() => {
    const active = queued || (match && match.phase === 'negotiating');
    if (!active) return;

    const id = setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      if (match && match.phase === 'negotiating' && match.myChoice === null) {
        const remSec = Math.ceil(Math.max(0, match.deadlineAt - current) / 1000);
        if (remSec > 0 && remSec <= 10 && lastTickSecRef.current !== remSec) {
          lastTickSecRef.current = remSec;
          soundEngine.playTick();
        }
      }
    }, 200);
    return () => clearInterval(id);
  }, [queued, match]);

  // 1) Waiting / Queue state
  if (!match) {
    const waitElapsed = queueJoinedAt ? Math.max(0, nowMs - queueJoinedAt) : 0;

    return (
      <section className="flex-1 min-w-0 h-full overflow-y-auto custom-scroll doodle-table flex flex-col justify-between p-5 pb-24 sm:p-10 sm:pb-24 lg:pb-10">
        <div className="flex-1 flex flex-col items-center justify-center max-w-xl mx-auto w-full text-center py-6">
          <div className="relative mb-5 flex items-center justify-center">
            {queued && (
              <span
                aria-hidden="true"
                className="absolute w-24 h-24 rounded-full border-[2.5px] border-dashed border-[#1F1E1B]/40 animate-pulse-ring"
              />
            )}
            <SearchDoodle className={`w-22 h-22 sm:w-24 sm:h-24 ${queued ? 'animate-wiggle' : ''}`} />
          </div>

          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1E1B] tracking-tight">
            {queued ? 'Looking for someone to play…' : 'Ready to play?'}
          </h2>

          <p className="mt-2.5 text-base sm:text-lg text-[#5C5952] max-w-md leading-snug">
            {queued
              ? 'As soon as another stranger hops in, you will jump straight into a private room with chat.'
              : 'Press Play to jump into a random room with someone online right now.'}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-sm text-[#4A4740] font-mono-num">
            {queued && (
              <>
                <span>{formatDurationCompact(waitElapsed)}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{stats.onlineCount} online</span>
            <span aria-hidden="true">·</span>
            <span>{stats.queueCount} waiting</span>
            <span aria-hidden="true">·</span>
            <span>{stats.activeMatchCount} playing</span>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {queued ? (
              <button
                type="button"
                onClick={onLeaveQueue}
                className="sketch-btn bg-white hover:bg-[#FAF0D7] h-11 px-6 text-[#1F1E1B] font-display font-semibold text-base cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={onJoinQueue}
                className="sketch-btn bg-[#FFE066] hover:bg-[#FFD43B] h-12 px-8 text-[#1F1E1B] font-display font-bold text-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-[#1F1E1B]" />
                Play
              </button>
            )}
          </div>

          {/* Unranked Solo Practice option */}
          <div className="mt-9 pt-6 border-t-2 border-dashed border-[#1F1E1B]/20 w-full max-w-md">
            <p className="text-sm text-[#5C5952] mb-3">
              Nobody else here yet? Try a practice bot (does not count toward Global Trust):
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onStartPractice('tit_for_tat')}
                className="sketch-btn-sm bg-[#D8F8EC] hover:bg-[#B2F0DA] h-9 px-3.5 text-sm font-display font-medium text-[#1F1E1B] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Practice Bot
              </button>
              <button
                type="button"
                onClick={() => onStartPractice('random')}
                className="sketch-btn-sm bg-white hover:bg-[#FFE066] h-9 px-3.5 text-sm font-display font-medium text-[#1F1E1B] cursor-pointer whitespace-nowrap"
              >
                Random Bot
              </button>
            </div>
          </div>
        </div>

        {/* Bottom strip: recent global results */}
        <div className="pt-4 border-t-2 border-dashed border-[#1F1E1B]/18 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
          <span className="font-display font-semibold text-[#1F1E1B] shrink-0">Recent Results</span>
          {stats.recentOutcomes.length === 0 ? (
            <span className="text-[#5C5952]">
              No live rounds yet — open a second tab or share the link to play round 1.
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-xs text-[#4A4740]">
              {stats.recentOutcomes.slice(0, 3).map((item) => (
                <span key={item.id} className="whitespace-nowrap">
                  <strong className="text-[#1F1E1B]">{item.playerAHandle}</strong>
                  {' vs '}
                  <strong className="text-[#1F1E1B]">{item.playerBHandle}</strong>
                  {': '}
                  <span
                    className={
                      item.outcome === 'mutual_split'
                        ? 'text-[#107C5B] font-semibold'
                        : item.outcome === 'mutual_steal'
                          ? 'text-[#B92626] font-semibold'
                          : 'text-[#8F6500] font-semibold'
                    }
                  >
                    {getOutcomeDescription(item.outcome)}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  // 2) Active Match: Negotiate OR Reveal
  const remainingMs = Math.max(0, match.deadlineAt - nowMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const timerRatio = Math.max(0, Math.min(1, remainingMs / match.durationMs));
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = ringCircumference * (1 - timerRatio);
  const isUrgent = match.phase === 'negotiating' && remainingSec <= 10;

  const reveal = match.reveal;
  const outcomeTitle =
    reveal?.outcome === 'mutual_split'
      ? 'Both Split!'
      : reveal?.outcome === 'you_stole'
        ? 'You Stole It!'
        : reveal?.outcome === 'you_were_betrayed'
          ? 'They Stole It!'
          : reveal?.outcome === 'mutual_steal'
            ? 'Both Stole — 0 pts'
            : 'Time Ran Out';

  const outcomeSub =
    reveal?.outcome === 'mutual_split'
      ? 'Nice! You both trusted each other and split the pot.'
      : reveal?.outcome === 'you_stole'
        ? 'They went Split while you grabbed all 100 points.'
        : reveal?.outcome === 'you_were_betrayed'
          ? 'You offered Split, and they scooped the whole pot.'
          : reveal?.outcome === 'mutual_steal'
            ? 'Neither blinked, so nobody gets anything.'
            : 'Clock hit zero before both picks were locked.';

  const outcomeHighlight =
    reveal?.outcome === 'mutual_split'
      ? 'highlight-mint'
      : reveal?.outcome === 'you_stole'
        ? 'highlight-yellow'
        : reveal?.outcome === 'you_were_betrayed' || reveal?.outcome === 'mutual_steal'
          ? 'highlight-coral'
          : '';

  return (
    <section
      data-testid="active-game-table"
      className="flex-1 min-w-0 h-full overflow-y-auto custom-scroll doodle-table flex flex-col justify-between p-4 pb-24 sm:p-8 sm:pb-24 lg:pb-8"
    >
      {/* Top Match Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b-2 border-dashed border-[#1F1E1B]/20">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono-num text-[#5C5952]">
            <span>Round {match.roundNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{match.isPractice ? 'Practice (Unranked)' : 'Live Match'}</span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <span className="font-display text-2xl sm:text-3xl font-bold text-[#1F1E1B]">
              {match.opponent.handle}
            </span>
            {match.opponent.trustRate !== null && (
              <span className="font-mono-num text-xs text-[#107C5B] font-semibold">
                {match.opponent.trustRate}% trust
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <div className="text-left sm:text-right">
            <div className="text-xs text-[#5C5952]">Score</div>
            <div className="font-mono-num text-sm font-semibold text-[#1F1E1B]">
              You {match.myPoints} — {match.opponentPoints} Them
            </div>
          </div>

          {match.phase === 'negotiating' && (
            <div
              data-testid="opponent-status"
              className={`inline-flex items-center gap-1.5 text-xs font-display font-semibold px-3 py-1.5 rounded-lg border-2 border-[#1F1E1B] ${
                match.opponent.hasLocked
                  ? 'bg-[#FFE066] text-[#1F1E1B]'
                  : 'bg-white text-[#5C5952]'
              }`}
            >
              {match.opponent.hasLocked ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Locked In!
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  Thinking…
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Center Stage */}
      {match.phase === 'negotiating' ? (
        <div className="flex-1 flex flex-col items-center justify-center py-4 sm:py-6 max-w-2xl mx-auto w-full">
          {/* Timer + Stakes */}
          <div className="flex flex-row items-center gap-5 sm:gap-9 mb-5 sm:mb-7">
            <div className="relative w-18 h-18 sm:w-24 sm:h-24 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 92 92" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="#FFFFFF"
                  stroke="#1F1E1B"
                  strokeWidth="3"
                />
                <circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="none"
                  stroke={isUrgent ? '#FF7676' : '#FFE066'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-200 ease-linear"
                />
                <circle
                  cx="46"
                  cy="46"
                  r={ringRadius - 4}
                  fill="none"
                  stroke="#1F1E1B"
                  strokeWidth="2"
                />
              </svg>
              <span
                className={`absolute font-mono-num text-lg sm:text-2xl font-semibold ${
                  isUrgent ? 'text-[#B92626]' : 'text-[#1F1E1B]'
                }`}
              >
                {remainingSec}s
              </span>
            </div>

            <div className="text-left">
              <div className="text-xs sm:text-sm text-[#5C5952]">Up for grabs</div>
              <div className="font-display text-4xl sm:text-5xl font-bold text-[#1F1E1B] leading-tight">
                <span className="highlight-yellow">{match.pot} pts</span>
              </div>
              <p className="text-sm text-[#4A4740] mt-0.5">
                {match.myChoice
                  ? `You locked ${match.myChoice.toUpperCase()} — waiting on them!`
                  : 'Chat on the side, then pick in secret.'}
              </p>
            </div>
          </div>

          {/* Sketchy 2x2 Payoff Cheat Sheet */}
          <div className="w-full max-w-md mb-5 sm:mb-7 bg-white sketch-box-sm overflow-hidden text-xs sm:text-sm">
            <div className="grid grid-cols-3 border-b-2 border-[#1F1E1B] bg-[#FAF6EC] font-display font-semibold text-[#1F1E1B]">
              <div className="py-1.5 px-3">You Pick</div>
              <div className="py-1.5 px-3 text-center">They Split</div>
              <div className="py-1.5 px-3 text-center">They Steal</div>
            </div>
            <div
              className={`grid grid-cols-3 border-b border-[#1F1E1B]/20 font-mono-num transition-colors ${
                (hoveredChoice ?? match.myChoice) === 'split' ? 'bg-[#D8F8EC]' : ''
              }`}
            >
              <div className="py-2 px-3 font-display font-bold text-[#107C5B]">Split</div>
              <div className="py-2 px-3 text-center text-[#1F1E1B] font-semibold">+50 / +50</div>
              <div className="py-2 px-3 text-center text-[#5C5952]">0 / +100</div>
            </div>
            <div
              className={`grid grid-cols-3 font-mono-num transition-colors ${
                (hoveredChoice ?? match.myChoice) === 'steal' ? 'bg-[#FFE2E2]' : ''
              }`}
            >
              <div className="py-2 px-3 font-display font-bold text-[#B92626]">Steal</div>
              <div className="py-2 px-3 text-center text-[#8F6500] font-semibold">+100 / 0</div>
              <div className="py-2 px-3 text-center text-[#B92626] font-semibold">0 / 0</div>
            </div>
          </div>

          {/* Two Big Hand-Drawn Decision Cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-5 w-full max-w-xl">
            <button
              type="button"
              data-testid="choice-split"
              disabled={match.myChoice !== null}
              onMouseEnter={() => setHoveredChoice('split')}
              onMouseLeave={() => setHoveredChoice(null)}
              onFocus={() => setHoveredChoice('split')}
              onBlur={() => setHoveredChoice(null)}
              onClick={() => onSubmitMove('split')}
              className={`sketch-btn flex flex-col items-center justify-center gap-2 sm:gap-3 px-4 sm:px-6 py-4 sm:py-6 cursor-pointer disabled:cursor-default ${
                match.myChoice === 'split'
                  ? 'bg-[#5CE1B8] -rotate-1'
                  : match.myChoice === 'steal'
                    ? 'bg-[#EAE4D5] opacity-50'
                    : 'bg-white hover:bg-[#D8F8EC]'
              }`}
            >
              <TokenBadge variant="split" />
              <div className="text-center">
                <div className="font-display text-2xl sm:text-3xl font-bold text-[#1F1E1B]">
                  Split
                </div>
                <div className="text-xs sm:text-sm text-[#4A4740]">
                  {match.myChoice === 'split' ? 'Locked!' : 'Share 50 / 50'}
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="choice-steal"
              disabled={match.myChoice !== null}
              onMouseEnter={() => setHoveredChoice('steal')}
              onMouseLeave={() => setHoveredChoice(null)}
              onFocus={() => setHoveredChoice('steal')}
              onBlur={() => setHoveredChoice(null)}
              onClick={() => onSubmitMove('steal')}
              className={`sketch-btn flex flex-col items-center justify-center gap-2 sm:gap-3 px-4 sm:px-6 py-4 sm:py-6 cursor-pointer disabled:cursor-default ${
                match.myChoice === 'steal'
                  ? 'bg-[#FF7676] rotate-1'
                  : match.myChoice === 'split'
                    ? 'bg-[#EAE4D5] opacity-50'
                    : 'bg-white hover:bg-[#FFE2E2]'
              }`}
            >
              <TokenBadge variant="steal" />
              <div className="text-center">
                <div className="font-display text-2xl sm:text-3xl font-bold text-[#1F1E1B]">
                  Steal
                </div>
                <div className="text-xs sm:text-sm text-[#4A4740]">
                  {match.myChoice === 'steal' ? 'Locked!' : 'Grab all 100'}
                </div>
              </div>
            </button>
          </div>
        </div>
      ) : (
        /* Reveal Phase */
        <div
          data-testid="round-reveal"
          className="flex-1 flex flex-col items-center justify-center py-6 max-w-2xl mx-auto w-full text-center"
        >
          <div className="animate-reveal-pop">
            <h2 className="font-display text-4xl sm:text-5xl font-bold text-[#1F1E1B] tracking-tight">
              <span className={outcomeHighlight}>{outcomeTitle}</span>
            </h2>
            <p className="mt-2.5 text-base sm:text-lg text-[#4A4740] max-w-md mx-auto">
              {outcomeSub}
            </p>
          </div>

          <div className="mt-7 flex items-center justify-center gap-5 sm:gap-12 w-full">
            <div className="bg-white sketch-box px-5 py-4 flex flex-col items-center animate-coin-flip -rotate-2">
              <div className="text-xs sm:text-sm text-[#5C5952] mb-2 max-w-[120px] truncate">
                {player?.handle ?? 'You'}
              </div>
              <TokenBadge variant={reveal?.myChoice ?? 'timeout'} />
              <div className="mt-2 font-display text-xl font-bold uppercase text-[#1F1E1B]">
                {reveal?.myChoice ?? '—'}
              </div>
              <div className="font-mono-num text-base font-semibold text-[#107C5B]">
                +{reveal?.myPayoff ?? 0} pts
              </div>
            </div>

            <span className="font-display font-bold text-lg bg-[#FFE066] sketch-box-sm px-2.5 py-1 rotate-3">
              vs
            </span>

            <div
              className="bg-white sketch-box px-5 py-4 flex flex-col items-center animate-coin-flip rotate-2"
              style={{ animationDelay: '130ms' }}
            >
              <div className="text-xs sm:text-sm text-[#5C5952] mb-2 max-w-[120px] truncate">
                {match.opponent.handle}
              </div>
              <TokenBadge variant={reveal?.opponentChoice ?? 'timeout'} />
              <div className="mt-2 font-display text-xl font-bold uppercase text-[#1F1E1B]">
                {reveal?.opponentChoice ?? '—'}
              </div>
              <div className="font-mono-num text-base font-semibold text-[#5C5952]">
                +{reveal?.opponentPayoff ?? 0} pts
              </div>
            </div>
          </div>

          {!match.isPractice && reveal?.globalTrustAfter !== null && reveal?.globalTrustAfter !== undefined && (
            <div className="mt-6 text-sm text-[#4A4740] font-mono-num">
              Global Trust is now <strong className="text-[#1F1E1B]">{reveal.globalTrustAfter}%</strong> across {stats.totalRounds} {stats.totalRounds === 1 ? 'round' : 'rounds'}
            </div>
          )}

          {match.isPractice && (
            <div className="mt-6 text-sm text-[#5C5952]">
              Practice round — Global Trust unchanged.
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRequestRematch}
              disabled={!match.isPractice && match.wantsRematch}
              className="sketch-btn bg-[#FFE066] hover:bg-[#FFD43B] disabled:bg-[#EAE4D5] h-11 px-6 text-[#1F1E1B] font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer disabled:cursor-default whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              {match.isPractice
                ? 'Play Again'
                : match.wantsRematch
                  ? 'Waiting…'
                  : match.opponent.wantsRematch
                    ? 'Accept Rematch'
                    : 'Rematch'}
            </button>

            <button
              type="button"
              onClick={onJoinQueue}
              className="sketch-btn bg-white hover:bg-[#D8F8EC] h-11 px-6 text-[#1F1E1B] font-display font-semibold text-base cursor-pointer whitespace-nowrap"
            >
              Next Stranger
            </button>
          </div>
        </div>
      )}

      {/* Quiet bottom bar */}
      <div className="pt-3 border-t-2 border-dashed border-[#1F1E1B]/18 flex items-center justify-between text-xs sm:text-sm text-[#5C5952]">
        <span>
          {player ? `You are ${player.handle}` : ''}
          {player && player.trustRate !== null ? ` · ${player.trustRate}% trust` : ''}
        </span>
        <button
          type="button"
          onClick={onLeaveMatch}
          className="font-display font-medium text-[#1F1E1B] hover:text-[#B92626] underline decoration-2 underline-offset-2 cursor-pointer"
        >
          Leave
        </button>
      </div>
    </section>
  );
}
