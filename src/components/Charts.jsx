// Small SVG charts (no chart library), coloured from theme tokens.
// Mobile-safe per U11: width 100%, no min-width, labels kept sparse.

const font = { fontFamily: "Outfit, sans-serif", fontSize: 10, fill: "var(--on-surface-variant)" };
const fmtDay = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
const niceMax = (v) => (v <= 4 ? 4 : v <= 10 ? 10 : Math.ceil(v / 10) * 10);

/** Ayahs read per day for the last 30 days; optional goal line. */
export function DailyBars({ days, goal = 0 }) {
  const W = 320, H = 140, padL = 24, padB = 20, padT = 8;
  const max = niceMax(Math.max(1, goal, ...days.map((d) => d.ayahs)));
  const bw = (W - padL) / days.length;
  const y = (v) => padT + (H - padT - padB) * (1 - v / max);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Ayahs read per day, last ${days.length} days`} style={{ display: "block", overflow: "visible" }}>
      {[0, max / 2, max].map((t) => (
        <g key={t}>
          <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="var(--outline-ghost)" />
          <text x={padL - 6} y={y(t) + 3} textAnchor="end" {...font}>{t}</text>
        </g>
      ))}
      {goal > 0 && <line x1={padL} x2={W} y1={y(goal)} y2={y(goal)} stroke="var(--primary)" strokeDasharray="3 3" />}
      {days.map((d, i) => {
        const h = y(0) - y(d.ayahs);
        return (
          <g key={d.date}>
            <title>{`${fmtDay(d.date)}: ${d.ayahs} ayah${d.ayahs === 1 ? "" : "s"}, ${Math.round(d.ms / 60000)} min`}</title>
            <rect x={padL + i * bw + bw * 0.15} y={y(0) - h} width={bw * 0.7} height={Math.max(0, h)} rx="1.5"
              fill={goal > 0 && d.ayahs >= goal ? "var(--primary-container)" : "color-mix(in srgb, var(--primary-container) 55%, transparent)"} />
          </g>
        );
      })}
      <text x={padL} y={H - 4} {...font}>{fmtDay(days[0].date)}</text>
      <text x={W} y={H - 4} textAnchor="end" {...font}>Today</text>
    </svg>
  );
}

/** Reflections (and favorites) per week, last 12 weeks. */
export function WeeklyChart({ weeks }) {
  const W = 320, H = 132, padL = 22, padB = 22, padT = 8;
  const max = niceMax(Math.max(1, ...weeks.map((w) => w.refl + w.fav)));
  const bw = (W - padL) / weeks.length;
  const y = (v) => padT + (H - padT - padB) * (1 - v / max);
  const fmt = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Reflections and favorites per week, last 12 weeks" style={{ display: "block", overflow: "visible" }}>
      {[0, max / 2, max].map((t) => (
        <g key={t}>
          <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="var(--outline-ghost)" />
          <text x={padL - 6} y={y(t) + 3} textAnchor="end" {...font}>{t}</text>
        </g>
      ))}
      {weeks.map((w, i) => {
        const x = padL + i * bw + bw * 0.18, bwid = bw * 0.64;
        const hr = y(0) - y(w.refl), hf = y(0) - y(w.fav);
        return (
          <g key={i}>
            <title>{`Week of ${fmt(w.start)}: ${w.refl} reflections, ${w.fav} favorites`}</title>
            {w.fav > 0 && <rect x={x} y={y(0) - hf} width={bwid} height={hf} rx="2" fill="var(--primary)" opacity="0.35" />}
            {w.refl > 0 && <rect x={x} y={y(0) - hf - hr} width={bwid} height={hr} rx="2" fill="var(--primary-container)" />}
          </g>
        );
      })}
      <text x={padL} y={H - 4} {...font}>{fmt(weeks[0].start)}</text>
      <text x={W} y={H - 4} textAnchor="end" {...font}>This week</text>
    </svg>
  );
}

/** 114 cells, one per surah, shaded by the share of its ayahs read. */
export function SurahMap({ coverage, onPick }) {
  return (
    <div className="v2-surah-map" role="list" aria-label="Surahs read">
      {coverage.map((c) => {
        const pct = Math.round(c.pct * 100);
        const level = c.read === 0 ? 0 : pct >= 100 ? 4 : pct >= 66 ? 3 : pct >= 33 ? 2 : 1;
        return (
          <button key={c.n} type="button" role="listitem" className={`cell l${level}`} onClick={() => onPick?.(c)}
            title={`${c.n}. ${c.name}: ${c.read} of ${c.count} ayahs (${pct}%)`} aria-label={`${c.name}, ${pct}% read`}>
            {c.n}
          </button>
        );
      })}
    </div>
  );
}

/** U5 progress ring. value 0–1. */
export function ProgressRing({ value, size = 56, stroke = 6, label, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }} role="img" aria-label={label}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--outline-ghost)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--primary-container)" strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} strokeLinecap="round" style={{ transition: "stroke-dashoffset .6s cubic-bezier(.16,1,.3,1)" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", font: "600 13px/1 'Outfit', sans-serif", color: "var(--on-surface)" }}>{children}</div>
    </div>
  );
}
