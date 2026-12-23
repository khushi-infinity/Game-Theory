import { BarChart3, BookOpen, LogOut, Volume2, VolumeX } from 'lucide-react';
import type { GlobalStats, PlayerSummary } from '../shared/protocol';
import type { ConnectionState } from '../hooks/useGameClient';

interface TopBarProps {
  player: PlayerSummary | null;
  stats: GlobalStats;
  connection: ConnectionState;
  muted: boolean;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onOpenStats: () => void;
  onReturnTitle: () => void;
}

export function TopBar({
  player,
  stats,
  connection,
  muted,
  onToggleMute,
  onOpenRules,
  onOpenStats,
  onReturnTitle,
}: TopBarProps) {
  return (
    <header className="h-14 shrink-0 px-4 sm:px-6 border-b-[2.5px] border-[#1F1E1B] bg-[#FFFDF7] flex items-center justify-between gap-4">
      {/* Left: Brand wordmark */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onReturnTitle}
          className="font-display text-xl font-bold tracking-tight text-[#1F1E1B] hover:text-[#107C5B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Split or Steal
        </button>
        {connection !== 'connected' && (
          <span className="text-xs text-[#B92626] whitespace-nowrap hidden sm:inline">
            {connection === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
          </span>
        )}
      </div>

      {/* Center: Live Global Trust readout */}
      <button
        type="button"
        onClick={onOpenStats}
        aria-label="Open Global Trust Ledger"
        className="hidden md:flex items-center gap-2.5 text-sm text-[#4A4740] hover:text-[#1F1E1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer px-2 py-1 rounded-lg hover:bg-[#FFE066]/40"
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full border border-[#1F1E1B] ${connection === 'connected' ? 'bg-[#5CE1B8]' : 'bg-[#FFE066]'}`}
          />
          Global Trust{' '}
          <strong className="font-mono-num text-[#1F1E1B] font-semibold">
            {stats.trustRate !== null ? `${stats.trustRate}%` : '—'}
          </strong>
        </span>
        <span aria-hidden="true" className="text-[#8E8A80]">·</span>
        <span className="font-mono-num">
          {stats.totalRounds.toLocaleString()} {stats.totalRounds === 1 ? 'round' : 'rounds'}
        </span>
        <span aria-hidden="true" className="text-[#8E8A80]">·</span>
        <span className="font-mono-num">
          {stats.onlineCount} online
        </span>
      </button>

      {/* Right: Random handle + sketchy icon buttons */}
      <div className="flex items-center gap-2 shrink-0">
        {player && (
          <div className="hidden lg:flex items-center gap-2 text-sm text-[#4A4740] pr-2.5 mr-0.5 border-r-2 border-[#1F1E1B]/15 whitespace-nowrap">
            <span className="font-display font-medium text-[#1F1E1B] max-w-[140px] truncate">{player.handle}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-xs font-semibold text-[#1F1E1B]">{player.points} pts</span>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenStats}
          aria-label="Global Trust Ledger"
          title="Global Trust Ledger"
          className="md:hidden h-9 w-9 sketch-btn-sm bg-white hover:bg-[#FFE066] inline-flex items-center justify-center text-[#1F1E1B] cursor-pointer"
        >
          <BarChart3 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenRules}
          aria-label="How to Play"
          title="How to Play"
          className="h-9 w-9 sketch-btn-sm bg-white hover:bg-[#FFE066] inline-flex items-center justify-center text-[#1F1E1B] cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          title={muted ? 'Unmute audio [M]' : 'Mute audio [M]'}
          className="h-9 w-9 sketch-btn-sm bg-white hover:bg-[#FFE066] inline-flex items-center justify-center text-[#1F1E1B] cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onReturnTitle}
          aria-label="Exit to Title"
          title="Exit to Title"
          className="h-9 px-3 sketch-btn-sm bg-white hover:bg-[#FFE066] inline-flex items-center gap-1.5 text-xs font-display font-medium text-[#1F1E1B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Home</span>
        </button>
      </div>
    </header>
  );
}
