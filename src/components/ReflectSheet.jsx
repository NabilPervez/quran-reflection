import { useEffect, useState } from "react";
import { draftFindNew } from "../lib/db";
import Sheet from "./Sheet";
import ReflectForm from "./ReflectForm";
import { surahName } from "../lib/stats";

const ref = (s, a, b) => `${surahName(s)} ${s}:${a}${b && b !== a ? `–${b}` : ""}`;

/**
 * Reflect without leaving the ayah. spec: { surahNum, start, end, entry?, parent? }
 * - entry  → edit that note
 * - parent → write a follow-up under it
 */
export default function ReflectSheet({ spec, onClose, onSaved, translation, showToast }) {
  const [range, setRange] = useState({ start: spec.start, end: spec.end ?? spec.start });
  const { entry, parent } = spec;
  const [ready, setReady] = useState(!!(entry || parent));

  // Pick up an unsaved draft that starts at this ayah, with its range
  useEffect(() => {
    if (entry || parent) return;
    let alive = true;
    draftFindNew(spec.surahNum, spec.start).then((d) => {
      if (!alive) return;
      if (d) setRange({ start: d.startAyah ?? spec.start, end: d.endAyah ?? spec.end ?? spec.start });
      setReady(true);
    }).catch(() => alive && setReady(true));
    return () => { alive = false; };
  }, [entry, parent, spec.surahNum, spec.start, spec.end]);
  const s = entry?.surahNumber ?? parent?.surahNumber ?? spec.surahNum;
  const a = entry?.startAyah ?? parent?.startAyah ?? range.start;
  const b = entry?.endAyah ?? parent?.endAyah ?? range.end;
  const eyebrow = entry ? "Edit note" : parent ? "Follow-up" : "Reflect";

  return (
    <Sheet title={ref(s, a, b)} eyebrow={eyebrow} onClose={onClose}>
      {ready && <ReflectForm
        key={entry ? `e${entry.id}` : parent ? `p${parent.id}` : `n${s}`}
        surahNum={s}
        start={a}
        end={b}
        onRangeChange={!entry && !parent ? (start, end) => setRange({ start, end }) : undefined}
        entry={entry}
        parentId={parent?.id ?? null}
        parent={parent}
        translation={translation}
        showToast={showToast}
        onSaved={(rec) => { onSaved?.(rec); onClose(); }}
      />}
    </Sheet>
  );
}
