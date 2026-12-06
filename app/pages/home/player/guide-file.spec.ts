import { describe, expect, it } from "vitest";
import {
  frontmatterList,
  frontmatterValue,
  isBehind,
  frontmatterMap,
  isSessionsBehind,
  parseGuide,
  pcStats,
  sessionsSince,
  spellcastingOf,
  SKILLS,
} from "./guide-file.js";

const TEXT = [
  "---",
  'pc: "Iggy"',
  'player: "Jeff"',
  "level: 5",
  "guide_confirmed: 35",
  "empty:",
  "---",
  "Intro.",
  "",
  "## Turn",
  "- Attack",
].join("\n");

describe("frontmatterValue", () => {
  it("reads and unquotes a scalar", () => {
    expect(frontmatterValue(TEXT, "pc")).toBe("Iggy");
    expect(frontmatterValue(TEXT, "level")).toBe("5");
  });

  it("returns null for missing or empty keys and for text without frontmatter", () => {
    expect(frontmatterValue(TEXT, "nope")).toBeNull();
    expect(frontmatterValue(TEXT, "empty")).toBeNull();
    expect(frontmatterValue("level: 5", "level")).toBeNull();
  });
});

describe("parseGuide", () => {
  it("builds the guide from frontmatter and body", () => {
    const g = parseGuide({ file: "Iggy.md", text: TEXT, pcLevel: 6, sessionsPlayed: [] });
    expect(g).toMatchObject({ pc: "Iggy", player: "Jeff", level: 5, pcLevel: 6, confirmed: "35" });
    expect(g).not.toHaveProperty("intro");
    expect(g.sections.map((s) => s.title)).toEqual(["Turn"]);
  });

  it("falls back to the file name for the PC and null for a bad level", () => {
    const g = parseGuide({
      file: "Shaw.md",
      text: "---\nlevel: five\n---\n",
      pcLevel: null,
      sessionsPlayed: [],
    });
    expect(g.pc).toBe("Shaw");
    expect(g.level).toBeNull();
  });
});

describe("isBehind", () => {
  it("is true only when the PC file's level is past the guide's", () => {
    expect(isBehind({ level: 5, pcLevel: 6 })).toBe(true);
    expect(isBehind({ level: 5, pcLevel: 5 })).toBe(false);
    expect(isBehind({ level: null, pcLevel: 6 })).toBe(false);
    expect(isBehind({ level: 5, pcLevel: null })).toBe(false);
  });
});

describe("frontmatterList", () => {
  const text = ["---", "pcs_present:", '  - "Iggy"', "  - Luci", "act: x", "---", "body"].join(
    "\n",
  );
  it("reads a list's items, unquoted, and stops at the next key", () => {
    expect(frontmatterList(text, "pcs_present")).toEqual(["Iggy", "Luci"]);
  });
  it("is empty for a missing key or a scalar", () => {
    expect(frontmatterList(text, "beats")).toEqual([]);
    expect(frontmatterList(text, "act")).toEqual([]);
  });
});

describe("sessionsSince and isSessionsBehind", () => {
  it("lists the sessions the PC played after guide_confirmed", () => {
    expect(sessionsSince({ confirmed: "35", sessionsPlayed: [34, 35, 36, 38] })).toEqual([36, 38]);
  });
  it("counts every played session when guide_confirmed is unset", () => {
    expect(sessionsSince({ confirmed: "", sessionsPlayed: [1, 2] })).toEqual([1, 2]);
  });
  it("is stale from two missed sessions, not one", () => {
    expect(isSessionsBehind({ confirmed: "35", sessionsPlayed: [35, 36] })).toBe(false);
    expect(isSessionsBehind({ confirmed: "35", sessionsPlayed: [35, 36, 37] })).toBe(true);
  });
});

const SKILL_LINES = SKILLS.map((sk, i) => `  ${sk.key}: ${i - 2}`);

const SAVE_LINES = ["  str: 0", "  dex: 5", "  con: 2", "  int: 0", "  wis: 2", "  cha: 7"];

function pcText(
  abilities: string[],
  skills: string[] = SKILL_LINES,
  { ac = "17", saves = SAVE_LINES }: { ac?: string; saves?: string[] } = {},
): string {
  return [
    "---",
    "level: 5",
    "abilities:",
    ...abilities,
    "skills:",
    ...skills,
    `ac: ${ac}`,
    "saves:",
    ...saves,
    "spotlight: normal",
    "---",
    "",
  ].join("\n");
}

