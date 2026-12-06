// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { PlayerGuide } from "./PlayerGuide.js";
import { SKILLS, type GuideFile, type PcStats } from "./guide-file.js";

afterEach(cleanup);

function guide(
  pc: string,
  level: number,
  pcLevel: number | null,
  sessionsPlayed: number[] = [],
): GuideFile {
  const text = [
    "---",
    `pc: "${pc}"`,
    `level: ${level}`,
    "guide_confirmed: 35",
    "---",
    `${pc} intro.`,
    "",
    "## Turn",
    "",
    "### Action",
    "",
    `- **Attack:** ${pc} attacks with the rapier.`,
    "- **Command (1st):** one word.",
    "- **Bless (1st, concentration):** three allies. Tip: cast it first. Upcast: one more ally per slot level.",
    "- **Vicious Mockery (cantrip):** an insult.",
    "- Move first.",
    "",
    "#### Any creature can",
    "",
    "- **Dash:** double your speed.",
    "",
    "## Strategies",
    "",
    "### Flyers",
    "",
    "- **Team:** ground them.",
    "- **Me:** Command prone.",
    "",
    "### Casters",
    "",
    "- **Team:** close fast.",
    "- **Me:** Bless saves.",
    "",
    "## Build",
    "",
    `- **Next:** ${pc} levels`,
    "",
    "## Notes",
    "",
    "### To do",
    "",
    "- **Ask the DM (at the table):** about the sword.",
    "- **Fix the sheet:** Roll20 is behind.",
    "",
    "## Roleplay",
    "",
    "### Shaw",
    "",
    "- **Kneel to talk:** never joke about his height.",
  ].join("\n");
  return { file: `${pc}.md`, text, pcLevel, sessionsPlayed };
}

