// ── Stats shared by Home, Journal and Insights ───────────────────────────────
// One place for streaks and counts so every screen shows the same number.
// Days are always LOCAL calendar days (never toISOString, which is UTC).
import { SURAHS } from "./data";

export const DAY = 86400000;
export const TOTAL_AYAHS = 6236;

/** Local calendar day as YYYY-MM-DD */
export function dayKey(input = Date.now()) {
  const d = input instanceof Date ? input : new Date(toMs(input));
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Milliseconds from a number, a numeric string or an ISO string (old records). */
export function toMs(v) {
  if (typeof v === "number") return v;
  if (typeof v === "string" && /^\d+$/.test(v)) return Number(v);
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
}

const keyToDate = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = keyToDate(k); d.setDate(d.getDate() + n); return dayKey(d); };

/**
 * Current and longest run of consecutive local days in `days` (a Set of
 * YYYY-MM-DD). The current streak stays alive until a full day is missed.
 */
export function streaks(days, today = dayKey()) {
  let current = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) { current++; cursor = addDays(cursor, -1); }
  let longest = 0, run = 0, prev = null;
  for (const k of [...days].sort()) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = k;
  }
  return { current, longest };
}

// Ordinal of each surah's first ayah minus one (Al-Fatihah = 0)
export const SURAH_OFFSET = (() => { const m = {}; let run = 0; for (const [n, , c] of SURAHS) { m[n] = run; run += c; } return m; })();
export const surahName = (n) => SURAHS.find((s) => s[0] === Number(n))?.[1] ?? `Surah ${n}`;
export const ayahCount = (n) => SURAHS.find((s) => s[0] === Number(n))?.[2] ?? 0;

/** Top-level reflections only (follow-ups live under their parent). */
export const isTopLevel = (e) => !e.parentId;

/** Journal numbers: reflections, streaks, surahs, themes, weeks. */
export function journalStats(reflections, favorites = [], now = Date.now()) {
  const days = new Set(reflections.map((e) => dayKey(e.createdAt)));
  const { current, longest } = streaks(days, dayKey(now));

  // Last 12 weeks (Sunday start), oldest first
  const start = keyToDate(dayKey(now));
  start.setDate(start.getDate() - start.getDay());
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const s = new Date(start); s.setDate(s.getDate() - (11 - i) * 7);
    return { start: s, refl: 0, fav: 0 };
  });
  // 11 = this week, 10 = last week, …; DST-safe by rounding to whole days
  const bucket = (ms) => {
    const days = Math.round((start - keyToDate(dayKey(ms))) / DAY);
    return days <= 0 ? 11 : 11 - Math.ceil(days / 7);
  };
  for (const e of reflections) { const i = bucket(toMs(e.createdAt)); if (i >= 0 && i < 12) weeks[i].refl++; }
  for (const f of favorites) { const i = bucket(toMs(f.createdAt)); if (i >= 0 && i < 12) weeks[i].fav++; }

  const bySurah = {};
  for (const e of reflections) { const n = Number(e.surahNumber); if (n) bySurah[n] = (bySurah[n] || 0) + 1; }
  const topSurahs = Object.entries(bySurah).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([n, c]) => ({ n: Number(n), name: surahName(n), c }));

  const tagCounts = {};
  for (const e of reflections) for (const t of e.tags || []) tagCounts[t] = (tagCounts[t] || 0) + 1;
  const tags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);

  const latest = reflections.slice().sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))[0] ?? null;

  return {
    reflections: reflections.length,
    favorites: favorites.length,
    surahs: Object.keys(bySurah).length,
    current, longest, weeks, topSurahs, tags, latest,
  };
}

/** Reading numbers from the readingLog store. */
export function readingStats(log, now = Date.now()) {
  const today = dayKey(now);
  const unique = new Set(log.map((r) => r.verseKey));
  const days = new Set(log.map((r) => r.date));
  const { current, longest } = streaks(days, today);

  const perDay = {};
  const msPerDay = {};
  for (const r of log) {
    perDay[r.date] = (perDay[r.date] || 0) + 1;
    msPerDay[r.date] = (msPerDay[r.date] || 0) + (r.dwellMs || 0);
  }
  // Last 30 days, oldest first
  const last30 = Array.from({ length: 30 }, (_, i) => {
    const k = addDays(today, i - 29);
    return { date: k, ayahs: perDay[k] || 0, ms: msPerDay[k] || 0 };
  });
  const weekKeys = new Set(Array.from({ length: 7 }, (_, i) => addDays(today, -i)));
  let weekAyahs = 0, weekMs = 0;
  for (const k of weekKeys) { weekAyahs += perDay[k] || 0; weekMs += msPerDay[k] || 0; }

  // Coverage per surah: unique ayahs read / ayahs in surah
  const readPerSurah = {};
  for (const vk of unique) { const s = Number(vk.split(":")[0]); readPerSurah[s] = (readPerSurah[s] || 0) + 1; }
  const coverage = SURAHS.map(([n, name, count]) => ({ n, name, count, read: readPerSurah[n] || 0, pct: (readPerSurah[n] || 0) / count }));

  return {
    uniqueAyahs: unique.size,
    pct: (unique.size / TOTAL_AYAHS) * 100,
    today: perDay[today] || 0,
    current, longest, last30, weekAyahs, weekMinutes: Math.round(weekMs / 60000), coverage,
    readSet: unique,
  };
}

/** Reflections per 100 ayahs read. */
export function reflectionRate(reflectionCount, uniqueAyahs) {
  if (!uniqueAyahs) return 0;
  return Math.round((reflectionCount / uniqueAyahs) * 1000) / 10;
}
