// Drawn artwork: the streaky red-orange backdrop, the spiky burst and the Poké Ball lives.
// Shapes come from a seeded random generator so they look hand-drawn but never change.

function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = seeded(7);
const STREAKS = Array.from({ length: 46 }, () => ({
  x: r1() * 1900 - 300,
  y: r1() * 1200 - 100,
  w: 300 + r1() * 900,
  h: 6 + r1() * 34,
  light: r1() > 0.45,
  o: 0.25 + r1() * 0.5,
}));

export function Backdrop() {
  return (
    <svg
      className="fixed inset-0 -z-10 h-full w-full"
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <rect width="1600" height="1000" fill="var(--show-red)" />
      <g transform="rotate(-9 800 500)">
        {STREAKS.map((s, i) => (
          <rect
            key={i}
            x={s.x}
            y={s.y}
            width={s.w}
            height={s.h}
            rx={s.h / 2}
            fill={s.light ? "var(--show-streak)" : "var(--show-deep)"}
            opacity={s.o}
          />
        ))}
      </g>
    </svg>
  );
}

function spikes(seed: number, count: number, outer: [number, number], inner: [number, number]) {
  const rnd = seeded(seed);
  const pts: string[] = [];
  for (let i = 0; i < count; i++) {
    const a = ((i + rnd() * 0.5) / count) * Math.PI * 2;
    const b = ((i + 0.5 + rnd() * 0.3) / count) * Math.PI * 2;
    const ro = outer[0] + rnd() * (outer[1] - outer[0]);
    const ri = inner[0] + rnd() * (inner[1] - inner[0]);
    pts.push(`${(Math.cos(a) * ro).toFixed(1)},${(Math.sin(a) * ro).toFixed(1)}`);
    pts.push(`${(Math.cos(b) * ri).toFixed(1)},${(Math.sin(b) * ri).toFixed(1)}`);
  }
  return pts.join(" ");
}

const OUTER = spikes(11, 64, [62, 99], [40, 52]);
const MIDDLE = spikes(23, 52, [48, 74], [34, 44]);

export function Burst({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="-100 -100 200 200" aria-hidden>
      <defs>
        <radialGradient id="burst-core">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#f2faff" />
          <stop offset="1" stopColor="#f2faff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <polygon points={OUTER} fill="var(--burst-blue)" />
      <polygon points={MIDDLE} fill="var(--burst-sky)" />
      <circle r="52" fill="url(#burst-core)" />
    </svg>
  );
}

export function PokeBall({ filled, className = "" }: { filled: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="14" fill={filled ? "#fff" : "#9aa0ad"} stroke="var(--ink)" strokeWidth="2.5" />
      <path d="M2 16a14 14 0 0 1 28 0Z" fill={filled ? "#e3262f" : "#6f7482"} stroke="var(--ink)" strokeWidth="2.5" />
      <circle cx="16" cy="16" r="4.5" fill="#fff" stroke="var(--ink)" strokeWidth="2.5" />
    </svg>
  );
}

/** Yellow lettering with a blue outline drawn as a separate layer behind it. Use inside a `.show-type` element. */
export function ShowText({ children }: { children: React.ReactNode }) {
  return (
    <>
      <span className="show-type-outline" aria-hidden>
        {children}
      </span>
      <span className="show-type-fill">{children}</span>
    </>
  );
}
