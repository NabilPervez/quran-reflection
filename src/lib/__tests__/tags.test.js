import { describe, it, expect } from "vitest";
import { insertPrompt, tagChoices, pushRecentTags, CATEGORIES } from "../tags";
import { splitHighlight } from "../text";

describe("prompts and tags", () => {
  it("inserts a prompt on its own or as a new paragraph", () => {
    expect(insertPrompt("", "A dua from this ayah:")).toBe("A dua from this ayah:\n");
    expect(insertPrompt("First thought.  \n", "A question to look up:")).toBe("First thought.\n\nA question to look up:\n");
  });
  it("offers selected + recent first, everything when expanded", () => {
    const c = tagChoices({ selected: ["Gratitude"], recent: ["Gratitude", "Character", "Questions"], custom: ["Ramadan 2027"] });
    expect(c).toEqual(["Gratitude", "Character", "Questions"]);
    const all = tagChoices({ selected: [], recent: [], custom: ["Ramadan 2027"], expanded: true });
    expect(all).toHaveLength(CATEGORIES.length + 1);
    expect(all).toContain("Ramadan 2027");
  });
  it("keeps recent tags unique, newest first, max 8", () => {
    const next = pushRecentTags(["B", "A"], ["A", "C", "D", "E", "F", "G", "H", "I"]);
    expect(next).toEqual(["B", "A", "C", "D", "E", "F", "G", "H"]);
  });
});

describe("splitHighlight", () => {
  it("marks every case-insensitive match", () => {
    expect(splitHighlight("Patience and patience", "PATIENCE")).toEqual([
      { t: "Patience", hit: true }, { t: " and ", hit: false }, { t: "patience", hit: true },
    ]);
    expect(splitHighlight("abc", "")).toEqual([{ t: "abc", hit: false }]);
  });
});
