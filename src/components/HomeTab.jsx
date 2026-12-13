import { useEffect, useMemo, useState } from "react";
import { dbGetAll, logGetAll } from "../lib/db";
import { fetchAyah } from "../lib/api";
import { GearButton, IcChart } from "./icons";
import { pageContainerStyle } from "../lib/styles";
import { readingStats, journalStats, surahName, SURAH_OFFSET, TOTAL_AYAHS, dayKey } from "../lib/stats";
import { pickRevisit, ageLabel, weeklyReview } from "../lib/revisit";
import { typeLabel } from "../lib/migrate";
import { getGoal } from "../lib/prefs";
import { ProgressRing } from "./Charts";
import { refLabel } from "./NoteCard";

// Home — Nabil, 2026-11-05: "continue reading" + analytics.
// v2 (2026-12-13): true reading progress, daily goal, Revisit, weekly review
// on Fridays; the charts moved to Insights.

// Verse for today: a short, hopeful list, one per day of the year
const DAILY = ["2:286", "94:5", "94:6", "13:28", "2:152", "39:53", "65:3", "2:186", "3:139", "93:5", "8:46", "2:45", "40:60", "29:69", "20:114", "11:88", "3:173", "57:4", "50:16", "21:87", "25:63", "2:153", "64:11", "12:87", "16:128", "33:41", "17:82", "28:24", "35:2", "4:28", "1:5"];
const dailyKey = () => { const d = new Date(); const start = new Date(d.getFullYear(), 0, 0); return DAILY[Math.floor((d - start) / 86400000) % DAILY.length]; };
const hijriToday = () => {
  try {
    const d = new Date();
    const wd = d.toLocaleDateString("en-US", { weekday: "long" });
    const h = new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura", { day: "numeric", month: "long" }).format(d);
    return `${wd} · ${h}`;
  } catch { return new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }); }
};
const fmtPct = (p) => (p < 1 ? p.toFixed(2) : p.toFixed(1));

