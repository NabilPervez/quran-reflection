// D4 — share text with the native sheet, clipboard as fallback
import { toMs } from "./stats";

const APP_URL = "https://quran-reflection.netlify.app/";

export function verseRef(e) {
  return `${e.surahName} ${e.surahNumber}:${e.startAyah}${Number(e.startAyah) !== Number(e.endAyah) ? `–${e.endAyah}` : ""}`;
}

export function reflectionText(entry, { withVerse = true } = {}) {
  const date = new Date(toMs(entry.createdAt)).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  const parts = [verseRef(entry)];
  if (withVerse) {
    const ar = entry.arabic?.map((a) => a.text).join(" ") ?? "";
    const en = entry.english?.map((a) => (entry.english.length > 1 ? `[${a.number}] ` : "") + a.text).join("\n") ?? "";
    if (ar) parts.push(ar);
    if (en) parts.push(en);
  }
  parts.push(`— My reflection (${date}):\n${entry.reflection}`);
  return parts.join("\n\n");
}

export async function shareText(title, text, showToast) {
  const full = `${text}\n\n✦ Quran Reflections\n${APP_URL}`;
  if (navigator.share) {
    try { await navigator.share({ title, text: full }); } catch { /* cancelled */ }
    return;
  }
  await copyText(full, showToast);
}

export async function copyText(text, showToast) {
  try { await navigator.clipboard.writeText(text); showToast?.("Copied"); }
  catch { showToast?.("Couldn't copy on this device", "error"); }
}
