/** Moving water for headers: waves, rising bubbles and a shrimp swimming past. Decoration only; still when less motion is asked for. */
const WAVE = 'M0 18 C 60 4 120 4 180 18 S 300 32 360 18 S 480 4 540 18 S 660 32 720 18 S 840 4 900 18 S 1020 32 1080 18 S 1200 4 1260 18 S 1380 32 1440 18 V 60 H 0 Z';
/** Left, size, seconds for one rise and seconds already gone: fixed, so that every visit looks the same. */
const BUBBLES = [
  [6, 10, 11, 2], [14, 6, 8, 5], [23, 13, 14, 9], [37, 7, 9, 1], [48, 11, 12, 7],
  [59, 6, 10, 3], [68, 14, 15, 12], [79, 8, 9, 6], [88, 11, 13, 4], [95, 6, 8, 0],
] as const;

export function Water({ shrimp = false }: { shrimp?: boolean }) {
  return (
    <div className="water" aria-hidden="true">
      {BUBBLES.map(([left, size, seconds, gone]) => (
        <i key={left} style={{ left: `${left}%`, width: size, height: size, animationDuration: `${seconds}s`, animationDelay: `-${gone}s` }} />
      ))}
      {shrimp && (
        <svg className="shrimp" viewBox="0 0 80 56" width={80} height={56}>
          <path d="M14 30 C 14 14 34 8 48 14 C 62 20 66 32 60 44 L 55 42 C 57 34 53 28 44 26 C 34 24 28 32 18 34 Z" fill="currentColor" />
          <path d="M60 42 L 72 46 L 65 48 L 66 55 L 55 46 Z" fill="currentColor" />
          <path d="M15 27 C 4 22 4 10 16 4 M14 30 C 2 30 0 38 4 46 M26 32 L 23 41 M33 29 L 31 39 M40 28 L 39 38 M47 29 L 48 38" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="20" cy="25" r="2" fill="#004a8f" />
        </svg>
      )}
      <svg className="wave back" viewBox="0 0 1440 60" preserveAspectRatio="none">
        <path d={WAVE} />
      </svg>
      <svg className="wave" viewBox="0 0 1440 60" preserveAspectRatio="none">
        <path d={WAVE} />
      </svg>
    </div>
  );
}
