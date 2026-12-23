/**
 * Hand-drawn inline SVG doodles for the Split or Steal sketchbook aesthetic.
 */

export function SplitDoodle({ className = 'w-16 h-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 88" fill="none" className={className} aria-hidden="true">
      {/* Offset marker fill */}
      <circle cx="46" cy="46" r="34" fill="#5CE1B8" />
      {/* Hand-drawn wobbly outer circle */}
      <path
        d="M44 10 C63 9, 77 24, 77 43 C78 63, 62 77, 43 77 C23 76, 10 62, 10 43 C10 23, 25 11, 44 10 Z"
        stroke="#1F1E1B"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Smiling heart-half / share lines */}
      <path
        d="M44 26 L44 62"
        stroke="#1F1E1B"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="5 5"
      />
      {/* Two friendly happy eyes */}
      <circle cx="32" cy="39" r="3.4" fill="#1F1E1B" />
      <circle cx="56" cy="39" r="3.4" fill="#1F1E1B" />
      {/* Happy smile */}
      <path
        d="M27 50 C34 59, 54 59, 61 50"
        stroke="#1F1E1B"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Little cheeks */}
      <ellipse cx="24" cy="47" rx="4" ry="2.2" fill="#FFE066" opacity="0.9" />
      <ellipse cx="64" cy="47" rx="4" ry="2.2" fill="#FFE066" opacity="0.9" />
      {/* Little sparkle ticks */}
      <path d="M13 18 L18 22 M70 17 L75 13" stroke="#1F1E1B" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function StealDoodle({ className = 'w-16 h-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 88" fill="none" className={className} aria-hidden="true">
      {/* Offset coral marker fill */}
      <path
        d="M45 13 L77 32 L73 67 L42 78 L13 62 L14 27 Z"
        fill="#FF7676"
      />
      {/* Wobbly bold octagon/burst outline */}
      <path
        d="M44 10 L75 28 L75 60 L44 77 L13 60 L13 28 Z"
        stroke="#1F1E1B"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Cheeky eyebrows */}
      <path d="M25 32 L38 38" stroke="#1F1E1B" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M63 32 L50 38" stroke="#1F1E1B" strokeWidth="3.5" strokeLinecap="round" />
      {/* Eyes */}
      <circle cx="32" cy="44" r="3.4" fill="#1F1E1B" />
      <circle cx="56" cy="44" r="3.4" fill="#1F1E1B" />
      {/* Sly zigzag grin */}
      <path
        d="M27 57 L35 53 L43 58 L52 53 L60 57"
        stroke="#1F1E1B"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Mini lightning bolt doodle at top */}
      <path
        d="M46 2 L41 11 L47 11 L42 20"
        stroke="#FFE066"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M46 2 L41 11 L47 11 L42 20"
        stroke="#1F1E1B"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TimeoutDoodle({ className = 'w-16 h-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 88" fill="none" className={className} aria-hidden="true">
      <circle cx="46" cy="46" r="32" fill="#E8E2D2" />
      <path
        d="M44 12 C62 12, 76 26, 76 44 C76 62, 62 76, 44 76 C26 76, 12 62, 12 44 C12 26, 26 12, 44 12 Z"
        stroke="#1F1E1B"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path d="M44 26 L44 46 L58 53" stroke="#1F1E1B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SquiggleUnderline({ className = 'w-full h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 18" fill="none" className={className} preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M4 11 C38 4, 62 15, 98 9 C136 3, 162 15, 204 9 C228 5, 244 10, 256 8"
        stroke="#1F1E1B"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SearchDoodle({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
      <circle cx="44" cy="42" r="24" fill="#FFE066" />
      <path
        d="M42 18 C57 17, 68 29, 67 43 C66 57, 54 67, 40 66 C25 65, 16 53, 17 39 C18 25, 29 18, 42 18 Z"
        stroke="#1F1E1B"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path d="M60 60 L79 79" stroke="#1F1E1B" strokeWidth="6" strokeLinecap="round" />
      {/* Little curious eyes inside glass */}
      <circle cx="35" cy="40" r="2.8" fill="#1F1E1B" />
      <circle cx="50" cy="40" r="2.8" fill="#1F1E1B" />
      <path d="M36 50 Q42 54 48 50" stroke="#1F1E1B" strokeWidth="2.8" strokeLinecap="round" />
      {/* Sparkles */}
      <path d="M12 20 L18 24 M74 18 L80 14 M82 40 L88 41" stroke="#1F1E1B" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function TitleMascots() {
  return (
    <div className="relative flex items-center justify-center gap-6 sm:gap-10 py-2 select-none" aria-hidden="true">
      {/* Split buddy */}
      <div className="flex flex-col items-center -rotate-6 animate-wiggle">
        <div className="bg-white sketch-box px-4 py-3 sm:px-5 sm:py-4 flex flex-col items-center gap-1.5">
          <SplitDoodle className="w-20 h-20 sm:w-28 sm:h-28" />
          <span className="font-display font-bold text-lg sm:text-xl text-[#1F1E1B]">Split</span>
          <span className="font-mono-num text-xs text-[#107C5B] font-semibold">+50 / +50</span>
        </div>
      </div>

      {/* Hand-drawn lightning bolt / VS doodle */}
      <div className="flex flex-col items-center justify-center">
        <span className="font-display font-bold text-2xl sm:text-3xl text-[#1F1E1B] bg-[#FFE066] sketch-box-sm px-3 py-1 rotate-3">
          vs
        </span>
      </div>

      {/* Steal buddy */}
      <div className="flex flex-col items-center rotate-6 animate-wiggle" style={{ animationDelay: '0.6s' }}>
        <div className="bg-white sketch-box px-4 py-3 sm:px-5 sm:py-4 flex flex-col items-center gap-1.5">
          <StealDoodle className="w-20 h-20 sm:w-28 sm:h-28" />
          <span className="font-display font-bold text-lg sm:text-xl text-[#1F1E1B]">Steal</span>
          <span className="font-mono-num text-xs text-[#B92626] font-semibold">+100 / 0</span>
        </div>
      </div>
    </div>
  );
}
