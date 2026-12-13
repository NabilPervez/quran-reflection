// Categories for reflections — Nabil, 2026-11-05.
// v2 (2026-12-13): the old free tags Dua / Lesson / Reflection / Reminder are now
// a note *type* (lib/migrate.js NOTE_TYPES). Categories stay as tags, and people
// can add their own tags (collections like "Ramadan 2027").
export const CATEGORIES = [
  "Tawakkul & Qadr", "Quran & Sunnah", "Akhirah & Dunya", "Trials & Patience",
  "Gratitude", "Charity & Wealth", "Tawbah & Forgiveness", "Character",
  "Justice & Ummah", "Other Faiths", "Signs & Science", "Questions",
];

export const PROMPTS = [
  "What is Allah telling me here?",
  "Where does this show up in my day?",
  "A dua from this ayah:",
  "A question to look up:",
];
export const FOLLOW_UP_PROMPT = "What's changed since I wrote this?";

const RECENT_KEY = "qr_recent_tags";

export function getRecentTags() {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(v) ? v : []; }
  catch { return []; }
}

/** Most recent first, unique, at most 8. */
export function pushRecentTags(tags, current = getRecentTags()) {
  const next = [...tags, ...current.filter((t) => !tags.includes(t))].slice(0, 8);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
  return next;
}

/** Insert a prompt line: on its own if the note is empty, else on a new paragraph. */
export function insertPrompt(text, prompt) {
  const t = text.replace(/\s+$/, "");
  return t ? `${t}\n\n${prompt}\n` : `${prompt}\n`;
}

/** Tags to offer: selected first, then recent, then (when expanded) the rest. */
export function tagChoices({ selected = [], recent = [], custom = [], expanded = false, limit = 4 }) {
  const rest = recent.filter((t) => !selected.includes(t)).slice(0, limit);
  if (!expanded) return [...selected, ...rest];
  const all = [...CATEGORIES, ...custom.filter((t) => !CATEGORIES.includes(t))];
  return [...new Set([...selected, ...rest, ...all])];
}
