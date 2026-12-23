import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { GlobalStats } from '../shared/protocol';

interface GlobalStatsModalProps {
  open: boolean;
  stats: GlobalStats;
  onClose: () => void;
}

function buildSparklinePath(values: number[], width: number, height: number): string {
  if (values.length === 0) return '';
  if (values.length === 1) {
    const y = height - (values[0] / 100) * (height - 8) - 4;
    return `M 0 ${y.toFixed(1)} L ${width} ${y.toFixed(1)}`;
  }
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - (Math.max(0, Math.min(100, v)) / 100) * (height - 8) - 4;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export function GlobalStatsModal({ open, stats, onClose }: GlobalStatsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const decidedRounds = stats.mutualSplits + stats.oneStole + stats.mutualSteals;
  const pct = (count: number) => (decidedRounds > 0 ? Math.round((count / decidedRounds) * 100) : 0);
  const sparkPath = buildSparklinePath(stats.trustTrend, 420, 68);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1E1B]/45 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-modal-title"
        className="w-full max-w-2xl max-h-[88vh] flex flex-col sketch-box bg-[#FFFDF7] text-[#1F1E1B]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b-2 border-dashed border-[#1F1E1B]/20 shrink-0">
          <div>
            <h2 id="stats-modal-title" className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              <span className="highlight-mint">Global Trust</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#5C5952] mt-1 font-mono-num">
              {stats.onlineCount} online · {stats.activeMatchCount} playing · {stats.queueCount} waiting
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close global trust ledger"
            className="h-9 w-9 shrink-0 sketch-btn-sm bg-white hover:bg-[#FFE066] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scroll space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white sketch-box-sm p-3 text-center">
              <div className="font-mono-num text-3xl font-semibold text-[#1F1E1B]">
                {stats.trustRate !== null ? `${stats.trustRate}%` : '—'}
              </div>
              <div className="text-xs text-[#5C5952] mt-0.5">Split Rate</div>
            </div>
            <div className="bg-white sketch-box-sm p-3 text-center">
              <div className="font-mono-num text-3xl font-semibold text-[#1F1E1B]">
                {stats.totalRounds.toLocaleString()}
              </div>
              <div className="text-xs text-[#5C5952] mt-0.5">Rounds</div>
            </div>
            <div className="bg-[#D8F8EC] sketch-box-sm p-3 text-center">
              <div className="font-mono-num text-3xl font-semibold text-[#107C5B]">
                {stats.totalSplits.toLocaleString()}
              </div>
              <div className="text-xs text-[#1F1E1B] mt-0.5">Splits</div>
            </div>
            <div className="bg-[#FFE2E2] sketch-box-sm p-3 text-center">
              <div className="font-mono-num text-3xl font-semibold text-[#B92626]">
                {stats.totalSteals.toLocaleString()}
              </div>
              <div className="text-xs text-[#1F1E1B] mt-0.5">Steals</div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t-2 border-dashed border-[#1F1E1B]/20">
            <h3 className="font-display text-base font-bold">Outcome Breakdown</h3>
            <div className="space-y-2.5 text-sm">
              <div>
                <div className="flex justify-between mb-1">
                  <span>Mutual Split (+50 / +50)</span>
                  <span className="font-mono-num text-[#107C5B] font-semibold">
                    {stats.mutualSplits} ({pct(stats.mutualSplits)}%)
                  </span>
                </div>
                <div className="h-3 rounded-full bg-white border-2 border-[#1F1E1B] overflow-hidden">
                  <div
                    className="h-full bg-[#5CE1B8] transition-all duration-300"
                    style={{ width: `${pct(stats.mutualSplits)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span>One Stole (+100 / 0)</span>
                  <span className="font-mono-num text-[#8F6500] font-semibold">
                    {stats.oneStole} ({pct(stats.oneStole)}%)
                  </span>
                </div>
                <div className="h-3 rounded-full bg-white border-2 border-[#1F1E1B] overflow-hidden">
                  <div
                    className="h-full bg-[#FFE066] transition-all duration-300"
                    style={{ width: `${pct(stats.oneStole)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span>Mutual Steal (0 / 0)</span>
                  <span className="font-mono-num text-[#B92626] font-semibold">
                    {stats.mutualSteals} ({pct(stats.mutualSteals)}%)
                  </span>
                </div>
                <div className="h-3 rounded-full bg-white border-2 border-[#1F1E1B] overflow-hidden">
                  <div
                    className="h-full bg-[#FF7676] transition-all duration-300"
                    style={{ width: `${pct(stats.mutualSteals)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {stats.trustTrend.length > 0 && (
            <div className="space-y-2 pt-4 border-t-2 border-dashed border-[#1F1E1B]/20">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">Trust Trend</h3>
                <span className="text-xs text-[#5C5952] font-mono-num">
                  Last {stats.trustTrend.length} {stats.trustTrend.length === 1 ? 'round' : 'rounds'}
                </span>
              </div>
              {stats.trustTrend.length === 1 ? (
                <div className="flex items-center gap-3 py-2 text-sm text-[#5C5952]">
                  <span className="font-mono-num font-semibold text-[#1F1E1B] bg-[#FFE066] px-2 py-0.5 rounded border border-[#1F1E1B]">
                    {stats.trustTrend[0]}%
                  </span>
                  <span>First live round recorded — line appears after round 2.</span>
                </div>
              ) : (
                <svg viewBox="0 0 420 68" className="w-full h-16 overflow-visible" aria-label="Global trust trend chart">
                  <line x1="0" y1="34" x2="420" y2="34" stroke="rgba(31,30,27,0.18)" strokeDasharray="4 4" />
                  <path
                    d={sparkPath}
                    fill="none"
                    stroke="#1F1E1B"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
