// ── v1 → v2 record migration (pure, shared by the DB upgrade and import) ─────
import { toMs } from "./stats";

export const NOTE_TYPES = [
  { value: "reflection", label: "Reflection" },
  { value: "dua", label: "Dua" },
  { value: "lesson", label: "Lesson" },
  { value: "reminder", label: "Reminder" },
  { value: "question", label: "Question" },
];
export const typeLabel = (t) => NOTE_TYPES.find((x) => x.value === t)?.label ?? "Reflection";

// Old free tags that became note types in v2
const LEGACY_TYPE_TAGS = { Dua: "dua", Lesson: "lesson", Reminder: "reminder", Reflection: "reflection" };
export const FAVORITE_PLACEHOLDER = "Favorited Ayah";

/**
 * Turn one v1 `reflections` record into v2 shape.
 * Returns { reflection, favorite } — either may be null:
 *  - a favorite-only record (text "Favorited Ayah") becomes just a favorite;
 *  - a real reflection tagged Favorite becomes both;
 *  - legacy Dua/Lesson/Reminder/Reflection tags become `type`;
 *  - createdAt becomes milliseconds and updatedAt is filled in.
 */
export function migrateRecord(rec) {
  if (!rec || typeof rec !== "object") return { reflection: null, favorite: null };
  const tags = Array.isArray(rec.tags) ? rec.tags.filter(Boolean) : [];
  const createdAt = toMs(rec.createdAt) || Date.now();
  const surahNumber = Number(rec.surahNumber);
  const startAyah = Number(rec.startAyah);

  let favorite = null;
  if (tags.includes("Favorite") && surahNumber && startAyah) {
    favorite = {
      verseKey: `${surahNumber}:${startAyah}`,
      surahNumber,
      surahName: rec.surahName ?? "",
      ayah: startAyah,
      arabic: rec.arabic?.[0]?.text ?? "",
      english: rec.english?.[0]?.text ?? "",
      createdAt,
    };
  }

  const isPlaceholder = rec.reflection === FAVORITE_PLACEHOLDER;
  if (isPlaceholder && favorite) return { reflection: null, favorite };

  let type = rec.type && NOTE_TYPES.some((t) => t.value === rec.type) ? rec.type : null;
  const keptTags = [];
  for (const t of tags) {
    if (t === "Favorite") continue;
    if (LEGACY_TYPE_TAGS[t]) { type = type ?? LEGACY_TYPE_TAGS[t]; continue; }
    keptTags.push(t);
  }

  const reflection = {
    ...rec,
    surahNumber: surahNumber || rec.surahNumber,
    startAyah: startAyah || rec.startAyah,
    endAyah: Number(rec.endAyah ?? rec.startAyah) || startAyah,
    tags: [...new Set(keptTags)],
    type: type ?? "reflection",
    createdAt,
    updatedAt: toMs(rec.updatedAt) || createdAt,
  };
  return { reflection, favorite };
}
