import { describe, it, expect } from "vitest";
import { parseImport, planImport, toCSV, parseCSV, buildExport } from "../importExport";

const v1 = [
  { id: 1, createdAt: "2026-11-01T10:00:00.000Z", surahNumber: "2", surahName: "Al-Baqarah", startAyah: "255", endAyah: "255", arabic: "[{'number': 255, 'text': 'ar'}]", english: [], reflection: "Note A", tags: "['Gratitude', 'Lesson']" },
  { id: 2, createdAt: 1762000000000, surahNumber: 1, surahName: "Al-Fatihah", startAyah: 5, endAyah: 5, arabic: [], english: [], reflection: "Favorited Ayah", tags: ["Favorite"] },
];

describe("parseImport", () => {
  it("reads a v1 array: favorites split out, legacy tags become type", () => {
    const out = parseImport(JSON.stringify(v1));
    expect(out.reflections).toHaveLength(1);
    expect(out.reflections[0]).toMatchObject({ surahNumber: 2, type: "lesson", tags: ["Gratitude"], _srcId: 1 });
    expect(out.reflections[0].arabic).toEqual([{ number: 255, text: "ar" }]);
    expect(out.favorites.map((f) => f.verseKey)).toEqual(["1:5"]);
  });
  it("reads a v2 export", () => {
    const file = buildExport({ reflections: [{ id: 7, createdAt: 10, updatedAt: 10, surahNumber: 3, surahName: "Ali 'Imran", startAyah: 1, endAyah: 2, reflection: "r", tags: [], type: "dua" }], favorites: [{ verseKey: "3:8", createdAt: 1 }], readingLog: [{ id: "2026-12-13|3:8", verseKey: "3:8", date: "2026-12-13", dwellMs: 5000, views: 1, firstAt: 1, lastAt: 2 }] }, 99);
    const out = parseImport(JSON.stringify(file));
    expect(out.reflections[0]).toMatchObject({ type: "dua", _srcId: 7 });
    expect(out.favorites).toHaveLength(1);
    expect(out.readingLog).toHaveLength(1);
  });
  it("rejects a file that is neither", () => {
    expect(() => parseImport(JSON.stringify({ hello: 1 }))).toThrow();
  });
});

describe("planImport", () => {
  const stored = { id: 50, createdAt: 10, updatedAt: 20, surahNumber: 2, surahName: "x", startAyah: 1, endAyah: 1, reflection: "old", tags: ["A"], type: "reflection" };
  const existing = { reflections: [stored], favorites: [{ verseKey: "1:1" }], readingLog: [] };

  it("newer updatedAt wins over the stored text", () => {
    const plan = planImport(existing, { reflections: [{ ...stored, id: 3, _srcId: 3, updatedAt: 30, reflection: "new" }], favorites: [], readingLog: [] });
    expect(plan.update).toEqual([expect.objectContaining({ id: 50, reflection: "new", updatedAt: 30 })]);
    expect(plan.idMap.get(3)).toBe(50);
  });
  it("older copies only add missing tags", () => {
    const plan = planImport(existing, { reflections: [{ ...stored, updatedAt: 5, reflection: "stale", tags: ["B"] }], favorites: [], readingLog: [] });
    expect(plan.update).toEqual([expect.objectContaining({ reflection: "old", tags: ["A", "B"] })]);
  });
  it("adds new rows and skips favorites already stored", () => {
    const plan = planImport(existing, { reflections: [{ ...stored, createdAt: 11 }], favorites: [{ verseKey: "1:1" }, { verseKey: "2:2" }], readingLog: [] });
    expect(plan.add).toHaveLength(1);
    expect(plan.favorites.map((f) => f.verseKey)).toEqual(["2:2"]);
  });
});

describe("CSV", () => {
  it("round-trips quotes, commas, newlines and tags", () => {
    const rows = [{ createdAt: Date.parse("2026-12-01T00:00:00Z"), updatedAt: Date.parse("2026-12-02T00:00:00Z"), surahNumber: 2, surahName: "Al-Baqarah", startAyah: 1, endAyah: 3, type: "question", tags: ["Questions", "Signs & Science"], reflection: 'He said, "patience"\nand then, more' }];
    const back = parseCSV(toCSV(rows));
    expect(back[0]).toMatchObject({ surahName: "Al-Baqarah", type: "question", tags: ["Questions", "Signs & Science"], reflection: 'He said, "patience"\nand then, more' });
    const out = parseImport(toCSV(rows), "csv");
    expect(out.reflections[0]).toMatchObject({ surahNumber: 2, endAyah: 3, type: "question", createdAt: rows[0].createdAt, updatedAt: rows[0].updatedAt });
  });
});
