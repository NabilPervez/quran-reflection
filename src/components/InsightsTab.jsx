import { useEffect, useMemo, useState } from "react";
import { dbGetAll, favGetAll, logGetAll } from "../lib/db";
import { journalStats, readingStats, reflectionRate, TOTAL_AYAHS } from "../lib/stats";
import { weeklyReview } from "../lib/revisit";
import { typeLabel } from "../lib/migrate";
import { getGoal } from "../lib/prefs";
import { pageContainerStyle } from "../lib/styles";
import { IcBack } from "./icons";
import { DailyBars, WeeklyChart, SurahMap } from "./Charts";
import { refLabel } from "./NoteCard";

const nf = (n) => n.toLocaleString();

export default function InsightsTab({ onBack, openInRead, dataVersion = 0 }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    Promise.all([dbGetAll(), favGetAll(), logGetAll()])
      .then(([reflections, favorites, log]) => setData({ reflections, favorites, log }))
      .catch(() => setData({ reflections: [], favorites: [], log: [] }));
  }, [dataVersion]);

  const goal = getGoal();
  const s = useMemo(() => {
    if (!data) return null;
    const top = data.reflections.filter((r) => !r.parentId);
    return {
      j: journalStats(data.reflections, data.favorites),
      r: readingStats(data.log),
      week: weeklyReview(data.reflections, data.log),
      top,
    };
  }, [data]);

  const pickSurah = (c) => {
    // Open at the first ayah of that surah you haven't read yet
    let a = 1;
    while (a <= c.count && s.r.readSet.has(`${c.n}:${a}`)) a++;
    openInRead?.(c.n, a > c.count ? 1 : a);
  };

  return (
    <div style={pageContainerStyle}>
      <div className="v2-head">
        <div>
          <p className="v2-eyebrow">Insights</p>
          <h1 className="v2-h1">Your reading. <span className="soft">Private to this device.</span></h1>
        </div>
        {onBack && <button className="v2-icon-btn" onClick={onBack} aria-label="Back"><IcBack /></button>}
      </div>

      {!s && <p className="v2-muted">Loading…</p>}
      {s && (
        <div className="v2-stack">
          <section aria-label="Totals" className="v2-tiles">
            {[
              [nf(s.r.uniqueAyahs), "ayahs read", `${s.r.pct < 1 ? s.r.pct.toFixed(2) : s.r.pct.toFixed(1)}% of ${nf(TOTAL_AYAHS)}`],
              [`${s.r.current}`, `day reading streak`, `Best: ${s.r.longest} day${s.r.longest === 1 ? "" : "s"}`],
              [nf(s.r.weekAyahs), "ayahs, last 7 days", `${s.r.weekMinutes} min reading`],
              [`${s.j.current}`, "day reflection streak", `${s.top.length} reflections · best ${s.j.longest}`],
            ].map(([v, l, sub]) => (
              <div key={l} className="v2-tile">
                <div className="v">{v}</div>
                <p className="l">{l}</p>
                <p className="v2-muted" style={{ fontSize: 12 }}>{sub}</p>
              </div>
            ))}
          </section>

          <section className="v2-panel">
            <div className="v2-panel-head">
              <p className="v2-eyebrow">Last 30 days</p>
              <span className="v2-muted">{goal ? `Goal: ${goal} a day` : `Today: ${s.r.today}`}</span>
            </div>
            <DailyBars days={s.r.last30} goal={goal} />
            {s.r.uniqueAyahs === 0 && <p className="v2-muted" style={{ marginTop: 12 }}>An ayah counts once it's been on screen for 4 seconds, or when its recitation plays to the end.</p>}
          </section>

          <section className="v2-panel">
            <div className="v2-panel-head">
              <p className="v2-eyebrow">Surahs read</p>
              <span className="v2-muted">{s.r.coverage.filter((c) => c.read === c.count).length} complete</span>
            </div>
            <SurahMap coverage={s.r.coverage} onPick={pickSurah} />
            <p className="v2-muted" style={{ marginTop: 10 }}>Darker means more of the surah read. Tap one to continue where you haven't read yet.</p>
          </section>

          <section className="v2-panel">
            <p className="v2-eyebrow" style={{ marginBottom: 12 }}>This week · since Sunday</p>
            <p className="v2-week-line">{s.week.ayahs} ayahs read · {s.week.notes} note{s.week.notes === 1 ? "" : "s"}{s.week.topTags.length ? ` · ${s.week.topTags.join(", ")}` : ""}</p>
            {s.week.act ? (
              <div className="v2-act">
                <p className="v2-eyebrow" style={{ marginBottom: 6 }}>One to act on · {typeLabel(s.week.act.type)}</p>
                <button type="button" className="v2-note-ref" onClick={() => openInRead?.(s.week.act.surahNumber, s.week.act.startAyah)}>{refLabel(s.week.act)}</button>
                <p className="v2-note-text clamp" style={{ marginTop: 4 }}>{s.week.act.reflection}</p>
              </div>
            ) : <p className="v2-muted" style={{ marginTop: 8 }}>No notes yet this week.</p>}
          </section>

          <section className="v2-panel">
            <div className="v2-panel-head">
              <p className="v2-eyebrow">Reflections per week</p>
              <span className="v2-muted">{reflectionRate(s.top.length, s.r.uniqueAyahs)} per 100 ayahs read</span>
            </div>
            <WeeklyChart weeks={s.j.weeks} />
            <div className="v2-legend">
              <span><i style={{ background: "var(--primary-container)" }} />Reflections</span>
              <span><i style={{ background: "var(--primary)", opacity: 0.35 }} />Favorites</span>
            </div>
          </section>

          {s.j.topSurahs.length > 0 && (
            <section className="v2-panel">
              <p className="v2-eyebrow" style={{ marginBottom: 12 }}>Surahs you return to</p>
              <div style={{ display: "grid", gap: 12 }}>
                {s.j.topSurahs.map((x) => (
                  <div key={x.n} className="v2-bar-row">
                    <span>{x.name}</span>
                    <div><i style={{ width: `${(x.c / s.j.topSurahs[0].c) * 100}%` }} /></div>
                    <span className="v2-muted">{x.c}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {s.j.tags.length > 0 && (
            <section className="v2-panel">
              <p className="v2-eyebrow" style={{ marginBottom: 12 }}>Themes in your reflections</p>
              <div className="v2-chips">
                {s.j.tags.map(([t, c]) => <span key={t} className="v2-tag" style={{ fontSize: 13, padding: "7px 12px" }}>{t} <b style={{ color: "var(--ink-accent)", fontWeight: 600 }}>{c}</b></span>)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
