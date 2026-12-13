import { useState, useEffect, useMemo, useCallback } from "react";
import { dbGetAll, dbDeleteWithFollowUps, favGetAll, favDelete } from "../lib/db";
import { pageContainerStyle } from "../lib/styles";
import ConfirmModal from "./ConfirmModal";
import NoteCard, { Highlight } from "./NoteCard";
import { GearButton, IcPlus } from "./icons";
import { NOTE_TYPES } from "../lib/migrate";
import { SURAHS } from "../lib/data";
import { reflectionText, shareText, copyText, verseRef } from "../lib/share";

const VIEWS = [
  { id: "reflections", label: "Reflections" },
  { id: "favorites", label: "Favorites" },
  { id: "surah", label: "By surah" },
];

const matches = (e, q) => {
  if (!q) return true;
  const n = q.toLowerCase();
  return [e.reflection, e.surahName, String(e.surahNumber), `${e.surahNumber}:${e.startAyah}`, ...(e.tags || [])]
    .some((s) => String(s ?? "").toLowerCase().includes(n));
};

export default function JournalTab({ dataVersion = 0, showToast, onSettings, onNew, openReflect, openInRead }) {
  const [rows, setRows] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [view, setView] = useState(() => sessionStorage.getItem("qr_journal_view") || "reflections");
  const [q, setQ] = useState("");
  const [type, setType] = useState(null);
  const [tag, setTag] = useState(null);
  const [openSurah, setOpenSurah] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    try {
      const [r, f] = await Promise.all([dbGetAll(), favGetAll()]);
      setRows(r); setFavorites(f);
    } catch { setRows([]); setFavorites([]); }
  }, []);
  useEffect(() => { load(); }, [load, dataVersion]);
  useEffect(() => { try { sessionStorage.setItem("qr_journal_view", view); } catch { /* blocked */ } }, [view]);

  // Top-level notes with their follow-ups (oldest follow-up first)
  const threads = useMemo(() => {
    if (!rows) return [];
    const kids = {};
    for (const r of rows) if (r.parentId) (kids[r.parentId] ||= []).push(r);
    for (const k of Object.values(kids)) k.sort((a, b) => a.createdAt - b.createdAt);
    const ids = new Set(rows.map((r) => r.id));
    // A follow-up whose parent is gone shows on its own
    return rows.filter((r) => !r.parentId || !ids.has(r.parentId)).map((r) => ({ entry: r, followUps: kids[r.id] || [] }));
  }, [rows]);

  const typesPresent = useMemo(() => NOTE_TYPES.filter((t) => threads.some((x) => x.entry.type === t.value)), [threads]);
  const tagsPresent = useMemo(() => {
    const c = {};
    for (const { entry } of threads) for (const t of entry.tags || []) c[t] = (c[t] || 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [threads]);

  const filtered = threads.filter(({ entry, followUps }) =>
    (!type || entry.type === type) &&
    (!tag || (entry.tags || []).includes(tag)) &&
    (matches(entry, q) || followUps.some((f) => matches(f, q))));

  const favFiltered = favorites.filter((f) => !q || matches({ reflection: f.english, surahName: f.surahName, surahNumber: f.surahNumber, startAyah: f.ayah }, q));

  const bySurah = useMemo(() => {
    const g = {};
    for (const t of filtered) (g[t.entry.surahNumber] ||= []).push(t);
    return SURAHS.filter(([n]) => g[n]).map(([n, name]) => ({ n, name, items: g[n] }));
  }, [filtered]);

  const handleDelete = async () => {
    const t = deleteTarget;
    setDeleteTarget(null);
    if (t.kind === "fav") { await favDelete(t.item.verseKey); showToast("Removed from favorites"); }
    else { await dbDeleteWithFollowUps(t.item.id); showToast(t.item.parentId ? "Follow-up deleted" : "Reflection deleted"); }
    load();
  };

  const cardProps = {
    q,
    onOpenRead: (e) => openInRead?.(e.surahNumber, e.startAyah),
    onEdit: (e) => openReflect?.({ entry: e }),
    onFollowUp: (e) => openReflect?.({ parent: e }),
    onDelete: (e) => setDeleteTarget({ kind: "note", item: e }),
    onShare: (e) => shareText(`Reflection on ${verseRef(e)}`, reflectionText(e), showToast),
    onCopy: (e) => copyText(`${verseRef(e)}\n\n${e.reflection}`, showToast),
  };

  const total = threads.length;
  const empty = rows && total === 0 && favorites.length === 0;

  return (
    <div style={pageContainerStyle}>
      <div className="v2-head">
        <div>
          <p className="v2-eyebrow">Journal</p>
          <h1 className="v2-h1">Your reflections.</h1>
          {rows && <p className="v2-muted" style={{ marginTop: 6 }}>{total} reflection{total === 1 ? "" : "s"} · {favorites.length} favorite{favorites.length === 1 ? "" : "s"}</p>}
        </div>
        <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
          {onNew && <button type="button" className="v2-icon-btn" id="journal-new" onClick={onNew} aria-label="New reflection" title="New reflection"><IcPlus /></button>}
          {onSettings && <GearButton onClick={onSettings} />}
        </div>
      </div>

      {!rows && <p className="v2-muted">Loading…</p>}

      {empty && (
        <section className="v2-panel" style={{ textAlign: "center" }}>
          <h2 className="v2-h2" style={{ fontSize: 18 }}>No reflections yet.</h2>
          <p className="v2-muted" style={{ marginTop: 8 }}>Tap Reflect under any ayah in Read, or start one here.</p>
          {onNew && <div style={{ marginTop: 16 }}><button className="v2-btn" onClick={onNew}>New reflection</button></div>}
        </section>
      )}

      {rows && !empty && (
        <>
          <div className="v2-seg wide" role="tablist" aria-label="Journal view">
            {VIEWS.map((v) => (
              <button key={v.id} role="tab" aria-selected={view === v.id} aria-pressed={view === v.id} onClick={() => setView(v.id)}>
                {v.label}{v.id === "favorites" ? ` (${favorites.length})` : ""}
              </button>
            ))}
          </div>

          <input id="journal-search" className="v2-input" type="search" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={view === "favorites" ? "Search favorites…" : "Search notes, surahs, tags…"} aria-label="Search the journal" style={{ margin: "16px 0 12px" }} />

          {view !== "favorites" && (typesPresent.length > 1 || tagsPresent.length > 0) && (
            <div className="v2-filter-rows">
              {typesPresent.length > 1 && (
                <div className="v2-chips scroll" role="group" aria-label="Filter by type">
                  {typesPresent.map((t) => (
                    <button key={t.value} className="v2-chip" aria-pressed={type === t.value} onClick={() => setType(type === t.value ? null : t.value)}>{t.label}</button>
                  ))}
                </div>
              )}
              {tagsPresent.length > 0 && (
                <div className="v2-chips scroll" role="group" aria-label="Filter by tag">
                  {tagsPresent.map((t) => (
                    <button key={t} className="v2-chip" aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)}>{t}</button>
                  ))}
                </div>
              )}
            </div>
          )}

          {view === "reflections" && (
            <div className="v2-list">
              {filtered.length === 0 && <p className="v2-muted" style={{ padding: "24px 0" }}>No reflections match.</p>}
              {filtered.map(({ entry, followUps }) => (
                <NoteCard key={entry.id} entry={entry} followUps={followUps} {...cardProps} />
              ))}
            </div>
          )}

          {view === "surah" && (
            <div className="v2-list">
              {bySurah.length === 0 && <p className="v2-muted" style={{ padding: "24px 0" }}>No reflections match.</p>}
              {bySurah.map((g) => {
                const isOpen = openSurah === g.n || (q && bySurah.length <= 3);
                return (
                  <section key={g.n} className="v2-group">
                    <button type="button" className="v2-group-head" aria-expanded={!!isOpen} onClick={() => setOpenSurah(isOpen ? null : g.n)}>
                      <span className="num">{g.n}</span>
                      <span className="name">{g.name}</span>
                      <span className="v2-muted">{g.items.length} note{g.items.length === 1 ? "" : "s"}</span>
                    </button>
                    {isOpen && (
                      <div className="v2-list" style={{ marginTop: 12 }}>
                        {g.items.slice().sort((a, b) => a.entry.startAyah - b.entry.startAyah).map(({ entry, followUps }) => (
                          <NoteCard key={entry.id} entry={entry} followUps={followUps} {...cardProps} />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {view === "favorites" && (
            <div className="v2-list">
              {favFiltered.length === 0 && <p className="v2-muted" style={{ padding: "24px 0" }}>{favorites.length ? "No favorites match." : "Tap the heart under an ayah in Read to keep it here."}</p>}
              {favFiltered.map((f) => (
                <article key={f.verseKey} className="v2-note">
                  <header className="v2-note-head">
                    <button type="button" className="v2-note-ref" onClick={() => openInRead?.(f.surahNumber, f.ayah)}>
                      <Highlight text={`${f.surahName} ${f.verseKey}`} q={q} />
                    </button>
                  </header>
                  {f.arabic && <p className="v2-fav-ar" lang="ar">{f.arabic}</p>}
                  {f.english && <p className="v2-note-text clamp"><Highlight text={f.english} q={q} /></p>}
                  <div className="v2-note-actions">
                    <button type="button" onClick={() => openInRead?.(f.surahNumber, f.ayah)}>Open in Read</button>
                    <button type="button" onClick={() => openReflect?.({ surahNum: f.surahNumber, start: f.ayah, end: f.ayah })}>Reflect</button>
                    <button type="button" className="danger" onClick={() => setDeleteTarget({ kind: "fav", item: f })}>Remove</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {deleteTarget && (
        <ConfirmModal
          message={deleteTarget.kind === "fav"
            ? `Remove ${deleteTarget.item.surahName} ${deleteTarget.item.verseKey} from favorites?`
            : deleteTarget.item.parentId ? "Delete this follow-up?" : "Delete this reflection and its follow-ups? This can't be undone."}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
          confirmLabel={deleteTarget.kind === "fav" ? "Remove" : "Delete"}
          danger
        />
      )}
    </div>
  );
}
