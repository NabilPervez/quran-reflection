import { describe, it, expect } from "vitest";
import { dayKey, toMs, streaks, journalStats, readingStats, reflectionRate } from "../stats";

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();

describe("dayKey", () => {
  it("uses the local calendar day, not UTC", () => {
    // 11 pm local stays on the same day whatever the UTC offset is
    expect(dayKey(at(2026, 12, 13, 23))).toBe("2026-12-13");
    expect(dayKey(at(2026, 12, 13, 0))).toBe("2026-12-13");
  });
  it("accepts ISO strings and numeric strings from old records", () => {
    const ms = at(2026, 3, 4);
    expect(dayKey(new Date(ms).toISOString())).toBe("2026-03-04");
    expect(toMs(String(ms))).toBe(ms);
  });
});

describe("streaks", () => {
  it("counts the current run ending today or yesterday", () => {
    const days = new Set(["2026-12-11", "2026-12-12", "2026-12-13"]);
    expect(streaks(days, "2026-12-13")).toEqual({ current: 3, longest: 3 });
    expect(streaks(days, "2026-12-14").current).toBe(3);
    expect(streaks(days, "2026-12-15").current).toBe(0);
  });
  it("finds the longest run across month ends", () => {
    const days = new Set(["2026-01-30", "2026-01-31", "2026-02-01", "2026-02-05"]);
    expect(streaks(days, "2026-02-05")).toEqual({ current: 1, longest: 3 });
  });
});

describe("journalStats", () => {
  it("buckets reflections and favorites into the last 12 weeks", () => {
    const now = at(2026, 12, 13); // a Sunday
    const s = journalStats(
      [{ createdAt: at(2026, 12, 13), surahNumber: 2, tags: ["Gratitude"] }, { createdAt: at(2026, 12, 12), surahNumber: 2, tags: [] }],
      [{ createdAt: at(2026, 12, 6) }],
      now,
    );
    expect(s.weeks[11].refl).toBe(1); // Sunday 13th starts this week
    expect(s.weeks[10].refl).toBe(1); // Saturday 12th is last week
    expect(s.weeks[10].fav).toBe(1);
    expect(s.current).toBe(2);
    expect(s.topSurahs[0]).toMatchObject({ n: 2, c: 2 });
    expect(s.tags).toEqual([["Gratitude", 1]]);
  });
});

describe("readingStats", () => {
  it("counts unique ayahs, today, coverage and the 30-day series", () => {
    const now = at(2026, 12, 13);
    const log = [
      { date: "2026-12-13", verseKey: "1:1", dwellMs: 60000 },
      { date: "2026-12-13", verseKey: "1:2", dwellMs: 30000 },
      { date: "2026-12-12", verseKey: "1:1", dwellMs: 30000 },
    ];
    const r = readingStats(log, now);
    expect(r.uniqueAyahs).toBe(2);
    expect(r.today).toBe(2);
    expect(r.current).toBe(2);
    expect(r.last30).toHaveLength(30);
    expect(r.last30[29]).toMatchObject({ date: "2026-12-13", ayahs: 2 });
    expect(r.weekMinutes).toBe(2);
    expect(r.coverage[0]).toMatchObject({ n: 1, read: 2, count: 7 });
  });
  it("gives a reflection rate per 100 ayahs", () => {
    expect(reflectionRate(3, 60)).toBe(5);
    expect(reflectionRate(3, 0)).toBe(0);
  });
});
