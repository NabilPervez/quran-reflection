// ── API helpers ───────────────────────────────────────────────────────────────
// Arabic, transliteration and most translations: AlQuran.cloud.
// Abdel Haleem, Usmani and Bridges': api.quran.com v4 (public, no key).
// Tafsir Ibn Kathir (abridged): api.quran.com v4.
import { stripBismillah, stripTranslitBismillah, hasBasmalaHeader, plainText } from "./text";

const AQC = "https://api.alquran.cloud/v1";
const QC = "https://api.quran.com/api/v4";

/** English translations offered in Settings. `qc:<id>` = api.quran.com resource. */
export const TRANSLATIONS = [
  { value: "en.sahih", label: "Saheeh International" },
  { value: "qc:85", label: "M.A.S. Abdel Haleem" },
  { value: "en.itani", label: "Talal Itani" },
  { value: "qc:84", label: "Mufti Taqi Usmani" },
  { value: "qc:149", label: "Fadel Soliman (Bridges')" },
  { value: "en.wahiduddin", label: "Wahiduddin Khan" },
  { value: "en.asad", label: "Muhammad Asad" },
  { value: "en.yusufali", label: "Abdullah Yusuf Ali" },
  { value: "en.pickthall", label: "Marmaduke Pickthall" },
  { value: "en.hilali", label: "Hilali & Khan" },
  { value: "en.maududi", label: "Abul Ala Maududi" },
  { value: "en.arberry", label: "A. J. Arberry" },
  { value: "en.daryabadi", label: "Abdul Majid Daryabadi" },
  { value: "en.ahmedali", label: "Ahmed Ali" },
  { value: "en.ahmedraza", label: "Ahmed Raza Khan" },
  { value: "en.mubarakpuri", label: "Mubarakpuri" },
  { value: "en.qaribullah", label: "Qaribullah & Darwish" },
  { value: "en.sarwar", label: "Muhammad Sarwar" },
  { value: "en.shakir", label: "M. H. Shakir" },
  { value: "en.qarai", label: "Ali Quli Qarai" },
];
export const translationLabel = (v) => TRANSLATIONS.find((t) => t.value === v)?.label ?? v;
const isQC = (ed) => typeof ed === "string" && ed.startsWith("qc:");

