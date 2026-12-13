# Quran Reflect — audit v2 PRD

Date: 2026-12-13 · Owner: Nabil · Branch: `audit-v2` (merge to `main` deploys)

Source: the Quran Reflect audit doc (https://claude.ai/artifact/TPpSz2UYkE9ZM4cy6Nfsmv).

## Problem

The app reads one ayah at a time and keeps a private reflection journal. The audit found:

- Wrong text: ayah 1 of most surahs carries the Bismillah inside the verse.
- Lost writing: a reflection in progress disappears when you leave the Reflect tab.
- Wrong numbers: "% read" is the bookmark position; Home and Journal compute different streaks.
- Friction: writing a note means leaving the ayah; old notes are only found by scrolling the Journal.
- Android: Back exits the app from Contents, Settings and Reflect.

## Goals

1. Text and numbers you can trust (Bismillah, streaks, real reading progress).
2. A note is one tap from the ayah and never lost.
3. Past notes come back to you: on their ayah, on Home, in a weekly review.
4. More English translations, including two side by side.

## Non-goals

- Accounts, sync or any server. Everything stays on the device.
- AI summaries.
- Word-by-word quoting (later).

## Requirements

### Fixes
- Strip the Bismillah from ayah 1 (surahs 2–8, 10–114) in Arabic and transliteration; show it as its own line.
- One shared stats module, local dates only.
- Android Back closes sheets and screens before leaving the app (stack-aware D3).
- Swipe only on the verse area, never while text is selected.
- Sanitise tafsir HTML (DOMPurify).
- Theme tokens for every error/danger colour; remove dead code.
- CSV import no longer reports failure after importing rows (undefined `updated`).

### Data (IndexedDB v2)
- Stores: `reflections`, `favorites` (key `verseKey`), `readingLog` (key `date|verseKey`), `drafts` (key per range or entry).
- Migration from v1: favorites move out of `reflections`; legacy tags Dua/Lesson/Reminder/Reflection become a note `type`; `createdAt` becomes milliseconds; `updatedAt` added.
- Export v2 JSON (all stores); import accepts v1 arrays and v2 objects; the newer `updatedAt` wins.

### Notes
- Reflect sheet on the Read screen: verse pinned, range ±1 ayah, note type, starter prompts, categories (last used first + More + custom tag), Ctrl/Cmd+Enter saves, drafts autosave.
- Same form edits an existing note (text, type, tags) and writes follow-ups (`parentId`).
- Notes on the ayah: Read shows "N reflections" under an ayah you wrote about.
- Read action row: Play, Favorite, Reflect visible; English audio, Repeat, Tafsir under More. Tafsir opens in a sheet.

### Analytics
- An ayah counts as read after 4 s on screen with the page visible, or when its recitation finishes. Dwell capped at 2 min per view.
- Insights screen: unique ayahs read, reading and reflection streaks, minutes this week, 30-day ayahs chart, 114-surah coverage map, reflection rate, themes, surahs you return to.
- Optional daily goal (ayahs) with a progress ring on Home.

### Revisit
- Home Revisit card on a spaced schedule (1, 7, 30, 90, 365 days), with Follow up and Open in Read.
- Weekly review (Fridays on Home, always on Insights).
- Journal: Reflections / Favorites / By surah views, type and tag filters, search highlight, follow-ups shown under their note.

### Translations
- Add Abdel Haleem, Usmani, Bridges' (quran.com) and the 10 missing AlQuran.cloud editions; rename "Clear Quran Talal Itani" to "Talal Itani".
- Optional second translation shown under the first.

### Onboarding
- Three steps (layers, translation and reciter, privacy) for first-time users; replaces the welcome toast.

## Success checks
- `npm test`, `npm run lint`, `npm run build` pass.
- Screens checked at 375 px and 1280 px with the API mocked.
- A v1 journal export imports into v2 with no lost notes and favorites in their own list.