describe("PlayerGuide", () => {
  it("shows an empty state with no guides", () => {
    render(<PlayerGuide files={[]} />);
    expect(screen.getByText(/No player guides yet/)).toBeTruthy();
  });

  it("shows the first section's plays, not the text before it, and switches tabs", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    expect(screen.queryByText("Iggy intro.")).toBeNull();
    expect(screen.getByRole("button", { name: "Attack" })).toBeTruthy();
    expect(screen.getByText("Move first.")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Build/ }));
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Attack" })).toBeNull();
  });

  it("draws the PC's abilities and skills as radar charts, in the rail and the phone fold", () => {
    const skills = Object.fromEntries(SKILLS.map((sk) => [sk.key, 1])) as PcStats["skills"];
    const stats: PcStats = {
      abilities: { str: 10, dex: 15, con: 15, int: 10, wis: 14, cha: 18 },
      skills: { ...skills, persuasion: 10 },
      ac: 17,
      saves: { str: 0, dex: 5, con: 2, int: 0, wis: 2, cha: 7 },
      spellcasting: [],
    };
    render(<PlayerGuide files={[{ ...guide("Iggy", 5, 5), stats }]} />);
    const abilities = screen.getAllByRole("img", {
      name: /^Iggy's ability scores: STR 10 \(\+0\), DEX 15 \(\+2\)/,
    });
    expect(abilities).toHaveLength(2);
    expect(
      screen.getAllByRole("img", { name: /Iggy's skill modifiers: .*Persuasion \+10$/ }),
    ).toHaveLength(2);
    const left = screen.getByRole("complementary", { name: "Abilities and roleplay" });
    expect(within(left).getByRole("img", { name: /ability scores/ })).toBeTruthy();
    const right = screen.getByRole("complementary", { name: "Skills and notes" });
    expect(within(right).getByRole("img", { name: /skill modifiers/ })).toBeTruthy();
    // Both folds start open.
    const folds = left.querySelectorAll("details");
    expect(folds[0]?.open).toBe(true);
    expect(right.querySelector("details")?.open).toBe(true);
  });

  it("shows proficiency, AC and saves under the abilities chart, proficient saves marked", () => {
    const skills = Object.fromEntries(SKILLS.map((sk) => [sk.key, 1])) as PcStats["skills"];
    const stats: PcStats = {
      abilities: { str: 10, dex: 15, con: 15, int: 10, wis: 14, cha: 18 },
      skills,
      ac: 17,
      saves: { str: 0, dex: 5, con: 2, int: 0, wis: 2, cha: 7 },
      spellcasting: [{ ability: "cha", saveDc: 15, attack: 7 }],
    };
    const { rerender } = render(<PlayerGuide files={[{ ...guide("Iggy", 5, 5), stats }]} />);
    const left = screen.getByRole("complementary", { name: "Abilities and roleplay" });
    expect(left.textContent).toMatch(/\+3Prof/);
    expect(left.textContent).toMatch(/17AC/);
    expect(left.textContent).toMatch(/15SpellDC/);
    expect(left.textContent).toMatch(/\+7Spellatk/);
    // DEX +5 = +2 + 3 and CHA +7 = +4 + 3 are proficient; the others are not.
    const marked = [...left.querySelectorAll("[title$='save: proficient']")].map((e) =>
      e.getAttribute("title"),
    );
    expect(marked).toEqual(["DEX save: proficient", "CHA save: proficient"]);
    // Two casting abilities name the ability in each label (labels are two lines, so no space).
    const twoSources: PcStats = {
      ...stats,
      spellcasting: [
        { ability: "cha", saveDc: 12, attack: 4 },
        { ability: "wis", saveDc: 13, attack: 5 },
      ],
    };
    rerender(<PlayerGuide files={[{ ...guide("Iggy", 5, 5), stats: twoSources }]} />);
    expect(left.textContent).toMatch(/12CHADC\+4CHAatk13WISDC\+5WISatk/);
  });

  it("shows a companion's stats with no level: no Prof, no proficient saves, no warning", () => {
    const skills = Object.fromEntries(SKILLS.map((sk) => [sk.key, 0])) as PcStats["skills"];
    const stats: PcStats = {
      abilities: { str: 3, dex: 16, con: 15, int: 5, wis: 14, cha: 7 },
      skills: { ...skills, stealth: 5 },
      ac: 13,
      saves: { str: -4, dex: 3, con: 2, int: -3, wis: 2, cha: -2 },
      spellcasting: [],
    };
    const bosco = guide("Bosco", 1, null, [36, 37, 38]);
    const companion = { ...bosco, text: bosco.text.replace("level: 1\n", ""), stats };
    const { container } = render(<PlayerGuide files={[companion]} />);
    const left = screen.getByRole("complementary", { name: "Abilities and roleplay" });
    expect(
      within(left).getByRole("img", { name: /^Bosco's ability scores: STR 3 \(-4\)/ }),
    ).toBeTruthy();
    expect(left.textContent).toMatch(/13AC/);
    expect(left.textContent).not.toMatch(/Prof/);
    expect(left.querySelector("[title$='save: proficient']")).toBeNull();
    expect(screen.getAllByRole("img", { name: /Bosco's skill modifiers/ })).toHaveLength(2);
    // No level, so no level warning; the sessions warning still applies.
    expect(container.querySelector(".pg-stale")?.textContent).not.toMatch(/is level/);
  });

  it("shows no charts without stats, and says why when the PC file's are malformed", () => {
    const { rerender } = render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    expect(screen.queryByRole("img", { name: /ability scores/ })).toBeNull();
    rerender(
      <PlayerGuide files={[{ ...guide("Iggy", 5, 5), statsProblem: "abilities: missing str" }]} />,
    );
    expect(screen.getAllByText(/stats can't be shown: abilities: missing str/)).toHaveLength(2);
  });

  it("opens a play's text in place and closes it on a second tap", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    const attack = screen.getByRole("button", { name: "Attack" });
    expect(screen.queryByText(/attacks with the rapier/)).toBeNull();
    fireEvent.click(attack);
    expect(attack.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/attacks with the rapier/)).toBeTruthy();
    fireEvent.click(attack);
    expect(screen.queryByText(/attacks with the rapier/)).toBeNull();
  });

  it("keeps one play open at a time", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    fireEvent.click(screen.getByRole("button", { name: "Attack" }));
    fireEvent.click(screen.getByRole("button", { name: "Bless C" }));
    expect(screen.queryByText(/attacks with the rapier/)).toBeNull();
    expect(screen.getByText(/three allies/)).toBeTruthy();
  });

  it("marks a spell that needs concentration on its tile and in its open text", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    const bless = screen.getByRole("button", { name: "Bless C" });
    expect(screen.queryByRole("button", { name: /Attack C/ })).toBeNull();
    fireEvent.click(bless);
    expect(screen.getByText("concentration")).toBeTruthy();
    expect(screen.queryByText(/\(concentration\)/)).toBeNull();
  });

  it("names a spell's level in its open text and puts its upcasting on its own line", () => {
    const { container } = render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    fireEvent.click(screen.getByRole("button", { name: "Bless C" }));
    expect(container.querySelector(".pg-open-item")?.textContent).toMatch(/^Bless: 1st level/);
    expect(screen.queryByText(/three allies\. Upcast/)).toBeNull();
    expect(container.querySelector(".pg-upcast")?.textContent).toBe(
      "Upcast: one more ally per slot level.",
    );
    expect(container.querySelector(".pg-tip")?.textContent).toBe("Tip: cast it first.");
  });

  it("shows a #### divider by name inside its card, with its plays after it", () => {
    const { container } = render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    const runs = [...container.querySelectorAll(".pg-run")].map((r) => r.textContent);
    expect(runs).toEqual([
      "AttackSpellsCantripsVicious Mockery1st levelCommandBlessC",
      "Any creature canDash",
    ]);
  });

  it("lists a card's spells under Spells, one sublist per level from cantrips up", () => {
    const { container } = render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    const levels = [...container.querySelectorAll(".pg-level")].map((l) => [
      l.querySelector(".pg-level-title")?.textContent,
      [...l.querySelectorAll(".pg-tile")].map((t) => t.textContent),
    ]);
    expect(levels).toEqual([
      ["Cantrips", ["Vicious Mockery"]],
      ["1st level", ["Command", "BlessC"]],
    ]);
  });

  it("puts a favorite play first in its list, outlined, and remembers it", () => {
    localStorage.clear();
    const { container } = render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    fireEvent.click(screen.getByRole("button", { name: "Bless C" }));
    const star = screen.getByRole("button", { name: "Favorite" });
    expect(star.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(star);
    expect(screen.getByRole("button", { name: "Favorite" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    const firstRun = () =>
      [...container.querySelectorAll(".pg-level")][1].querySelectorAll(".pg-tile");
    expect([...firstRun()].map((t) => t.textContent)).toEqual(["BlessC", "Command"]);
    expect(firstRun()[0].classList.contains("pg-tile-fav")).toBe(true);
    expect(firstRun()[1].classList.contains("pg-tile-fav")).toBe(false);
    expect(JSON.parse(localStorage.getItem("player-guide/Iggy/favs") ?? "[]")).toHaveLength(1);
    cleanup();
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    expect(document.querySelector(".pg-tile-fav")?.textContent).toBe("BlessC");
  });

  it("shows one tile per enemy type when groups share their leads", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    fireEvent.click(screen.getByRole("tab", { name: /Strategies/ }));
    fireEvent.click(screen.getByRole("button", { name: "Flyers" }));
    expect(screen.getByText("ground them.")).toBeTruthy();
    expect(screen.getByText("Command prone.")).toBeTruthy();
  });

  it("searches every section and hides the tabs while searching", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    fireEvent.change(screen.getByLabelText("Find a play"), { target: { value: "bless" } });
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getByText("Turn › Action")).toBeTruthy();
    expect(screen.getByText("Strategies › Casters")).toBeTruthy();
    expect(screen.queryByText("Strategies › Flyers")).toBeNull();
  });

  it("opens the play by itself when a search finds only one", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    fireEvent.change(screen.getByLabelText("Find a play"), { target: { value: "rapier" } });
    expect(screen.getByRole("button", { name: "Attack" }).getAttribute("aria-expanded")).toBe(
      "true",
    );
    expect(screen.getByText("Iggy attacks with the rapier.")).toBeTruthy();
  });

  it("leaves plays shut when a search finds several", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    fireEvent.change(screen.getByLabelText("Find a play"), { target: { value: "bless" } });
    expect(screen.queryByText("three allies.")).toBeNull();
  });

  it("says so when a search finds nothing", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    fireEvent.change(screen.getByLabelText("Find a play"), { target: { value: "zzz" } });
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });

  it("warns when the PC file's level is past the guide's", () => {
    const { container } = render(<PlayerGuide files={[guide("Iggy", 5, 6)]} />);
    expect(container.querySelector(".pg-stale")?.textContent).toMatch(/level 6.*level 5/);
  });

  it("warns when the PC has played two or more sessions since guide_confirmed", () => {
    const { container } = render(<PlayerGuide files={[guide("Iggy", 5, 5, [35, 36, 37])]} />);
    const text = container.querySelector(".pg-stale")?.textContent ?? "";
    expect(text).toMatch(/session 35.*played 2 since \(36, 37\)/);
    expect(text).not.toMatch(/is level/);
  });

  it("shows no warning when the guide is current", () => {
    const { container } = render(<PlayerGuide files={[guide("Iggy", 5, 5, [35, 36])]} />);
    expect(container.querySelector(".pg-stale")).toBeNull();
  });

  it("picks between guides when there are several", () => {
    const files = [guide("Iggy", 5, 5), guide("Shaw", 5, 5)];
    function Hosted() {
      const [pc, setPc] = useState("Iggy");
      return <PlayerGuide files={files} pc={pc} onPick={setPc} />;
    }
    render(<Hosted />);
    fireEvent.change(screen.getByLabelText("Character"), { target: { value: "Shaw" } });
    expect(screen.getByRole("button", { name: "Attack" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Attack" }));
    expect(screen.getByText(/Shaw attacks/)).toBeTruthy();
  });

  it("keeps Notes out of the tabs and shows them as panels", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    expect(screen.queryByRole("tab", { name: "Notes" })).toBeNull();
    // Once folded above the search (phone), once in the side column (wide).
    expect(screen.getAllByRole("checkbox", { name: "Ask the DM", hidden: true })).toHaveLength(2);
    expect(screen.getAllByText("at the table")).toHaveLength(2);
  });

  it("starts each Notes panel folded and unfolds it from its heading", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    const todo = screen.getAllByRole("button", { name: "To do", hidden: true });
    expect(todo.map((b) => b.getAttribute("aria-expanded"))).toEqual(["false", "false"]);
    fireEvent.click(todo[1]);
    expect(todo[1].getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps Roleplay out of the tabs and the search, and shows it as panels", () => {
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    expect(screen.queryByRole("tab", { name: "Roleplay" })).toBeNull();
    expect(screen.getByRole("complementary", { name: "Abilities and roleplay" })).toBeTruthy();
    // Once folded above the search (phone), once in the side column (wide).
    // Each character's panel starts folded; its heading unfolds it.
    const shaw = screen.getAllByRole("button", { name: "Shaw", hidden: true });
    expect(shaw.map((b) => b.getAttribute("aria-expanded"))).toEqual(["false", "false"]);
    expect(screen.getAllByText("Kneel to talk")).toHaveLength(2);
    fireEvent.click(shaw[1]);
    expect(shaw[1].getAttribute("aria-expanded")).toBe("true");
    fireEvent.change(screen.getByLabelText("Find a play"), { target: { value: "kneel" } });
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });

  it("remembers a ticked to-do in this browser", () => {
    localStorage.clear();
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Fix the sheet", hidden: true })[0]);
    expect(localStorage.getItem("player-guide/Iggy/done")).toBe('["fix-the-sheet"]');
    cleanup();
    render(<PlayerGuide files={[guide("Iggy", 5, 5)]} />);
    const boxes = screen.getAllByRole("checkbox", { name: "Fix the sheet", hidden: true });
    expect(boxes.every((b) => (b as HTMLInputElement).checked)).toBe(true);
  });
});
