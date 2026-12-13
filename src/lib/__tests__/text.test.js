import { describe, it, expect } from "vitest";
import { stripBismillah, stripTranslitBismillah, hasBasmalaHeader, bareArabic, plainText } from "../text";

// Shape of AlQuran.cloud quran-uthmani for 2:1 (Bismillah + الٓمٓ)
const B = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

describe("stripBismillah", () => {
  it("removes the Bismillah from ayah 1 of Al-Baqarah", () => {
    expect(stripBismillah(`${B} الٓمٓ`, 2, 1)).toBe("الٓمٓ");
  });
  it("keeps Al-Fatihah 1:1, where the Bismillah is the ayah", () => {
    expect(stripBismillah(B, 1, 1)).toBe(B);
  });
  it("leaves At-Tawbah and later ayahs alone", () => {
    expect(stripBismillah(`${B} بَرَآءَةٌ`, 9, 1)).toBe(`${B} بَرَآءَةٌ`);
    expect(stripBismillah(`${B} الٓمٓ`, 2, 2)).toBe(`${B} الٓمٓ`);
  });
  it("handles the shadda-on-ba variant some surahs carry", () => {
    expect(stripBismillah("بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ وَٱلتِّينِ وَٱلزَّيْتُونِ", 95, 1)).toBe("وَٱلتِّينِ وَٱلزَّيْتُونِ");
  });
  it("does not cut an ayah that merely starts with بسم", () => {
    const t = "بِسْمِ رَبِّكَ ٱلَّذِى خَلَقَ";
    expect(stripBismillah(t, 96, 1)).toBe(t);
  });
  it("normalises harakat and alif wasla", () => {
    expect(bareArabic("ٱلرَّحْمَٰنِ")).toBe("الرحمن");
  });
});

describe("stripTranslitBismillah", () => {
  it("removes a transliterated Bismillah when present", () => {
    expect(stripTranslitBismillah("Bismi Allahi alrrahmani alrraheemi Alif-lam-meem", 2, 1)).toBe("Alif-lam-meem");
  });
  it("leaves text without one", () => {
    expect(stripTranslitBismillah("Alif-lam-meem", 2, 1)).toBe("Alif-lam-meem");
  });
});

describe("hasBasmalaHeader", () => {
  it("is true for ayah 1 except surahs 1 and 9", () => {
    expect(hasBasmalaHeader(2, 1)).toBe(true);
    expect(hasBasmalaHeader(1, 1)).toBe(false);
    expect(hasBasmalaHeader(9, 1)).toBe(false);
    expect(hasBasmalaHeader(2, 5)).toBe(false);
  });
});

describe("plainText", () => {
  it("strips footnote markers and tags", () => {
    expect(plainText('He is the Living<sup foot_note="1">1</sup>, the <i>Eternal</i>')).toBe("He is the Living, the Eternal");
  });
});