export default function HomeTab({ setTab, onSettings, translation, openReflect, openInRead, onInsights, dataVersion = 0 }) {
  const [votd, setVotd] = useState(null);
  useEffect(() => {
    const c = new AbortController();
    const [s, a] = dailyKey().split(":").map(Number);
    fetchAyah(s, a, c.signal, translation).then(setVotd).catch(() => {});
    return () => c.abort();
  }, [translation]);

  const [data, setData] = useState(null);
  useEffect(() => {
    Promise.all([dbGetAll(), logGetAll()])
      .then(([reflections, log]) => setData({ reflections, log }))
      .catch(() => setData({ reflections: [], log: [] }));
  }, [dataVersion]);

  const [skip, setSkip] = useState([]);
  const goal = getGoal();
  const today = dayKey();
  const stats = useMemo(() => {
    if (!data) return null;
    const top = data.reflections.filter((r) => !r.parentId);
    return {
      r: readingStats(data.log),
      j: journalStats(data.reflections),
      revisit: pickRevisit(top, today, skip),
      week: new Date().getDay() === 5 ? weeklyReview(data.reflections, data.log) : null,
      count: top.length,
    };
  }, [data, skip, today]);

  const bookmark = (() => { try { return localStorage.getItem("qr_bookmark_ayah"); } catch { return null; } })();
  const [bs, ba] = (bookmark || "1:1").split(":").map(Number);
  const position = (SURAH_OFFSET[bs] ?? 0) + ba;

  return (
    <div style={pageContainerStyle}>
      <div className="v2-head">
        <div>
          <p className="v2-eyebrow">{hijriToday()}</p>
          <h1 className="v2-h1">As-salamu alaykum. <span className="soft">One ayah at a time.</span></h1>
        </div>
        {onSettings && <GearButton onClick={onSettings} />}
      </div>

      <div className="v2-stack">
        {/* Continue reading + today's goal */}
        <section className="v2-panel">
          <p className="v2-eyebrow" style={{ marginBottom: 8 }}>Continue reading</p>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 14 }}>
              {goal > 0 && stats && (
                <ProgressRing value={stats.r.today / goal} label={`${stats.r.today} of ${goal} ayahs today`}>
                  {stats.r.today >= goal ? "✓" : `${stats.r.today}/${goal}`}
                </ProgressRing>
              )}
              <div style={{ minWidth: 0 }}>
                <h2 className="v2-h2">{surahName(bs)} · {bs}:{ba}</h2>
                <p className="v2-muted" style={{ marginTop: 4, fontVariantNumeric: "tabular-nums" }}>
                  {stats ? <>{stats.r.uniqueAyahs.toLocaleString()} of {TOTAL_AYAHS.toLocaleString()} ayahs read · {fmtPct(stats.r.pct)}%</> : `Ayah ${position.toLocaleString()} of ${TOTAL_AYAHS.toLocaleString()}`}
                </p>
              </div>
            </div>
            <button className="v2-btn" onClick={() => setTab("read")}>Resume</button>
          </div>
          <div className="v2-progress" aria-label={stats ? `${fmtPct(stats.r.pct)}% of the Quran read` : ""}>
            <i style={{ width: `${Math.max(0.5, stats?.r.pct ?? 0)}%` }} />
          </div>
        </section>

        {/* Weekly review — Fridays */}
        {stats?.week && (stats.week.notes > 0 || stats.week.ayahs > 0) && (
          <section className="v2-panel accent">
            <p className="v2-eyebrow" style={{ marginBottom: 8 }}>Jumu'ah review</p>
            <p className="v2-week-line">This week: {stats.week.ayahs} ayahs · {stats.week.notes} note{stats.week.notes === 1 ? "" : "s"}{stats.week.topTags.length ? ` · mostly ${stats.week.topTags[0]}` : ""}.</p>
            {stats.week.act && (
              <div className="v2-act">
                <p className="v2-eyebrow" style={{ marginBottom: 6 }}>One to act on · {typeLabel(stats.week.act.type)}</p>
                <button type="button" className="v2-note-ref" onClick={() => openInRead?.(stats.week.act.surahNumber, stats.week.act.startAyah)}>{refLabel(stats.week.act)}</button>
                <p className="v2-note-text clamp" style={{ marginTop: 4 }}>{stats.week.act.reflection}</p>
              </div>
            )}
          </section>
        )}

        {/* Revisit */}
        {stats?.revisit && (
          <section className="v2-panel">
            <div className="v2-panel-head">
              <p className="v2-eyebrow">Revisit · {ageLabel(stats.revisit.age)}</p>
              <span className="v2-badge">{typeLabel(stats.revisit.entry.type)}</span>
            </div>
            <button type="button" className="v2-note-ref" style={{ fontSize: 17 }} onClick={() => openInRead?.(stats.revisit.entry.surahNumber, stats.revisit.entry.startAyah)}>
              {refLabel(stats.revisit.entry)}
            </button>
            <p className="v2-note-text clamp" style={{ marginTop: 6 }}>{stats.revisit.entry.reflection}</p>
            <div className="v2-note-actions" style={{ marginTop: 6 }}>
              <button type="button" onClick={() => openReflect?.({ parent: stats.revisit.entry })}>What's changed?</button>
              <button type="button" onClick={() => openInRead?.(stats.revisit.entry.surahNumber, stats.revisit.entry.startAyah)}>Open in Read</button>
              {stats.count > 1 && <button type="button" onClick={() => setSkip((x) => [...x, stats.revisit.entry.id])}>Another</button>}
            </div>
          </section>
        )}

        {/* Verse for today */}
        {votd && (
          <section>
            <p className="v2-eyebrow">Verse for today</p>
            {votd.basmala && <p className="v2-basmala" style={{ marginTop: 16 }}>بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>}
            <p className="v2-ar" lang="ar" style={{ textAlign: "right", marginTop: 16 }}>{votd.arabic}</p>
            <p className="v2-en" style={{ textAlign: "left", margin: "12px 0 0" }}>{votd.english}</p>
            <p className="v2-muted" style={{ marginTop: 8 }}>{surahName(votd.surahNum)} {votd.verseKey}</p>
            {openReflect && (
              <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="v2-btn ghost" onClick={() => openReflect({ surahNum: votd.surahNum, start: votd.ayahNum, end: votd.ayahNum })}>Reflect on this</button>
                <button className="v2-btn ghost" onClick={() => openInRead?.(votd.surahNum, votd.ayahNum)}>Open in Read</button>
              </div>
            )}
          </section>
        )}

        {/* This week, one line → Insights */}
        {stats && (
          <button type="button" className="v2-panel v2-week" onClick={onInsights}>
            <span className="v2-eyebrow">Last 7 days</span>
            <span className="v2-week-line">
              {stats.r.weekAyahs} ayahs · {stats.r.weekMinutes} min · {stats.r.current}-day reading streak
              {stats.j.current > 0 ? ` · ${stats.j.current}-day reflection streak` : ""}
            </span>
            <span className="v2-link"><IcChart /> See insights</span>
          </button>
        )}

        {data && data.reflections.length === 0 && data.log.length === 0 && (
          <section className="v2-panel" style={{ textAlign: "center" }}>
            <h2 className="v2-h2" style={{ fontSize: 18 }}>Your numbers start here.</h2>
            <p className="v2-muted" style={{ marginTop: 8 }}>Read a few ayahs and write a reflection. Your progress, streaks and past notes will show up on this page.</p>
          </section>
        )}
      </div>
    </div>
  );
}
