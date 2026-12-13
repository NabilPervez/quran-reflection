import { useEffect, useMemo, useRef, useState } from "react";
import { fetchVerses } from "../lib/api";
import { dbAdd, dbUpdate, dbGetAll, draftGet, draftPut, draftDelete, logRead } from "../lib/db";
import { NOTE_TYPES } from "../lib/migrate";
import { CATEGORIES, PROMPTS, FOLLOW_UP_PROMPT, getRecentTags, pushRecentTags, insertPrompt, tagChoices } from "../lib/tags";
import { surahName, ayahCount } from "../lib/stats";

export const draftKeyFor = ({ entry, parentId, surahNum, start, end }) =>
  entry ? `edit:${entry.id}` : parentId ? `follow:${parentId}` : `new:${surahNum}:${start}-${end}`;

const PLACEHOLDER = {
  reflection: "What does this ayah say to you?",
  dua: "Write the dua this ayah brings to mind…",
  lesson: "What's the lesson, in a sentence or two?",
  reminder: "What should you remember next time?",
  question: "What do you want to understand better?",
};

/**
 * The one reflection form, used by the Read sheet, the Reflect screen, edits
 * and follow-ups. Drafts autosave (500 ms) and are flushed on close.
 */
export default function ReflectForm({
  surahNum, start, end, onRangeChange,
  entry = null, parentId = null, parent = null,
  translation, onSaved, showToast, autoFocus = true,
}) {
  const mode = entry ? "edit" : parentId ? "follow" : "new";
  const draftKey = draftKeyFor({ entry, parentId, surahNum, start, end });

  const initial = useMemo(() => ({
    text: entry?.reflection ?? "",
    type: entry?.type ?? "reflection",
    tags: entry?.tags ?? (parent?.tags ?? []),
  }), [entry, parent]);

  const [text, setText] = useState(initial.text);
  const [type, setType] = useState(initial.type);
  const [tags, setTags] = useState(initial.tags);
  const [verses, setVerses] = useState(entry ? { arabic: entry.arabic || [], english: entry.english || [] } : parent ? { arabic: parent.arabic || [], english: parent.english || [] } : null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [restored, setRestored] = useState(false);
  const [expandedTags, setExpandedTags] = useState(false);
  const [newTag, setNewTag] = useState("");
  const [customTags, setCustomTags] = useState([]);
  const [showVerse, setShowVerse] = useState(false);
  const [recent] = useState(getRecentTags);
  const textRef = useRef(null);

  const dirty = text.trim() !== initial.text.trim() || type !== initial.type || tags.join("|") !== initial.tags.join("|");
  const latest = useRef({});
  latest.current = { text, type, tags, dirty, draftKey, surahNum, start, end };
  const savedRef = useRef(false);
  const lastDraftKey = useRef(null);

  // Verse text for a new reflection
  useEffect(() => {
    if (mode !== "new" || !surahNum || !start || !end) return undefined;
    const c = new AbortController();
    setLoading(true); setError("");
    fetchVerses(surahNum, start, end, c.signal, translation)
      .then((v) => { setVerses(v); setLoading(false); })
      .catch((e) => { if (e.name !== "AbortError") { setError("Couldn't load the verse text. Your note will still save."); setLoading(false); } });
    return () => c.abort();
  }, [mode, surahNum, start, end, translation]);

  // Tags people made themselves, offered under More
  useEffect(() => {
    dbGetAll().then((rows) => {
      const set = new Set();
      for (const r of rows) for (const t of r.tags || []) if (!CATEGORIES.includes(t)) set.add(t);
      setCustomTags([...set].sort());
    }).catch(() => {});
  }, []);

  // Restore a draft for this key unless the person has already typed
  useEffect(() => {
    let alive = true;
    draftGet(draftKey).then((d) => {
      if (!alive || !d || latest.current.dirty) return;
      if (mode === "edit" && (d.updatedAt || 0) <= (entry?.updatedAt || 0)) return;
      setText(d.text ?? ""); setType(d.type ?? "reflection"); setTags(d.tags ?? []);
      setRestored(true);
    }).catch(() => {});
    return () => { alive = false; };
  }, [draftKey, mode, entry]);

  const writeDraft = () => {
    const cur = latest.current;
    if (savedRef.current) return;
    if (lastDraftKey.current && lastDraftKey.current !== cur.draftKey) draftDelete(lastDraftKey.current).catch(() => {});
    if (!cur.dirty || !cur.text.trim()) {
      if (lastDraftKey.current === cur.draftKey || !cur.text.trim()) draftDelete(cur.draftKey).catch(() => {});
      lastDraftKey.current = null;
      return;
    }
    draftPut({ key: cur.draftKey, text: cur.text, type: cur.type, tags: cur.tags, surahNumber: cur.surahNum, startAyah: cur.start, endAyah: cur.end }).catch(() => {});
    lastDraftKey.current = cur.draftKey;
  };

  // Autosave, and flush when the form closes
  useEffect(() => {
    if (!dirty && !lastDraftKey.current) return undefined;
    const t = setTimeout(writeDraft, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, type, tags, draftKey]);
   
  useEffect(() => () => writeDraft(), []);

  useEffect(() => {
    if (!autoFocus) return;
    const t = setTimeout(() => textRef.current?.focus({ preventScroll: true }), 120);
    return () => clearTimeout(t);
  }, [autoFocus]);

  // Grow the textarea with its content
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(140, el.scrollHeight)}px`;
  }, [text]);

  const choices = tagChoices({ selected: tags, recent, custom: customTags, expanded: expandedTags });
  const toggleTag = (t) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const addCustomTag = () => {
    const t = newTag.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!t) return;
    if (!tags.includes(t)) setTags((cur) => [...cur, t]);
    if (!CATEGORIES.includes(t) && !customTags.includes(t)) setCustomTags((c) => [...c, t].sort());
    setNewTag("");
  };

  const prompts = mode === "follow" ? [FOLLOW_UP_PROMPT, ...PROMPTS.slice(0, 2)] : PROMPTS;
  const applyPrompt = (p) => {
    setText((t) => insertPrompt(t, p));
    requestAnimationFrame(() => { const el = textRef.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
  };

  const canSave = text.trim().length > 0 && !saving && (mode !== "edit" || dirty);

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      let saved;
      if (mode === "edit") {
        saved = { ...entry, reflection: text.trim(), type, tags };
        await dbUpdate(saved);
      } else {
        const rec = {
          surahNumber: surahNum, surahName: surahName(surahNum),
          startAyah: start, endAyah: end,
          arabic: verses?.arabic ?? [], english: verses?.english ?? [],
          reflection: text.trim(), type, tags,
          ...(parentId ? { parentId } : {}),
        };
        const id = await dbAdd(rec);
        saved = { ...rec, id };
        logRead({ verseKey: `${surahNum}:${start}`, reflected: true, newView: false }).catch(() => {});
      }
      savedRef.current = true;
      if (tags.length) pushRecentTags(tags);
      await draftDelete(draftKey).catch(() => {});
      if (lastDraftKey.current && lastDraftKey.current !== draftKey) await draftDelete(lastDraftKey.current).catch(() => {});
      showToast?.(mode === "edit" ? "Changes saved" : mode === "follow" ? "Follow-up saved" : "Reflection saved");
      onSaved?.(saved);
    } catch {
      showToast?.("Couldn't save. Please try again.", "error");
      setSaving(false);
    }
  };

  // Ctrl/Cmd + Enter saves from anywhere while the form is open
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); saveRef.current(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const max = ayahCount(surahNum);
  const arabicText = verses?.arabic?.map((a) => a.text).join(" ۝ ") ?? "";
  const englishText = verses?.english?.map((a) => (verses.english.length > 1 ? `(${a.number}) ` : "") + a.text).join(" ") ?? "";

  return (
    <div className="v2-form">
      {/* Verse pinned at the top */}
      {mode !== "edit" && (
        <div className="v2-pin">
          {loading && <p className="v2-muted">Loading the verse…</p>}
          {error && <p className="v2-error" style={{ padding: "8px 12px" }}>{error}</p>}
          {!loading && verses && (
            <button type="button" className={`v2-pin-text${showVerse ? " open" : ""}`} onClick={() => setShowVerse((v) => !v)} aria-expanded={showVerse}>
              {arabicText && <span className="ar" lang="ar">{arabicText}</span>}
              {englishText && <span className="en">{englishText}</span>}
            </button>
          )}
          {onRangeChange && mode === "new" && (
            <div className="v2-range">
              <span className="v2-muted">{start === end ? `Ayah ${start}` : `Ayahs ${start}–${end}`}</span>
              <span style={{ display: "flex", gap: 6 }}>
                <button type="button" className="v2-chip" disabled={end <= start} onClick={() => onRangeChange(start, end - 1)} aria-label="Remove the last ayah">− ayah</button>
                <button type="button" className="v2-chip" disabled={end >= max} onClick={() => onRangeChange(start, end + 1)} aria-label="Add the next ayah">+ next ayah</button>
              </span>
            </div>
          )}
        </div>
      )}

      {/* Note type */}
      <div className="v2-field">
        <span className="v2-label" id="type-label">Type</span>
        <div className="v2-chips" role="group" aria-labelledby="type-label">
          {NOTE_TYPES.map((t) => (
            <button key={t.value} type="button" className="v2-chip" aria-pressed={type === t.value} onClick={() => setType(t.value)}>{t.label}</button>
          ))}
        </div>
      </div>

      {/* Text */}
      <div className="v2-field">
        <label className="v2-label" htmlFor="reflection-input">
          {mode === "follow" ? "Follow-up" : "Your note"}
          {restored && <span className="v2-muted" style={{ marginLeft: 8, fontWeight: 400 }}>Draft restored</span>}
        </label>
        {!text.trim() && (
          <div className="v2-prompts">
            {prompts.map((p) => (
              <button key={p} type="button" className="v2-prompt" onClick={() => applyPrompt(p)}>{p}</button>
            ))}
          </div>
        )}
        <textarea
          id="reflection-input"
          ref={textRef}
          className="v2-textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={PLACEHOLDER[type]}
          rows={5}
        />
      </div>

      {/* Tags */}
      <div className="v2-field">
        <span className="v2-label" id="tags-label">Tags <span className="v2-muted" style={{ fontWeight: 400 }}>optional</span></span>
        <div className="v2-chips" role="group" aria-labelledby="tags-label">
          {choices.map((t) => (
            <button key={t} type="button" className="v2-chip" aria-pressed={tags.includes(t)} onClick={() => toggleTag(t)}>{t}</button>
          ))}
          <button type="button" className="v2-chip ghost" onClick={() => setExpandedTags((v) => !v)} aria-expanded={expandedTags}>
            {expandedTags ? "Fewer" : choices.length ? "More…" : "Choose tags…"}
          </button>
        </div>
        {expandedTags && (
          <form className="v2-add-tag" onSubmit={(e) => { e.preventDefault(); addCustomTag(); }}>
            <input className="v2-input" value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="Your own tag, e.g. Ramadan 2027" aria-label="New tag" maxLength={40} />
            <button type="submit" className="v2-btn ghost" disabled={!newTag.trim()}>Add</button>
          </form>
        )}
      </div>

      <div className="v2-form-actions">
        <button type="button" id="save-reflection" className="v2-btn block" onClick={save} disabled={!canSave}>
          {saving ? "Saving…" : mode === "edit" ? "Save changes" : mode === "follow" ? "Save follow-up" : "Save reflection"}
        </button>
      </div>
    </div>
  );
}
