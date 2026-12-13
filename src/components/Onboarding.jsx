import { useState } from "react";
import { TRANSLATIONS, RECITERS } from "../lib/api";

const LAYERS = [
  ["qr_show_arabic", "Arabic", "1"],
  ["qr_show_translit", "Transliteration", "0"],
  ["qr_show_english", "English", "1"],
];
const read = (k, d) => { try { return (localStorage.getItem(k) ?? d) === "1"; } catch { return d === "1"; } };
const write = (k, v) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch { /* blocked */ } };

/** U9 — three short steps for a first-time reader. */
export default function Onboarding({ translation, setTranslation, reciter, setReciter, onDone }) {
  const [step, setStep] = useState(0);
  const [layers, setLayers] = useState(() => Object.fromEntries(LAYERS.map(([k, , d]) => [k, read(k, d)])));
  const toggle = (k) => setLayers((cur) => {
    const next = { ...cur, [k]: !cur[k] };
    return Object.values(next).some(Boolean) ? next : cur; // keep at least one
  });
  const finish = () => {
    for (const [k] of LAYERS) write(k, layers[k]);
    onDone();
  };
  const steps = [
    {
      eyebrow: "Welcome",
      title: <>Read one ayah at a time. <span className="soft">Then sit with it.</span></>,
      body: (
        <>
          <p className="v2-muted" style={{ fontSize: 15 }}>Choose what to show under each ayah. You can change this any time from the chips on the Read screen.</p>
          <div className="v2-chips" role="group" aria-label="Show" style={{ marginTop: 16 }}>
            {LAYERS.map(([k, label]) => (
              <button key={k} type="button" className="v2-chip" aria-pressed={layers[k]} onClick={() => toggle(k)}>{label}</button>
            ))}
          </div>
        </>
      ),
    },
    {
      eyebrow: "Translation and recitation",
      title: <>Pick the voices you'll hear. <span className="soft">Both can change later.</span></>,
      body: (
        <div className="v2-stack" style={{ gap: 16 }}>
          <div className="v2-field">
            <label className="v2-label" htmlFor="ob-translation">English translation</label>
            <select id="ob-translation" className="v2-select" value={translation} onChange={(e) => setTranslation(e.target.value)}>
              {TRANSLATIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div className="v2-field">
            <label className="v2-label" htmlFor="ob-reciter">Reciter</label>
            <select id="ob-reciter" className="v2-select" value={reciter} onChange={(e) => setReciter(e.target.value)}>
              {RECITERS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
        </div>
      ),
    },
    {
      eyebrow: "Private by design",
      title: <>Your journal stays on this device. <span className="soft">No account, no tracking.</span></>,
      body: (
        <ul className="v2-ob-list">
          <li>Tap <b>Reflect</b> under any ayah to write a note. Drafts save themselves.</li>
          <li>Old notes come back on Home, and under the ayah they belong to.</li>
          <li>Back up from <b>Settings → Export</b> before you switch phones.</li>
        </ul>
      ),
    },
  ];
  const s = steps[step];
  const last = step === steps.length - 1;

  return (
    <div className="v2-onboarding" role="dialog" aria-modal="true" aria-label="Welcome to Quran Reflections">
      <div className="v2-ob-card">
        <div className="v2-ob-top">
          <div className="v2-ob-dots" aria-label={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((_, i) => <i key={i} className={i === step ? "on" : ""} />)}
          </div>
          {!last && <button type="button" className="v2-btn ghost" style={{ padding: "8px 14px" }} onClick={finish}>Skip</button>}
        </div>
        <p className="v2-eyebrow">{s.eyebrow}</p>
        <h1 className="v2-h1" style={{ marginBottom: 16 }}>{s.title}</h1>
        {s.body}
        <div className="v2-ob-actions">
          {step > 0 ? <button type="button" className="v2-btn ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          <button type="button" id="ob-next" className="v2-btn" onClick={() => (last ? finish() : setStep(step + 1))}>{last ? "Start reading" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
