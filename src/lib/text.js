// ── Quran text helpers ────────────────────────────────────────────────────────
// AlQuran.cloud's `quran-uthmani` edition prefixes ayah 1 of every surah except
// Al-Fatihah (where the Bismillah IS ayah 1) and At-Tawbah (which has none)
// with "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ". The reader shows it as its own line
// instead, so the verse text is only the verse.

const BASMALA_WORDS = ["بسم", "الله", "الرحمن", "الرحيم"];

/** Drop harakat, Quranic marks and tatweel; map alif wasla to plain alif. */
export function bareArabic(word = "") {
  return word
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, "")
    .replace(/ٱ/g, "ا");
}

/** True when this ayah should have the Bismillah shown above it. */
export function hasBasmalaHeader(surah, ayah) {
  return Number(ayah) === 1 && Number(surah) !== 1 && Number(surah) !== 9;
}

/** Remove a leading Bismillah from ayah 1 of surahs 2–8 and 10–114. */
export function stripBismillah(text, surah, ayah) {
  if (!text || !hasBasmalaHeader(surah, ayah)) return text;
  const words = text.trim().split(/\s+/);
  if (words.length <= BASMALA_WORDS.length) return text;
  const match = BASMALA_WORDS.every((w, i) => bareArabic(words[i]) === w);
  return match ? words.slice(BASMALA_WORDS.length).join(" ") : text;
}

/** Same for the transliteration edition, in case it carries the Bismillah too. */
export function stripTranslitBismillah(text, surah, ayah) {
  if (!text || !hasBasmalaHeader(surah, ayah)) return text;
  const out = text.replace(/^\s*bismi\s+(a|al)?l?lahi\s+\S+\s+\S+\s+/i, "");
  return out.length ? out : text;
}

/** Plain text from API HTML (footnote markers and tags removed). */
export function plainText(html = "") {
  return String(html)
    .replace(/<sup[^>]*>.*?<\/sup>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export const BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

/** Split text around case-insensitive matches of q, for <mark> highlighting. */
export function splitHighlight(text = "", q = "") {
  const needle = q.trim();
  if (!needle) return [{ t: text, hit: false }];
  const parts = [];
  const lower = text.toLowerCase(), n = needle.toLowerCase();
  let i = 0;
  while (i <= text.length) {
    const j = lower.indexOf(n, i);
    if (j === -1) { if (i < text.length) parts.push({ t: text.slice(i), hit: false }); break; }
    if (j > i) parts.push({ t: text.slice(i, j), hit: false });
    parts.push({ t: text.slice(j, j + n.length), hit: true });
    i = j + n.length;
  }
  return parts.length ? parts : [{ t: text, hit: false }];
}
