import { describe, it, expect } from "vitest";
import { pickRevisit, ageLabel, weeklyReview } from "../revisit";

const at = (y, m, d) => new Date(y, m - 1, d, 10).getTime();

describe("pickRevisit", () => {
  const entries = [
    { id: 1, createdAt: at(2026, 12, 12) },  // 1 day
    { id: 2, createdAt: at(2026, 11, 13) },  // 30 days
    { id: 3, createdAt: at(2026, 12, 1) },   // 12 days, not scheduled
    { id: 4, createdAt: at(2026, 12, 12), parentId: 2 },
  ];
  it("prefers the oldest scheduled note due today", () => {
    expect(pickRevisit(entries, "2026-12-13")).toMatchObject({ entry: { id: 2 }, age: 30, due: true });
  });
  it("falls back to an older note, rotating by day", () => {
    const r = pickRevisit([entries[2]], "2026-12-13");
    expect(r).toMatchObject({ entry: { id: 3 }, due: false });
  });
  it("returns null when everything is too new", () => {
    expect(pickRevisit([{ id: 9, createdAt: at(2026, 12, 13) }], "2026-12-13")).toBeNull();
  });
  it("can skip a note already shown", () => {
    expect(pickRevisit(entries, "2026-12-13", [2]).entry.id).toBe(1);
  });
});

describe("ageLabel", () => {
  it("reads naturally", () => {
    expect(ageLabel(1)).toBe("yesterday");
    expect(ageLabel(7)).toBe("7 days ago");
    expect(ageLabel(30)).toBe("4 weeks ago");
    expect(ageLabel(90)).toBe("3 months ago");
    expect(ageLabel(365)).toBe("a year ago");
  });
});

describe("weeklyReview", () => {
  it("counts this week and picks a lesson to act on", () => {
    const now = at(2026, 12, 18); // Friday; week starts Sunday 13th
    const r = weeklyReview(
      [{ createdAt: at(2026, 12, 14), type: "reflection", tags: ["Gratitude"] }, { createdAt: at(2026, 12, 15), type: "lesson", tags: ["Gratitude", "Character"] }, { createdAt: at(2026, 12, 10), type: "lesson" }],
      [{ date: "2026-12-14" }, { date: "2026-12-12" }],
      now,
    );
    expect(r).toMatchObject({ notes: 2, ayahs: 1, topTags: ["Gratitude", "Character"] });
    expect(r.act.type).toBe("lesson");
  });
});
