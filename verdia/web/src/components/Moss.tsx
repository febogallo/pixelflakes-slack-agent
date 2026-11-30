import { useId } from "react";

export type MossMood = "happy" | "thinking" | "worried" | "celebrating";

const LABEL: Record<MossMood, string> = {
  happy: "Moss, smiling",
  thinking: "Moss, thinking",
  worried: "Moss, worried",
  celebrating: "Moss, celebrating",
};

/**
 * Moss, the Verdia mascot: a fuzzy moss ball (SVG turbulence filter) with two dot eyes,
 * a little two-leaf sprout and a mouth that changes with the mood. Hand-made, no external assets.
 */
export function Moss({
  mood = "happy",
  size = 96,
  decorative = false,
  hop = false,
  label,
}: {
  mood?: MossMood;
  size?: number;
  decorative?: boolean;
  hop?: boolean;
  label?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const fuzz = `fuzz-${uid}`;
  const grad = `grad-${uid}`;
  const eyeY = 70;
  const lookX = mood === "thinking" ? 3 : 0;
  const lookY = mood === "thinking" ? -2.5 : 0;

  return (
    <div
      className={"moss" + (hop || mood === "celebrating" ? " moss--hop" : "")}
      style={{ width: size, height: size, flexShrink: 0 }}
    >
      <svg
        viewBox="0 0 120 120"
        width={size}
        height={size}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : (label ?? LABEL[mood])}
        aria-hidden={decorative ? true : undefined}
        focusable="false"
      >
        <defs>
          <filter id={fuzz} x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="7" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <radialGradient id={grad} cx="35%" cy="28%" r="80%">
            <stop offset="0%" stopColor="#a6c978" />
            <stop offset="55%" stopColor="#7fa650" />
            <stop offset="100%" stopColor="#5e8a3c" />
          </radialGradient>
        </defs>

        <ellipse cx="60" cy="110" rx="30" ry="4.500" fill="#1b1f1d" opacity="0.14" />

        <g className="moss__body">
          <circle cx="60" cy="68" r="42" fill={`url(#${grad})`} filter={`url(#${fuzz})`} />
          <circle cx="60" cy="68" r="38" fill="none" stroke="#e1efc9" strokeOpacity="0.25" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />

          {/* cheeks */}
          <ellipse cx="38" cy="79" rx="6" ry="4" fill="#d9774b" opacity="0.38" />
          <ellipse cx="82" cy="79" rx="6" ry="4" fill="#d9774b" opacity="0.38" />

          {/* eyes */}
          {mood === "celebrating" ? (
            <g stroke="#1b1f1d" strokeWidth="3.600" strokeLinecap="round" fill="none">
              <path d="M40 72 Q46 62 52 72" />
              <path d="M68 72 Q74 62 80 72" />
            </g>
          ) : (
            <g fill="#1b1f1d">
              <circle cx={46 + lookX} cy={eyeY + lookY} r="4.800" />
              <circle cx={74 + lookX} cy={eyeY + lookY} r="4.800" />
              <circle cx={47.600 + lookX} cy={eyeY - 1.600 + lookY} r="1.500" fill="#f6f3ea" />
              <circle cx={75.600 + lookX} cy={eyeY - 1.600 + lookY} r="1.500" fill="#f6f3ea" />
            </g>
          )}

          {/* brows (worried) */}
          {mood === "worried" && (
            <g stroke="#1b1f1d" strokeWidth="3" strokeLinecap="round" fill="none">
              <path d="M38 59 L53 54" />
              <path d="M82 59 L67 54" />
            </g>
          )}

          {/* mouth */}
          {mood === "happy" && (
            <path d="M50 84 Q60 94 70 84" stroke="#1b1f1d" strokeWidth="3.400" strokeLinecap="round" fill="none" />
          )}
          {mood === "thinking" && (
            <path d="M52 87 Q58 84 64 87 T73 86" stroke="#1b1f1d" strokeWidth="3.200" strokeLinecap="round" fill="none" />
          )}
          {mood === "worried" && (
            <path d="M51 90 Q60 82 69 90" stroke="#1b1f1d" strokeWidth="3.400" strokeLinecap="round" fill="none" />
          )}
          {mood === "celebrating" && (
            <path d="M47 82 Q60 102 73 82 Z" fill="#1b1f1d" stroke="#1b1f1d" strokeWidth="2.400" strokeLinejoin="round" />
          )}
          {mood === "celebrating" && <path d="M54 90 Q60 95 66 90 Q60 88 54 90Z" fill="#d9774b" />}
        </g>

        {/* sprout */}
        <g className="moss__sprout">
          <path d="M60 30 C60 22 61 18 62 14" stroke="#4a7a2e" strokeWidth="3.200" strokeLinecap="round" fill="none" />
          <path d="M62 14 C70 6 84 8 87 16 C78 22 67 21 62 14Z" fill="#8cc152" stroke="#4a7a2e" strokeWidth="1.400" strokeLinejoin="round" />
          <path d="M61 18 C52 10 39 12 36 20 C45 26 56 25 61 18Z" fill="#a6d36b" stroke="#4a7a2e" strokeWidth="1.400" strokeLinejoin="round" />
        </g>

        {/* mood extras */}
        {mood === "thinking" && (
          <g fill="#f6f3ea" stroke="#1f4d3a" strokeWidth="1.600" opacity="0.95">
            <circle cx="96" cy="40" r="2.500" />
            <circle cx="103" cy="31" r="4" />
            <circle cx="112" cy="17" r="6.500" />
          </g>
        )}
        {mood === "worried" && (
          <path d="M96 48 C99 53 101 56 101 59 A5 5 0 0 1 91 59 C91 56 93 53 96 48Z" fill="#9fd3e8" stroke="#4a8aa8" strokeWidth="1.400" />
        )}
        {mood === "celebrating" && (
          <g strokeLinecap="round" strokeWidth="3">
            <path d="M14 30 l0 8 M10 34 l8 0" stroke="#d9774b" />
            <path d="M104 22 l0 8 M100 26 l8 0" stroke="#d9774b" />
            <path d="M20 60 l5 5 M25 60 l-5 5" stroke="#1f4d3a" strokeWidth="2.400" />
            <path d="M102 56 l5 5 M107 56 l-5 5" stroke="#1f4d3a" strokeWidth="2.400" />
            <circle cx="24" cy="12" r="2.800" fill="#d9774b" />
            <circle cx="96" cy="8" r="2.800" fill="#7fa650" />
          </g>
        )}
      </svg>
    </div>
  );
}
