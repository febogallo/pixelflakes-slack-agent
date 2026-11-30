import { useMemo } from "react";

const COLORS = ["#d9774b", "#7fa650", "#f6f3ea", "#dde7df", "#e9c46a"];

/** CSS-only confetti (decorative). */
export function Confetti({ count = 38 }: { count?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.round(((i * 97) % 100) + (i % 3)),
        delay: ((i * 37) % 30) / 10,
        dur: 3 + ((i * 53) % 25) / 10,
        color: COLORS[i % COLORS.length],
        rot: (i * 41) % 360,
      })),
    [count],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i
          key={i}
          style={{
            left: `${b.left % 100}%`,
            background: b.color,
            animationDelay: `${b.delay}s`,
            animationDuration: `${b.dur}s`,
            transform: `rotate(${b.rot}deg)`,
          }}
        />
      ))}
    </div>
  );
}
