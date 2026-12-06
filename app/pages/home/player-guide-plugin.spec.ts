import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadGuides } from "./player-guide-plugin.js";
import { SKILLS } from "./player/guide-file.js";

let root = "";
afterEach(() => rmSync(root, { recursive: true, force: true }));

function repo(files: Record<string, string>): string {
  root = mkdtempSync(join(tmpdir(), "pg-"));
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(join(abs, ".."), { recursive: true });
    writeFileSync(abs, text);
  }
  return root;
}

describe("loadGuides", () => {
  it("reads guides, skips templates and attaches the PC file's level", () => {
    const r = repo({
      "meta/player-guides/_template.md": "---\npc: x\n---\n",
      "meta/player-guides/Iggy.md": '---\npc: "Iggy"\nlevel: 5\n---\nbody',
      "historian/characters/pcs/Iggy.md": "---\nlevel: 6\n---\n",
    });
    const guides = loadGuides(r);
    expect(guides.map((g) => [g.file, g.pcLevel])).toEqual([["Iggy.md", 6]]);
    expect(guides[0].text).toContain("body");
  });

  it("attaches the completed sessions the PC was present for, flat or in a folder", () => {
    const session = (n: number, state: string, pcs: string[]) =>
      [
        "---",
        `state: ${state}`,
        `session_number: ${n}`,
        "pcs_present:",
        ...pcs.map((p) => `  - "${p}"`),
        "---",
        "",
      ].join("\n");
    const r = repo({
      "meta/player-guides/Iggy.md": '---\npc: "Iggy"\n---\n',
      "historian/sessions/Session 02 B.md": session(2, "completed", ["Luci"]),
      "historian/sessions/Session 03 C/Session 03 C.md": session(3, "completed", ["Iggy"]),
      "historian/sessions/Session 01 A.md": session(1, "completed", ["Iggy", "Luci"]),
      "historian/sessions/Session 04 D.md": session(4, "planned", ["Iggy"]),
      "historian/sessions/_stats.md": "---\n---\n",
    });
    expect(loadGuides(r)[0].sessionsPlayed).toEqual([1, 3]);
  });

  it("gives a null level when the PC file is missing", () => {
    const r = repo({ "meta/player-guides/Shaw.md": "---\npc: Shaw\n---\n" });
    expect(loadGuides(r)[0].pcLevel).toBeNull();
  });

  it("falls back to a companion's creature file for stats, with no level", () => {
    const pairs = (key: string, entries: [string, number][]) => [
      `${key}:`,
      ...entries.map(([k, v]) => `  ${k}: ${v}`),
    ];
    const creature = [
      "---",
      "ac: 13",
      ...pairs("abilities", [
        ["str", 3],
        ["dex", 16],
        ["con", 15],
        ["int", 5],
        ["wis", 14],
        ["cha", 7],
      ]),
      ...pairs("saves", [
        ["str", -4],
        ["dex", 3],
        ["con", 2],
        ["int", -3],
        ["wis", 2],
        ["cha", -2],
      ]),
      ...pairs(
        "skills",
        SKILLS.map((s) => [s.key, 0]),
      ),
      "---",
      "",
    ].join("\n");
    const r = repo({
      "meta/player-guides/Bosco.md": '---\npc: "Bosco"\n---\n',
      "historian/creatures/Bosco.md": creature,
    });
    const [g] = loadGuides(r);
    expect(g.pcLevel).toBeNull();
    expect(g.stats?.ac).toBe(13);
    expect(g.stats?.abilities.dex).toBe(16);
    expect(g.statsProblem).toBeNull();
  });

  it("prefers the PC file, and names the file whose stats are malformed", () => {
    const r = repo({
      "meta/player-guides/Iggy.md": '---\npc: "Iggy"\n---\n',
      "historian/characters/pcs/Iggy.md": "---\nlevel: 6\nac: 15\n---\n",
      "historian/creatures/Iggy.md": "---\nac: 99\n---\n",
    });
    const [g] = loadGuides(r);
    expect(g.pcLevel).toBe(6);
    expect(g.statsProblem).toMatch(
      /^missing abilities, skills, saves .*\(in historian\/characters\/pcs\/Iggy\.md\)$/,
    );
  });

  it("returns no guides when the folder is missing", () => {
    expect(loadGuides(repo({ "x.md": "" }))).toEqual([]);
  });
});
