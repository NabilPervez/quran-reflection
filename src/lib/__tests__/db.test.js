import { describe, it, expect, beforeEach } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { openDB, closeDB, dbGetAll, favGetAll, dbAdd, logRead, logGetAll, applyImport, dbDeleteWithFollowUps, draftPut, draftGet, dbClear } from "../db";
import { planImport, parseImport } from "../importExport";

function seedV1(rows) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("QuranReflectDB", 1);
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore("reflections", { keyPath: "id", autoIncrement: true });
      s.createIndex("createdAt", "createdAt", { unique: false });
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("reflections", "readwrite");
      for (const r of rows) tx.objectStore("reflections").add(r);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  });
}

beforeEach(async () => {
  await closeDB();
  globalThis.indexedDB = new IDBFactory();
});

describe("IndexedDB v1 → v2 upgrade", () => {
  it("moves favorites out, keeps reflections, converts types and dates", async () => {
    await seedV1([
      { createdAt: "2026-11-01T10:00:00.000Z", surahNumber: 2, surahName: "Al-Baqarah", startAyah: 255, endAyah: 255, arabic: [{ number: 255, text: "ar" }], english: [], reflection: "Note", tags: ["Reminder", "Gratitude"] },
      { createdAt: 1762000000000, surahNumber: 1, surahName: "Al-Fatihah", startAyah: 5, endAyah: 5, arabic: [{ number: 5, text: "f" }], english: [], reflection: "Favorited Ayah", tags: ["Favorite"] },
      { createdAt: 1762000000001, surahNumber: 94, surahName: "Ash-Sharh", startAyah: 5, endAyah: 6, arabic: [], english: [], reflection: "Both", tags: ["Favorite"] },
    ]);
    await openDB();
    const refl = await dbGetAll();
    expect(refl.map((r) => r.reflection).sort()).toEqual(["Both", "Note"]);
    const note = refl.find((r) => r.reflection === "Note");
    expect(note).toMatchObject({ type: "reminder", tags: ["Gratitude"], createdAt: Date.parse("2026-11-01T10:00:00.000Z") });
    expect(refl.find((r) => r.reflection === "Both").tags).toEqual([]);
    const favs = await favGetAll();
    expect(favs.map((f) => f.verseKey).sort()).toEqual(["1:5", "94:5"]);
  });
});

describe("v2 stores", () => {
  it("logs a read only after it counts, and merges views per day", async () => {
    const at = new Date(2026, 11, 13, 9).getTime();
    expect(await logRead({ verseKey: "2:1", dwellMs: 2000, at })).toBeNull();
    await logRead({ verseKey: "2:1", dwellMs: 5000, at });
    await logRead({ verseKey: "2:1", dwellMs: 999999, at: at + 1000 });
    await logRead({ verseKey: "2:1", tafsir: true, newView: false, at: at + 2000 });
    const rows = await logGetAll();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "2026-12-13|2:1", views: 2, dwellMs: 125000, tafsir: true });
    // the rest of a counted view (under 4 s) still adds time, without a new view
    await logRead({ verseKey: "2:1", dwellMs: 1500, newView: false, at: at + 3000 });
    expect((await logGetAll())[0]).toMatchObject({ views: 2, dwellMs: 126500 });
    // but a stray piece for an ayah never counted writes nothing
    expect(await logRead({ verseKey: "2:2", dwellMs: 1500, newView: false, at })).toBeNull();
  });

  it("imports a v1 export with follow-ups re-linked, then deletes a thread", async () => {
    const file = [
      { id: 10, createdAt: 100, surahNumber: 2, surahName: "Al-Baqarah", startAyah: 1, endAyah: 1, reflection: "Parent", tags: [] },
      { id: 11, createdAt: 200, surahNumber: 2, surahName: "Al-Baqarah", startAyah: 1, endAyah: 1, reflection: "Child", tags: [], parentId: 10 },
    ];
    await dbAdd({ createdAt: 1, surahNumber: 3, surahName: "x", startAyah: 1, endAyah: 1, reflection: "Existing" });
    const plan = planImport({ reflections: await dbGetAll(), favorites: [], readingLog: [] }, parseImport(JSON.stringify(file)));
    await applyImport(plan);
    const rows = await dbGetAll();
    const parent = rows.find((r) => r.reflection === "Parent");
    const child = rows.find((r) => r.reflection === "Child");
    expect(child.parentId).toBe(parent.id);
    expect(parent._srcId).toBeUndefined();
    await dbDeleteWithFollowUps(parent.id);
    expect((await dbGetAll()).map((r) => r.reflection)).toEqual(["Existing"]);
  });

  it("keeps drafts and clears every store", async () => {
    await draftPut({ key: "2:1-1", text: "half a thought" });
    expect((await draftGet("2:1-1")).text).toBe("half a thought");
    await dbClear();
    expect(await draftGet("2:1-1")).toBeUndefined();
  });
});
