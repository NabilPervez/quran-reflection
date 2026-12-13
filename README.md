# Quran Reflections

Read the Quran one ayah at a time and keep a private reflection journal. No account, no server and no tracking: everything you write stays on your device.

Live: https://quran-reflection.netlify.app · Android: Trusted Web Activity of the same site (see `docs/SETUP-ANDROID.md`).

## What it does

- **Read**: one ayah at a time, with Arabic (Bismillah shown above ayah 1), transliteration, one or two English translations, Ibn Kathir tafsir, recitation from 8 reciters, English read-aloud, speed and repeat for memorising.
- **Reflect**: tap Reflect under an ayah to write in a sheet without leaving it. You can set a note type (Reflection, Dua, Lesson, Reminder, Question), use starter prompts, choose categories or your own tags, and extend the range to the next ayah. Drafts save themselves.
- **Revisit**: notes appear under the ayah they belong to. Home brings an old note back on a 1/7/30/90/365-day schedule, follow-ups thread under the original, and a Jumu'ah review shows up on Fridays.
- **Journal**: Reflections, Favorites and By-surah views, with type and tag filters and search highlighting.
- **Insights**: counts only ayahs you actually read (4 s on screen or a finished recitation). Shows reading and reflection streaks, a 30-day chart, a 114-surah coverage map and an optional daily goal.
- **Your data**: JSON export/import of everything (old v1 exports still import) and a CSV export of reflections.

## Stack

React 18 · Vite 6 · vite-plugin-pwa (Workbox) · IndexedDB · plain CSS with theme tokens (`index.html`, `src/v2.css`) · DOMPurify · Vitest + fake-indexeddb · ESLint.

Content comes from public APIs at runtime and is cached by the service worker:

| What | Source |
| --- | --- |
| Arabic (Uthmani), transliteration, most translations, recitation | [AlQuran.cloud](https://alquran.cloud/api) |
| Abdel Haleem, Usmani, Bridges' translations; Tafsir Ibn Kathir (abridged) | [api.quran.com v4](https://api-docs.quran.com) |

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (stats, migration, import/export, reading log, revisit, text)
npm run lint
npm run build      # what Netlify runs
```

## Data model (IndexedDB `QuranReflectDB`, v2)

| Store | Key | Holds |
| --- | --- | --- |
| `reflections` | auto id | note text, `type`, `tags`, verse range and text, `createdAt`/`updatedAt` (ms), optional `parentId` for follow-ups |
| `favorites` | `verseKey` (`2:255`) | the ayah's text when it was saved |
| `readingLog` | `YYYY-MM-DD\|verseKey` | dwell time, views, listened / tafsir / reflected flags |
| `drafts` | `new:2:255-256`, `edit:<id>`, `follow:<id>` | unsaved text, type and tags |

Upgrading from v1 runs once, inside the browser's upgrade transaction (`src/lib/db.js` + `src/lib/migrate.js`, covered by `db.test.js`). It moves favorite-only rows into `favorites`, turns the old Dua/Lesson/Reminder/Reflection tags into `type`, and converts dates to milliseconds.

v2 JSON exports are objects (`{ app, version: 2, reflections, favorites, readingLog }`). Older versions of the app expected an array, so a v2 export cannot be restored into v1.

## Docs

- `docs/PRD-audit-v2.md`: what this version changes and why
- `docs/SPRINT-PLAN.md`: sprints and Definition of Done
- `AGENTS.md`: rules for coding agents working in this repo
- `docs/archive-*`: the original PRD and the April 2026 analysis

## Privacy

See `/privacy` and `/data` in the app. Nothing you write or read is sent anywhere. Requests to the Quran APIs carry only the verse being loaded.
