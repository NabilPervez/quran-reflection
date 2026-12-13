// ── Reading log rules (pure) ─────────────────────────────────────────────────
// One row per ayah per local day. An ayah counts as read after COUNT_MS on
// screen with the page visible, or when its recitation plays to the end.
import { dayKey } from "./stats";

export const COUNT_MS = 4000;     // seconds on screen before an ayah counts
export const CAP_MS = 120000;     // one view adds at most 2 minutes

export const logId = (date, verseKey) => `${date}|${verseKey}`;

/** Should this view be written? */
export function counts({ dwellMs = 0, listened = false }) {
  return listened || dwellMs >= COUNT_MS;
}

/**
 * Merge one view into the day's row (or start one).
 * view: { verseKey, at, dwellMs?, listened?, tafsir?, reflected?, newView? }
 */
export function mergeRead(existing, view) {
  const at = view.at ?? Date.now();
  const date = dayKey(at);
  const [s, a] = view.verseKey.split(":").map(Number);
  const base = existing ?? {
    id: logId(date, view.verseKey), date, verseKey: view.verseKey, surah: s, ayah: a,
    firstAt: at, lastAt: at, dwellMs: 0, views: 0, listened: false, tafsir: false, reflected: false,
  };
  return {
    ...base,
    lastAt: Math.max(base.lastAt, at),
    firstAt: Math.min(base.firstAt, at),
    dwellMs: base.dwellMs + Math.min(CAP_MS, Math.max(0, view.dwellMs || 0)),
    views: base.views + (view.newView === false ? 0 : 1),
    listened: base.listened || !!view.listened,
    tafsir: base.tafsir || !!view.tafsir,
    reflected: base.reflected || !!view.reflected,
  };
}

/** Combine the same day/ayah row from two exports. */
export function mergeLogRows(a, b) {
  if (!a) return b;
  if (!b) return a;
  return {
    ...a,
    firstAt: Math.min(a.firstAt, b.firstAt),
    lastAt: Math.max(a.lastAt, b.lastAt),
    dwellMs: Math.max(a.dwellMs, b.dwellMs),
    views: Math.max(a.views, b.views),
    listened: a.listened || b.listened,
    tafsir: a.tafsir || b.tafsir,
    reflected: a.reflected || b.reflected,
  };
}