async function getJSON(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

/** One ayah's translation text in any supported edition. */
export async function fetchTranslation(surahNum, ayahNum, edition, signal) {
  if (isQC(edition)) {
    const data = await getJSON(`${QC}/quran/translations/${edition.slice(3)}?verse_key=${surahNum}:${ayahNum}`, signal);
    return plainText(data?.translations?.[0]?.text ?? "");
  }
  const data = await getJSON(`${AQC}/ayah/${surahNum}:${ayahNum}/${edition}`, signal);
  return data.data.text;
}

/** A whole surah's translation, as [{ number, text }]. */
async function fetchSurahTranslation(surahNum, edition, signal) {
  if (isQC(edition)) {
    const data = await getJSON(`${QC}/quran/translations/${edition.slice(3)}?chapter_number=${surahNum}`, signal);
    return (data?.translations ?? []).map((t, i) => ({ number: i + 1, text: plainText(t.text) }));
  }
  const data = await getJSON(`${AQC}/surah/${surahNum}/${edition}`, signal);
  return data.data.ayahs.map((a) => ({ number: a.numberInSurah, text: a.text }));
}

/**
 * Fetch a range of verses (Reflect form). Short ranges fetch only those ayahs;
 * long ones fetch the surah once and slice it.
 */
export async function fetchVerses(surahNum, startAyah, endAyah, signal, edition = "en.sahih") {
  const count = endAyah - startAyah + 1;
  if (count <= 10) {
    const nums = Array.from({ length: count }, (_, i) => startAyah + i);
    const rows = await Promise.all(nums.map(async (n) => {
      const [ar, en] = await Promise.all([
        getJSON(`${AQC}/ayah/${surahNum}:${n}/quran-uthmani`, signal),
        fetchTranslation(surahNum, n, edition, signal),
      ]);
      return { n, ar: ar.data.text, en };
    }));
    return {
      arabic: rows.map((r) => ({ number: r.n, text: stripBismillah(r.ar, surahNum, r.n) })),
      english: rows.map((r) => ({ number: r.n, text: r.en })),
    };
  }
  const [arData, en] = await Promise.all([
    getJSON(`${AQC}/surah/${surahNum}/quran-uthmani`, signal),
    fetchSurahTranslation(surahNum, edition, signal),
  ]);
  return {
    arabic: arData.data.ayahs.slice(startAyah - 1, endAyah).map((a) => ({ number: a.numberInSurah, text: stripBismillah(a.text, surahNum, a.numberInSurah) })),
    english: en.slice(startAyah - 1, endAyah),
  };
}

// Ayahs already loaded this session (and the next one, prefetched)
const ayahCache = new Map();
const MAX_CACHE = 40;

/** Fetch a specific Ayah with Tafsir and Transliteration (used by Read tab) */
export async function fetchAyah(surahNum, ayahNum, signal, edition = "en.sahih", edition2 = "") {
  const key = `${surahNum}:${ayahNum}|${edition}|${edition2}`;
  if (ayahCache.has(key)) return ayahCache.get(key);

  const opt = (p) => p.catch((e) => { if (e.name === "AbortError") throw e; return null; });
  const [arData, english, english2, tafsirData, translitData] = await Promise.all([
    getJSON(`${AQC}/ayah/${surahNum}:${ayahNum}/quran-uthmani`, signal),
    fetchTranslation(surahNum, ayahNum, edition, signal),
    edition2 ? opt(fetchTranslation(surahNum, ayahNum, edition2, signal)) : Promise.resolve(null),
    opt(getJSON(`${QC}/tafsirs/169/by_ayah/${surahNum}:${ayahNum}`, signal)),
    opt(getJSON(`${AQC}/ayah/${surahNum}:${ayahNum}/en.transliteration`, signal)),
  ]);

  const out = {
    verseKey: `${surahNum}:${ayahNum}`,
    surahNum,
    ayahNum,
    arabic: stripBismillah(arData.data.text, surahNum, ayahNum),
    basmala: hasBasmalaHeader(surahNum, ayahNum),
    english,
    english2,
    transliteration: stripTranslitBismillah(translitData?.data?.text ?? null, surahNum, ayahNum),
    tafsir: tafsirData?.tafsir?.text || "",
  };
  ayahCache.set(key, out);
  if (ayahCache.size > MAX_CACHE) ayahCache.delete(ayahCache.keys().next().value);
  return out;
}

/** Warm the cache for the next ayah; failures are ignored. */
export function prefetchAyah(surahNum, ayahNum, edition, edition2) {
  fetchAyah(surahNum, ayahNum, undefined, edition, edition2).catch(() => {});
}

// ── Recitation audio ──────────────────────────────────────────────────────────

/** Reciters available on the AlQuran.cloud audio editions */
export const RECITERS = [
  { value: "ar.alafasy",            label: "Mishary Rashid Alafasy" },
  { value: "ar.abdulbasitmurattal", label: "Abdul Basit (Murattal)" },
  { value: "ar.abdurrahmaansudais", label: "Abdurrahmaan As-Sudais" },
  { value: "ar.husary",             label: "Mahmoud Khalil Al-Husary" },
  { value: "ar.husarymujawwad",     label: "Al-Husary (Mujawwad)" },
  { value: "ar.minshawi",           label: "Mohamed Siddiq Al-Minshawi" },
  { value: "ar.muhammadayyoub",     label: "Muhammad Ayyoub" },
  { value: "ar.shaatree",           label: "Abu Bakr Ash-Shaatree" },
];

export const DEFAULT_RECITER = "ar.alafasy";

/**
 * Fetch the recitation audio URLs for a single ayah.
 * Returns { primary, fallbacks } — `fallbacks` are alternate CDN mirrors that
 * AlQuran.cloud returns for the same recitation.
 */
export async function fetchAyahAudio(surahNum, ayahNum, signal, reciter = DEFAULT_RECITER) {
  const data = await getJSON(`${AQC}/ayah/${surahNum}:${ayahNum}/${reciter}`, signal);
  const primary = data?.data?.audio;
  if (!primary) throw new Error("No recitation available for this ayah");
  return { primary, fallbacks: data?.data?.audioSecondary ?? [] };
}
