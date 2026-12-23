import { useEffect } from 'react';
import { X } from 'lucide-react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1E1B]/45 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-modal-title"
        className="w-full max-w-lg sketch-box bg-[#FFFDF7] p-6 sm:p-7 text-[#1F1E1B]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="rules-modal-title" className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              <span className="highlight-yellow">How to Play</span>
            </h2>
            <p className="text-base text-[#5C5952] mt-1">
              Every round puts 100 points between two random strangers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="h-9 w-9 shrink-0 sketch-btn-sm bg-white hover:bg-[#FFE066] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div className="overflow-hidden sketch-box-sm bg-white">
            <table className="w-full text-sm sm:text-base">
              <thead className="bg-[#FAF6EC] border-b-2 border-[#1F1E1B] font-display text-xs sm:text-sm">
                <tr>
                  <th className="py-2.5 px-4 text-left">Outcome</th>
                  <th className="py-2.5 px-4 text-right">You</th>
                  <th className="py-2.5 px-4 text-right">Them</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1E1B]/15 font-mono-num text-sm">
                <tr>
                  <td className="py-2.5 px-4 font-sans text-base">Both Split</td>
                  <td className="py-2.5 px-4 text-right text-[#107C5B] font-semibold">+50</td>
                  <td className="py-2.5 px-4 text-right text-[#107C5B] font-semibold">+50</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-base">You Steal, they Split</td>
                  <td className="py-2.5 px-4 text-right text-[#8F6500] font-semibold">+100</td>
                  <td className="py-2.5 px-4 text-right text-[#5C5952]">0</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-base">You Split, they Steal</td>
                  <td className="py-2.5 px-4 text-right text-[#5C5952]">0</td>
                  <td className="py-2.5 px-4 text-right text-[#B92626] font-semibold">+100</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-base">Both Steal</td>
                  <td className="py-2.5 px-4 text-right text-[#B92626]">0</td>
                  <td className="py-2.5 px-4 text-right text-[#B92626]">0</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="space-y-2 text-base text-[#4A4740] leading-snug">
            <p>
              <strong className="font-display text-[#1F1E1B]">Chat before picking:</strong> Talk, promise, or bluff during the 45-second timer. Choices stay hidden on the server until both lock in.
            </p>
            <p>
              <strong className="font-display text-[#1F1E1B]">Global Trust:</strong> Every live Split or Steal shifts the worldwide cooperation score in real time.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="sketch-btn bg-[#FFE066] hover:bg-[#FFD43B] h-10 px-6 text-[#1F1E1B] font-display font-bold text-base cursor-pointer"
          >
            Got it!
          </button>
        </div>
      </div>
    </div>
  );
}
