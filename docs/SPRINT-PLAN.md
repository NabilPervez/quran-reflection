# Sprint plan — audit v2

Branch `audit-v2`, one push per sprint. PRD: `docs/PRD-audit-v2.md`.

## Definition of Done (every sprint)

- `npm test`, `npm run lint` and `npm run build` pass.
- New logic has unit tests; UI changes checked at 375 px and 1280 px (API mocked).
- No hard-coded colours outside theme tokens; dark mode checked.
- Existing data still opens (journal, favorites, settings).
- Pushed to `audit-v2` with a commit message naming the sprint.

## Sprint 1 — Fixes and guard rails
- Bismillah strip (Arabic + transliteration) with its own line.
- Shared `lib/stats.js` (local dates); Journal's own streak code removed.
- Stack-aware `useBackClose` (D3) for Contents, Settings, Reflect and the main tabs.
- Swipe scoped to the verse area; keyboard handler deps fixed.
- DOMPurify for tafsir; danger/error tokens; install banner on tokens.
- CSV import bug; dead code removed; old docs moved to `docs/`.
- Vitest + ESLint wired up.

## Sprint 2 — Data v2
- IndexedDB v2 stores and migration; favorites store; numeric dates; `updatedAt`; drafts.
- Export v2 / import v1+v2 with newer-wins merge.
- Tests with fake-indexeddb, including a v1 → v2 upgrade.

## Sprint 3 — Notes
- `ReflectForm` shared by the Read sheet, the Reflect screen and edit/follow-up.
- Range ±1, note types, prompts, recent tags + custom tag, Ctrl/Cmd+Enter, draft autosave + dot.
- Notes on the ayah; lighter action row; tafsir sheet.
- Journal views (Reflections / Favorites / By surah), filters, search highlight, follow-ups.

## Sprint 4 — Analytics
- Reading capture (4 s rule, audio completion, 2 min cap).
- Insights screen; true progress and daily goal ring on Home.

## Sprint 5 — Revisit, translations, onboarding
- Revisit card, weekly review.
- New translations, second translation, Itani rename.
- Onboarding (3 steps).
- Browser check at 375/1280, README, AGENTS.md updated.

## Status (2026-12-13)

All five sprints are on `audit-v2` (one commit each). Two items shifted:
- The translation plumbing (`fetchTranslation`, quran.com sources, Itani rename) landed in Sprint 3, because the Reflect form needed the same API layer.
- The Revisit card and the weekly review landed in Sprint 4, with the new Home that shows them.

Checked with headless Chrome at 375 px and 1280 px against mocked APIs. The checks covered the v1→v2 upgrade, Back on every layer, reflect, drafts, follow-ups, Journal views, reading capture, Insights, onboarding, the second translation and dark mode. Not yet tested: a real Android TWA, iOS Safari, or live API responses.