const SIX = ["  str: 10", "  dex: 15", "  con: 15", "  int: 10", "  wis: 14", "  cha: 18"];

describe("frontmatterMap", () => {
  it("reads an indented block up to the next top-level key, and null when absent", () => {
    const map = frontmatterMap(pcText(SIX), "abilities");
    expect([...(map ?? [])]).toEqual([
      ["str", "10"],
      ["dex", "15"],
      ["con", "15"],
      ["int", "10"],
      ["wis", "14"],
      ["cha", "18"],
    ]);
    expect(frontmatterMap(pcText(SIX), "nope")).toBeNull();
  });

  it("rejects a line that isn't name: value, and a name listed twice", () => {
    expect(() => frontmatterMap(pcText([...SIX, "  - 3"]), "abilities")).toThrow(/"- 3"/);
    expect(() => frontmatterMap(pcText([...SIX, "  str: 11"]), "abilities")).toThrow(
      /str is listed twice/,
    );
  });
});

describe("pcStats", () => {
  it("reads all six scores, 18 skills, the AC and six saves as numbers", () => {
    const stats = pcStats(pcText(SIX));
    expect(stats?.abilities).toEqual({ str: 10, dex: 15, con: 15, int: 10, wis: 14, cha: 18 });
    expect(stats?.skills.athletics).toBe(-2);
    expect(stats?.skills.persuasion).toBe(15);
    expect(stats?.ac).toBe(17);
    expect(stats?.saves).toEqual({ str: 0, dex: 5, con: 2, int: 0, wis: 2, cha: 7 });
    expect(stats?.spellcasting).toEqual([]);
  });

  it("reads the optional spellcasting block, one entry per casting ability", () => {
    const text = pcText(SIX).replace(
      "spotlight:",
      'spellcasting:\n  cha: "DC 12, +4"\n  wis: "DC 13, +5"\nspotlight:',
    );
    expect(pcStats(text)?.spellcasting).toEqual([
      { ability: "cha", saveDc: 12, attack: 4 },
      { ability: "wis", saveDc: 13, attack: 5 },
    ]);
  });

  it("is null for a PC file with none of the stat fields", () => {
    expect(pcStats(TEXT)).toBeNull();
  });

  it("names every problem: missing, unknown and out-of-range keys, or half the pair", () => {
    expect(() => pcStats(pcText(SIX.slice(1)))).toThrow(/abilities: missing str/);
    expect(() => pcStats(pcText([...SIX, "  luck: 3"]))).toThrow(/unknown luck/);
    expect(() => pcStats(pcText(["  str: 0", ...SIX.slice(1)]))).toThrow(/str is "0", not 1..30/);
    expect(() => pcStats(pcText(SIX, [...SKILL_LINES.slice(1), "  athletics: x"]))).toThrow(
      /skills: athletics is "x"/,
    );
    const onlyAbilities = ["---", "abilities:", ...SIX, "---"].join("\n");
    expect(() => pcStats(onlyAbilities)).toThrow(/missing skills, ac, saves/);
    expect(() => pcStats(pcText(SIX, SKILL_LINES, { ac: "0" }))).toThrow(/ac is "0", not 1..40/);
    expect(() => pcStats(pcText(SIX, SKILL_LINES, { saves: SAVE_LINES.slice(1) }))).toThrow(
      /saves: missing str/,
    );
  });
});

describe("spellcastingOf", () => {
  it("is empty for a non-caster", () => {
    expect(spellcastingOf(null)).toEqual([]);
  });

  it("names every problem: unknown ability, wrong shape, DC not attack + 8, empty block", () => {
    const bad = new Map([
      ["luck", "DC 13, +5"],
      ["cha", "13 / +5"],
      ["wis", "DC 14, +5"],
    ]);
    expect(() => spellcastingOf(bad)).toThrow(
      /unknown luck; cha is "13 \/ \+5", not "DC 13, \+5"; wis DC 14 isn't attack \+5 \+ 8/,
    );
    expect(() => spellcastingOf(new Map())).toThrow(/is empty/);
  });
});
