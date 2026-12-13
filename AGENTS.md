# AGENTS.md — Quran Reflect

Rules for any coding agent working in this repo.

## What this is
A private, local-first PWA (also shipped as an Android TWA) for reading the Quran one ayah at a time and keeping a reflection journal. No accounts, no server, no analytics sent anywhere. Everything the user writes stays in IndexedDB on the device.

## Stack
React 18 + Vite 6 + vite-plugin-pwa. Plain CSS (`index.html` holds theme tokens, `src/v2.css` holds components). No UI framework. Tests: Vitest (+ fake-indexeddb). Lint: ESLint flat config.

## Commands
- `npm run dev` — local dev
- `npm test` — unit tests
- `npm run lint` — must pass with 0 errors
- `npm run build` — production build (Netlify runs this)

## Layout
- `src/lib/` — pure logic (api, db, stats, text, readingLog, revisit, importExport, playback, fonts, data). Put new logic here and test it in `src/lib/__tests__/`.
- `src/components/` — screens and pieces. `Sheet.jsx` + `lib/useBackClose.js` are the only way to open an overlay, so Android Back works.
- `docs/` — PRD, sprint plan, archived docs.

## Rules
- Data safety first: any change to stored shapes needs a DB version bump, a migration in `lib/db.js`, and a test that upgrades old data.
- Dates are stored as milliseconds; days are computed in local time (`lib/stats.js` `dayKey`). Never use `toISOString()` for a day.
- Colours come from CSS tokens (`var(--…)`), including errors (`--danger`, `--danger-bg`). Check dark mode.
- No copyrighted Quran translation or tafsir text in the repo. Text loads at runtime from AlQuran.cloud and api.quran.com and is cached by the service worker.
- Sanitise any HTML from an API before rendering (`lib/sanitize.js`).
- Check layouts at 375 px and 1280 px.
- `main` deploys to production. Work on a branch; Nabil merges.
