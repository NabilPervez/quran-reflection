// ── Revisit: which past note comes back today (pure) ─────────────────────────
// Spaced schedule: a note resurfaces 1, 7, 30, 90 and 365 days after it was
// written. If none is due, pick one older than 3 days, rotating by date.
import { dayKey, toMs } from "./stats";

export const SCHEDULE = [1, 7, 30, 90, 365];

const daysBetween = (fromMs, toKey) => {
  const [y, m, d] = toKey.split("-").map(Number);
  const [y2, m2, d2] = dayKey(fromMs).split("-").map(Number);
  return Math.round((new Date(y, m - 1, d) - new Date(y2, m2 - 1, d2)) / 86400000);
};

/**
 * entries: top-level reflections. Returns { entry, age, due } or null.
 * `due` = true when today is one of the scheduled days for it.
 */
export function pickRevisit(entries, today = dayKey(), skipIds = []) {
  const pool = entries.filter((e) => !e.parentId && !skipIds.includes(e.id));
  const aged = pool.map((e) => ({ entry: e, age: daysBetween(toMs(e.createdAt), today) }));
  const due = aged.filter((x) => SCHEDULE.includes(x.age)).sort((a, b) => b.age - a.age);
  if (due.length) return { ...due[0], due: true };
  const older = aged.filter((x) => x.age > 3).sort((a, b) => toMs(a.entry.createdAt) - toMs(b.entry.createdAt));
  if (!older.length) return null;
  const [y, m, d] = today.split("-").map(Number);
  const seed = Math.floor(new Date(y, m - 1, d).getTime() / 86400000);
  return { ...older[seed % older.length], due: false };
}

export function ageLabel(age) {
  if (age <= 0) return "today";
  if (age === 1) return "yesterday";
  if (age < 14) return `${age} days ago`;
  if (age < 60) return `${Math.round(age / 7)} weeks ago`;
  if (age < 365) return `${Math.round(age / 30)} months ago`;
  const y = Math.round(age / 365);
  return y === 1 ? "a year ago" : `${y} years ago`;
}

/** This week's review (Sunday → today), for Fridays on Home and on Insights. */
export function weeklyReview(reflections, log, now = Date.now()) {
  const today = new Date(now);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay()).getTime();
  const notes = reflections.filter((r) => toMs(r.createdAt) >= start);
  const ayahs = log.filter((r) => { const [y, m, d] = r.date.split("-").map(Number); return new Date(y, m - 1, d).getTime() >= start; });
  const tagCount = {};
  for (const n of notes) for (const t of n.tags || []) tagCount[t] = (tagCount[t] || 0) + 1;
  const topTags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  // One note to act on: newest lesson or reminder this week, else newest note
  const act = notes.filter((n) => n.type === "lesson" || n.type === "reminder").sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))[0]
    ?? notes.slice().sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))[0] ?? null;
  return { notes: notes.length, ayahs: ayahs.length, topTags, act };
}
