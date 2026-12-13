import { useState, useMemo } from "react";
import { SURAHS } from "../lib/data";
import { pageContainerStyle } from "../lib/styles";
import { IcBack } from "./icons";
import ReflectForm from "./ReflectForm";

/**
 * New reflection on any range (from Journal → +). Most reflections start from
 * the Reflect sheet on the Read screen instead.
 */
export default function ReflectTab({ translation, onSaved, onBack, showToast }) {
  const [surah, setSurah] = useState(null);
  const [query, setQuery] = useState("");
  const [start, setStart] = useState(1);
  const [end, setEnd] = useState(1);

  const s = surah ? SURAHS.find((x) => x[0] === surah) : null;
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? SURAHS.filter(([n, name]) => name.toLowerCase().includes(q) || String(n).startsWith(q)).slice(0, 8) : [];
  }, [query]);

  const pick = (n) => { setSurah(n); setQuery(""); setStart(1); setEnd(1); };
  const nums = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

  return (
    <div style={pageContainerStyle}>
      <div className="v2-head">
        <div>
          <p className="v2-eyebrow">New reflection</p>
          <h1 className="v2-h1">{s ? <>{s[1]} {surah}:{start}{end !== start ? `–${end}` : ""}</> : <>Pick the verses. <span className="soft">Then write.</span></>}</h1>
        </div>
        {onBack && <button className="v2-icon-btn" onClick={onBack} aria-label="Back"><IcBack /></button>}
      </div>

      <div className="v2-stack" style={{ gap: 20 }}>
        <div className="v2-field">
          <label className="v2-label" htmlFor="surah-search">Surah</label>
          <input id="surah-search" className="v2-input" value={query} autoComplete="off"
            onChange={(e) => setQuery(e.target.value)}
            placeholder={s ? `${s[0]}. ${s[1]} — type to change` : "Search by name or number"} />
          {results.length > 0 && (
            <div className="v2-results" role="listbox" aria-label="Surahs">
              {results.map(([n, name, count]) => (
                <button key={n} type="button" role="option" aria-selected={surah === n} onClick={() => pick(n)}>
                  <span className="num">{n}</span>{name}<span className="v2-muted" style={{ marginLeft: "auto" }}>{count} ayahs</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {s && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="v2-field">
              <label className="v2-label" htmlFor="start-ayah">From ayah</label>
              <select id="start-ayah" className="v2-select" value={start}
                onChange={(e) => { const v = Number(e.target.value); setStart(v); if (end < v) setEnd(v); }}>
                {nums(1, s[2]).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="v2-field">
              <label className="v2-label" htmlFor="end-ayah">To ayah</label>
              <select id="end-ayah" className="v2-select" value={end} onChange={(e) => setEnd(Number(e.target.value))}>
                {nums(start, s[2]).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>
        )}

        {s && (
          <ReflectForm
            key={`${surah}`}
            surahNum={surah}
            start={start}
            end={end}
            translation={translation}
            showToast={showToast}
            autoFocus={false}
            onSaved={onSaved}
          />
        )}
      </div>
    </div>
  );
}
