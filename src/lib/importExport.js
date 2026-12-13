// ── Export / import (pure parts) ─────────────────────────────────────────────
// v2 export: { app, version: 2, exportedAt, reflections, favorites, readingLog }
// Import accepts that, or a v1 array of reflections (favorites inside), or CSV.
import { migrateRecord } from "./migrate";
import { mergeLogRows } from "./readingLog";
import { toMs } from "./stats";

export const EXPORT_VERSION = 2;

// Older exports stored numbers as strings, verse arrays as Python-style
// strings and tags as "[]" text. Normalise all of it.
export function parseLoose(v, fallback) {
  if (Array.isArray(v)) return v;
  if (typeof v !== "string" || !v.trim()) return fallback;
  try { return JSON.parse(v); } catch { /* not JSON */ }
  try {
    return JSON.parse(v.replace(/'/g, '"').replace(/\bNone\b/g, "null").replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false"));
  } catch { /* still not parseable */ }
  // Last resort: pull text values out of [{'number': n, 'text': '...'}]
  const out = [...v.matchAll(/'number':\s*(\d+),\s*'text':\s*(['"])([\s\S]*?)\2\s*}/g)].map((m) => ({ number: Number(m[1]), text: m[3] }));
  return out.length ? out : fallback;
}

export function normalizeRecord(r) {
  if (!r || !r.reflection || !r.surahName) return null;
  const { id, ...rest } = r;
  let tags = parseLoose(r.tags, []);
  if (!Array.isArray(tags)) tags = String(r.tags || "").split(/[;|]/).map((t) => t.trim());
  return {
    ...rest,
    surahNumber: Number(r.surahNumber),
    startAyah: Number(r.startAyah),
    endAyah: Number(r.endAyah || r.startAyah),
    arabic: parseLoose(r.arabic, []),
    english: parseLoose(r.english, []),
    tags: tags.filter(Boolean),
    createdAt: toMs(r.createdAt) || Date.now(),
    ...(r.updatedAt ? { updatedAt: toMs(r.updatedAt) } : {}),
    ...(r.parentId != null && r.parentId !== "" ? { parentId: Number(r.parentId) } : {}),
    ...(id != null && id !== "" ? { _srcId: Number(id) } : {}),
  };
}

/** Parse an export file's text into v2 collections. Throws on bad JSON. */
export function parseImport(text, kind = "json") {
  if (kind === "csv") {
    const reflections = parseCSV(text).map(normalizeRecord).filter(Boolean)
      .map((r) => migrateRecord(r).reflection).filter(Boolean);
    return { reflections, favorites: [], readingLog: [] };
  }
  const data = JSON.parse(text);
  const raw = Array.isArray(data) ? data : data?.reflections;
  if (!Array.isArray(raw)) throw new Error("Invalid format");
  const reflections = [];
  const favorites = Array.isArray(data?.favorites) ? data.favorites.filter((f) => f?.verseKey) : [];
  for (const r of raw) {
    const clean = normalizeRecord(r);
    if (!clean) continue;
    const { reflection, favorite } = migrateRecord(clean);
    if (reflection) reflections.push(reflection);
    if (favorite) favorites.push(favorite);
  }
  const readingLog = Array.isArray(data?.readingLog) ? data.readingLog.filter((x) => x?.id && x?.verseKey) : [];
  return { reflections, favorites, readingLog };
}

/** Key that identifies the same reflection across exports. */
export const reflectionKey = (e) => `${toMs(e.createdAt)}|${Number(e.surahNumber)}|${Number(e.startAyah)}|${Number(e.endAyah)}`;

/**
 * Plan an import against what is stored. Newer `updatedAt` wins; otherwise
 * tags are unioned. Returns { add, update, favorites, readingLog, idMap }.
 * `add` rows keep `_srcId` and `parentId` from the file; `idMap` maps file ids
 * of matched rows to stored ids so follow-ups can be re-linked on write.
 */
export function planImport(existing, incoming) {
  const byKey = new Map(existing.reflections.map((e) => [reflectionKey(e), e]));
  const add = [], update = [];
  const idMap = new Map();
  for (const r of incoming.reflections) {
    const { id: _id, ...clean } = r;
    const match = byKey.get(reflectionKey(clean));
    if (!match) { add.push(clean); continue; }
    if (clean._srcId != null) idMap.set(clean._srcId, match.id);
    delete clean._srcId;
    if ((clean.updatedAt || 0) > (match.updatedAt || 0)) {
      const { parentId: _p, ...fields } = clean;
      update.push({ ...match, ...fields, id: match.id });
      continue;
    }
    const tags = [...new Set([...(match.tags || []), ...(clean.tags || [])])];
    if (tags.length !== (match.tags || []).length) update.push({ ...match, tags });
  }
  const haveFav = new Set(existing.favorites.map((f) => f.verseKey));
  const favorites = [];
  for (const f of incoming.favorites) if (!haveFav.has(f.verseKey)) { haveFav.add(f.verseKey); favorites.push(f); }

  const logById = new Map(existing.readingLog.map((x) => [x.id, x]));
  const readingLog = [];
  for (const row of incoming.readingLog) {
    const merged = mergeLogRows(logById.get(row.id), row);
    if (merged !== logById.get(row.id)) readingLog.push(merged);
  }
  return { add, update, favorites, readingLog, idMap };
}

export function buildExport({ reflections, favorites, readingLog }, now = Date.now()) {
  return { app: "quran-reflect", version: EXPORT_VERSION, exportedAt: now, reflections, favorites, readingLog };
}

// ── CSV ──────────────────────────────────────────────────────────────────────
const CSV_COLS = ["createdAt", "updatedAt", "surahNumber", "surahName", "startAyah", "endAyah", "type", "tags", "parentId", "reflection"];
const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export function toCSV(reflections) {
  const rows = reflections.map((e) => CSV_COLS.map((c) => {
    if (c === "tags") return esc((e.tags || []).join("; "));
    if (c === "createdAt" || c === "updatedAt") return esc(e[c] ? new Date(e[c]).toISOString() : "");
    return esc(e[c]);
  }).join(","));
  return [CSV_COLS.join(","), ...rows].join("\n");
}

/** RFC 4180-ish parser: quoted fields, doubled quotes, newlines inside quotes. */
export function parseCSV(text) {
  const rows = [];
  let row = [], cur = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); rows.push(row); row = []; cur = "";
    } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!header) return [];
  const keys = header.map((h) => h.trim());
  return body.map((r) => {
    const o = Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ""]));
    o.tags = (o.tags || "").split(/;\s*/).map((t) => t.trim()).filter(Boolean);
    if (!o.parentId) delete o.parentId; else o.parentId = Number(o.parentId);
    if (!o.updatedAt) delete o.updatedAt;
    if (!o.type) delete o.type;
    return o;
  });
}
