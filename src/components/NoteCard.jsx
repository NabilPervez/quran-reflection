import { useState } from "react";
import { splitHighlight } from "../lib/text";
import { typeLabel } from "../lib/migrate";
import { surahName } from "../lib/stats";

export const refLabel = (e) => `${e.surahName || surahName(e.surahNumber)} ${e.surahNumber}:${e.startAyah}${Number(e.endAyah) !== Number(e.startAyah) ? `–${e.endAyah}` : ""}`;
const fmtDate = (ms) => new Date(ms).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

export function Highlight({ text, q }) {
  return splitHighlight(text, q).map((p, i) => (p.hit ? <mark key={i} className="v2-mark">{p.t}</mark> : <span key={i}>{p.t}</span>));
}

/**
 * One reflection with its follow-ups. Used in the Journal and under an ayah
 * on the Read screen.
 */
export default function NoteCard({
  entry, followUps = [], q = "", showRef = true, defaultOpen = false,
  onOpenRead, onEdit, onFollowUp, onDelete, onShare, onCopy,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const long = entry.reflection.length > 220 || entry.reflection.split("\n").length > 4;
  const matchInFollowUp = q && followUps.some((f) => f.reflection.toLowerCase().includes(q.toLowerCase()));
  const expanded = open || matchInFollowUp;

  return (
    <article className="v2-note">
      <header className="v2-note-head">
        {showRef && (
          <button type="button" className="v2-note-ref" onClick={() => onOpenRead?.(entry)} title="Open in Read">
            <Highlight text={refLabel(entry)} q={q} />
          </button>
        )}
        <span className="v2-badge">{typeLabel(entry.type)}</span>
        <span className="v2-muted" style={{ marginLeft: "auto", whiteSpace: "nowrap" }}>{fmtDate(entry.createdAt)}</span>
      </header>

      <p className={`v2-note-text${expanded || !long ? "" : " clamp"}`}><Highlight text={entry.reflection} q={q} /></p>

      {(entry.tags || []).length > 0 && (
        <div className="v2-note-tags">{entry.tags.map((t) => <span key={t} className="v2-tag"><Highlight text={t} q={q} /></span>)}</div>
      )}

      {expanded && (entry.arabic?.length > 0 || entry.english?.length > 0) && (
        <div className="v2-note-verse">
          {entry.arabic?.length > 0 && <p className="ar" lang="ar">{entry.arabic.map((a) => a.text).join(" ۝ ")}</p>}
          {entry.english?.length > 0 && <p className="en">{entry.english.map((a) => a.text).join(" ")}</p>}
        </div>
      )}

      {followUps.length > 0 && (
        <div className="v2-followups">
          <p className="v2-eyebrow" style={{ marginBottom: 8 }}>{followUps.length} follow-up{followUps.length > 1 ? "s" : ""}</p>
          {(expanded ? followUps : followUps.slice(-1)).map((f) => (
            <div key={f.id} className="v2-followup">
              <p className="v2-muted">{fmtDate(f.createdAt)} · {typeLabel(f.type)}</p>
              <p className="v2-note-text"><Highlight text={f.reflection} q={q} /></p>
              {expanded && (
                <div className="v2-note-actions small">
                  {onEdit && <button type="button" onClick={() => onEdit(f)}>Edit</button>}
                  {onDelete && <button type="button" className="danger" onClick={() => onDelete(f)}>Delete</button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="v2-note-actions">
        {(long || followUps.length > 1 || entry.arabic?.length > 0) && (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={expanded}>{expanded ? "Show less" : "Show more"}</button>
        )}
        {onFollowUp && <button type="button" onClick={() => onFollowUp(entry)}>Follow up</button>}
        {onEdit && <button type="button" onClick={() => onEdit(entry)}>Edit</button>}
        {expanded && onShare && <button type="button" onClick={() => onShare(entry)}>Share</button>}
        {expanded && onCopy && <button type="button" onClick={() => onCopy(entry)}>Copy</button>}
        {expanded && onDelete && <button type="button" className="danger" onClick={() => onDelete(entry)}>Delete</button>}
      </div>
    </article>
  );
}
