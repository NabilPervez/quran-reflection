import { describe, it, expect } from "vitest";
import { migrateRecord } from "../migrate";

const base = { id: 4, surahNumber: 2, surahName: "Al-Baqarah", startAyah: 255, endAyah: 255, arabic: [{ number: 255, text: "ar" }], english: [{ number: 255, text: "en" }] };

describe("migrateRecord", () => {
  it("turns a favorite-only record into just a favorite", () => {
    const { reflection, favorite } = migrateRecord({ ...base, reflection: "Favorited Ayah", tags: ["Favorite"], createdAt: 1700000000000 });
    expect(reflection).toBeNull();
    expect(favorite).toEqual({ verseKey: "2:255", surahNumber: 2, surahName: "Al-Baqarah", ayah: 255, arabic: "ar", english: "en", createdAt: 1700000000000 });
  });
  it("keeps a real reflection that was also favorited, minus the tag", () => {
    const { reflection, favorite } = migrateRecord({ ...base, reflection: "My note", tags: ["Favorite", "Gratitude"], createdAt: 1700000000000 });
    expect(favorite.verseKey).toBe("2:255");
    expect(reflection.tags).toEqual(["Gratitude"]);
    expect(reflection.reflection).toBe("My note");
    expect(reflection.id).toBe(4);
  });
  it("moves legacy Dua/Lesson/Reminder/Reflection tags into type", () => {
    expect(migrateRecord({ ...base, reflection: "x", tags: ["Dua", "Trials & Patience"] }).reflection).toMatchObject({ type: "dua", tags: ["Trials & Patience"] });
    expect(migrateRecord({ ...base, reflection: "x", tags: ["Reflection"] }).reflection).toMatchObject({ type: "reflection", tags: [] });
    expect(migrateRecord({ ...base, reflection: "x", tags: [] }).reflection.type).toBe("reflection");
  });
  it("converts ISO createdAt to milliseconds and fills updatedAt", () => {
    const { reflection } = migrateRecord({ ...base, reflection: "x", createdAt: "2026-11-05T10:00:00.000Z" });
    expect(reflection.createdAt).toBe(Date.parse("2026-11-05T10:00:00.000Z"));
    expect(reflection.updatedAt).toBe(reflection.createdAt);
  });
  it("keeps a v2 record unchanged in meaning", () => {
    const v2 = { ...base, reflection: "x", tags: ["Gratitude"], type: "lesson", createdAt: 5, updatedAt: 9, parentId: 1 };
    expect(migrateRecord(v2).reflection).toMatchObject({ type: "lesson", createdAt: 5, updatedAt: 9, parentId: 1, tags: ["Gratitude"] });
  });
});
