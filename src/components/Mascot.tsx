import { useEffect, useState } from 'react';

export type MascotMood = 'welcome' | 'happy' | 'thinking' | 'curious';

interface Props {
  mood?: MascotMood;
  size?: number;
  className?: string;
  /** Pause the blink/bob animation (e.g. when prefers-reduced-motion) */
  still?: boolean;
}

/**
 * Lexo — the discovery companion. A round, safari-hatted little soul in
 * Woodland Sage and Tangerine. Drawn as inline SVG so it scales crisply
 * everywhere and keeps its palette from the brand system.
 */
export default function Mascot({ mood = 'welcome', size = 160, className = '', still = false }: Props) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const animate = !still && !reduce;

  const eyes = (() => {
    switch (mood) {
      case 'happy':
        return (
          <>
            <path d="M84 148q14 -14 28 0" stroke="#21301F" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M132 148q14 -14 28 0" stroke="#21301F" strokeWidth="6" strokeLinecap="round" fill="none" />
          </>
        );
      case 'thinking':
        return (
          <>
            <ellipse cx="98" cy="146" rx="9.5" ry="10.5" fill="#21301F" />
            <ellipse cx="146" cy="142" rx="9.5" ry="10.5" fill="#21301F" />
            <circle cx="101.5" cy="142" r="3.2" fill="#FFFDF6" />
            <circle cx="149.5" cy="138" r="3.2" fill="#FFFDF6" />
            {/* raised brow */}
            <path d="M132 122q16 -8 30 2" stroke="#21301F" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          </>
        );
      case 'curious':
        return (
          <>
            <ellipse cx="98" cy="145" rx="12" ry="12.5" fill="#21301F" />
            <ellipse cx="146" cy="146" rx="8" ry="9" fill="#21301F" />
            <circle cx="102.5" cy="140.5" r="4" fill="#FFFDF6" />
            <circle cx="149" cy="143" r="2.6" fill="#FFFDF6" />
            <path d="M80 124q12 -6 22 1" stroke="#21301F" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          </>
        );
      case 'welcome':
      default:
        return (
          <g className={animate ? 'mascot-eyes' : undefined}>
            <ellipse cx="98" cy="146" rx="10.5" ry="11.5" fill="#21301F" />
            <ellipse cx="146" cy="146" rx="10.5" ry="11.5" fill="#21301F" />
            <circle cx="102" cy="141.5" r="3.6" fill="#FFFDF6" />
            <circle cx="150" cy="141.5" r="3.6" fill="#FFFDF6" />
          </g>
        );
    }
  })();

  const mouth = (() => {
    switch (mood) {
      case 'happy':
        return <path d="M104 178q20 18 40 0  -2 20 -20 20t-20 -20z" fill="#21301F" />;
      case 'thinking':
        return <path d="M110 186q16 -6 32 2" stroke="#21301F" strokeWidth="5" strokeLinecap="round" fill="none" />;
      case 'curious':
        return <ellipse cx="124" cy="186" rx="6.5" ry="8" fill="#21301F" />;
      case 'welcome':
      default:
        return <path d="M102 180q22 16 44 0" stroke="#21301F" strokeWidth="5.5" strokeLinecap="round" fill="none" />;
    }
  })();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      role="img"
      aria-label="Lexo, the discovery companion"
      className={className}
    >
      <defs>
        <radialGradient id="lexo-body" cx="42%" cy="34%" r="78%">
          <stop offset="0%" stopColor="#FFFDF6" />
          <stop offset="55%" stopColor="#F9F9F2" />
          <stop offset="100%" stopColor="#EDE0C8" />
        </radialGradient>
        <linearGradient id="lexo-hat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ED8450" />
          <stop offset="100%" stopColor="#D65F2C" />
        </linearGradient>
        <linearGradient id="lexo-brim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B2A21" />
          <stop offset="100%" stopColor="#A8461F" />
        </linearGradient>
      </defs>

      {/* body */}
      <path
        d="M120 34c-58 0-88 46-88 104 0 53 38 84 88 84s88-31 88-84c0-58-30-104-88-104z"
        fill="url(#lexo-body)"
        stroke="#21301F"
        strokeOpacity="0.10"
        strokeWidth="3"
      />
      {/* belly patch */}
      <ellipse cx="120" cy="178" rx="46" ry="32" fill="#EFE3CB" opacity="0.9" />

      {/* bucket hat */}
      <path d="M50 100 Q120 40 190 100 Q190 112 178 116 Q120 132 62 116 Q50 112 50 100 Z" fill="url(#lexo-hat)" stroke="#21301F" strokeOpacity="0.15" strokeWidth="2" />
      <path d="M40 102 Q120 126 200 102 Q204 126 180 133 Q120 149 60 133 Q36 126 40 102 Z" fill="url(#lexo-brim)" />
      <rect x="106" y="44" width="28" height="14" rx="7" fill="#ED8450" stroke="#21301F" strokeOpacity="0.18" strokeWidth="2" />
      {/* hat band */}
      <path d="M62 112 Q120 128 178 112 L178 104 Q120 120 62 104 Z" fill="#2E4030" opacity="0.85" />

      {/* cheeks */}
      <circle cx="80" cy="166" r="6.5" fill="#F0D4BE" opacity="0.55" />
      <circle cx="160" cy="166" r="6.5" fill="#F0D4BE" opacity="0.55" />

      {eyes}
      {mouth}

      {/* tiny beak */}
      <path d="M113 163l7 7 7 -7z" fill="#233D32" />
    </svg>
  );
}

/** Full-screen loading companion (Screen 19) with rotating warm lines. */
export function LexoLoading({ lines }: { lines: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % lines.length), 1400);
    return () => clearInterval(t);
  }, [lines.length]);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 bg-paper px-8 text-center">
      <div className="anim-bob">
        <Mascot mood="curious" size={150} />
      </div>
      <div key={i} className="anim-fade-up font-display text-xl font-semibold text-sage-900">
        {lines[i]}
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {[0, 1, 2].map((d) => (
          <span key={d} className="typing-dot h-2.5 w-2.5 rounded-full bg-tangerine" style={{ animationDelay: `${d * 0.18}s` }} />
        ))}
      </div>
    </div>
  );
}
