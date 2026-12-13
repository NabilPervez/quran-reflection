// ── IndexedDB (S1, v2) ───────────────────────────────────────────────────────
// v1: one `reflections` store (favorites were fake reflections).
// v2 (2026-12-13): reflections · favorites · readingLog · drafts.
// The upgrade migrates v1 rows in place with migrateRecord (tested).
import { migrateRecord } from "./migrate";
import { mergeRead, counts, logId } from "./readingLog";
import { dayKey } from "./stats";

const DB_NAME = "QuranReflectDB";
export const DB_VERSION = 2;
const R = "reflections", F = "favorites", L = "readingLog", D = "drafts";

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      const tx = req.transaction;
      if (!db.objectStoreNames.contains(R)) {
        const store = db.createObjectStore(R, { keyPath: "id", autoIncrement: true });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(F)) db.createObjectStore(F, { keyPath: "verseKey" });
      if (!db.objectStoreNames.contains(L)) db.createObjectStore(L, { keyPath: "id" }).createIndex("date", "date", { unique: false });
      if (!db.objectStoreNames.contains(D)) db.createObjectStore(D, { keyPath: "key" });

      if (e.oldVersion >= 1 && e.oldVersion < 2) {
        const favs = tx.objectStore(F);
        tx.objectStore(R).openCursor().onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (!cursor) return;
          // Never let one odd row abort the upgrade: leave it as it was
          try {
            const { reflection, favorite } = migrateRecord(cursor.value);
            if (favorite) favs.put(favorite);
            if (reflection) cursor.update(reflection); else if (favorite) cursor.delete();
          } catch { /* keep the original row */ }
          cursor.continue();
        };
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => { dbPromise = null; reject(req.error); };
    req.onblocked = () => { /* another tab holds v1 open; it closes on versionchange */ };
  });
  return dbPromise;
}

/** Close and forget the connection (tests). */
export async function closeDB() {
  if (!dbPromise) return;
  const db = await dbPromise.catch(() => null);
  db?.close();
  dbPromise = null;
}

async function run(store, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    let result;
    const out = fn(tx.objectStore(store), (v) => { result = v; });
    if (out && "onsuccess" in out) out.onsuccess = () => { result = out.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const all = (store) => run(store, "readonly", (s) => s.getAll());

// ── Reflections ──────────────────────────────────────────────────────────────
/** Newest first. */
export async function dbGetAll() {
  const rows = await all(R);
  return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
export function dbAdd(record) {
  const now = Date.now();
  return run(R, "readwrite", (s) => s.add({ type: "reflection", tags: [], ...record, createdAt: record.createdAt ?? now, updatedAt: record.updatedAt ?? now }));
}
export function dbUpdate(record, { touch = true } = {}) {
  return run(R, "readwrite", (s) => s.put(touch ? { ...record, updatedAt: Date.now() } : record));
}
export function dbDelete(id) {
  return run(R, "readwrite", (s) => s.delete(id));
}
/** Delete a reflection and its follow-ups. */
export async function dbDeleteWithFollowUps(id) {
  const rows = await all(R);
  const ids = [id, ...rows.filter((r) => r.parentId === id).map((r) => r.id)];
  return run(R, "readwrite", (s) => { for (const k of ids) s.delete(k); });
}

// ── Favorites ────────────────────────────────────────────────────────────────
export async function favGetAll() {
  const rows = await all(F);
  return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
export function favPut(fav) {
  return run(F, "readwrite", (s) => s.put({ createdAt: Date.now(), ...fav }));
}
export function favDelete(verseKey) {
  return run(F, "readwrite", (s) => s.delete(verseKey));
}

// ── Reading log ──────────────────────────────────────────────────────────────
export const logGetAll = () => all(L);

/**
 * Record a view of an ayah. Writes only once the view counts (4 s on screen
 * or recitation finished); later views that day add to the same row.
 */
export async function logRead(view) {
  // A first view must count (4 s / listened); later pieces of a counted view
  // (newView: false) and tafsir/reflect marks only add to an existing row.
  if (!counts(view) && !view.tafsir && !view.reflected && view.newView !== false) return null;
  const at = view.at ?? Date.now();
  const id = logId(dayKey(at), view.verseKey);
  return run(L, "readwrite", (s, done) => {
    const get = s.get(id);
    get.onsuccess = () => {
      const existing = get.result;
      if (!existing && !counts(view)) return done(null);
      const row = mergeRead(existing, { ...view, at });
      s.put(row);
      done(row);
    };
  });
}
export function logPut(row) {
  return run(L, "readwrite", (s) => s.put(row));
}

// ── Drafts ───────────────────────────────────────────────────────────────────
export const draftGet = (key) => run(D, "readonly", (s) => s.get(key));
export const draftGetAll = () => all(D);
export const draftPut = (draft) => run(D, "readwrite", (s) => s.put({ ...draft, updatedAt: Date.now() }));
/** A new-reflection draft that starts at this ayah (any range), newest first. */
export async function draftFindNew(surah, ayah) {
  const prefix = `new:${surah}:${ayah}-`;
  const rows = (await all(D)).filter((d) => d.key.startsWith(prefix) && d.text?.trim());
  return rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0] ?? null;
}
export const draftDelete = (key) => run(D, "readwrite", (s) => s.delete(key));

// ── Import ───────────────────────────────────────────────────────────────────
/** Write a plan from planImport: parents first, then follow-ups re-linked. */
export async function applyImport(plan) {
  const map = new Map(plan.idMap ?? []);
  const strip = ({ _srcId, ...r }) => r;
  const parents = plan.add.filter((r) => r.parentId == null);
  const children = plan.add.filter((r) => r.parentId != null);
  for (const r of parents) {
    const id = await run(R, "readwrite", (s) => s.add(strip(r)));
    if (r._srcId != null) map.set(r._srcId, id);
  }
  for (const r of children) {
    const parentId = map.get(r.parentId) ?? null;
    const row = strip(r);
    if (parentId == null) delete row.parentId; else row.parentId = parentId;
    const id = await run(R, "readwrite", (s) => s.add(row));
    if (r._srcId != null) map.set(r._srcId, id);
  }
  for (const r of plan.update) await dbUpdate(r, { touch: false });
  for (const f of plan.favorites) await favPut(f);
  for (const row of plan.readingLog) await logPut(row);
  return { added: plan.add.length, updated: plan.update.length, favorites: plan.favorites.length, days: plan.readingLog.length };
}

// ── Everything ───────────────────────────────────────────────────────────────
export async function dbExportAll() {
  const [reflections, favorites, readingLog] = await Promise.all([dbGetAll(), favGetAll(), logGetAll()]);
  return { reflections, favorites, readingLog };
}

/** Wipe every store (Settings → Danger Zone). */
export async function dbClear() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([R, F, L, D], "readwrite");
    for (const s of [R, F, L, D]) tx.objectStore(s).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
