// @vitest-environment happy-dom
// The real campaign home inside the real routes: the next session to run, the last
// one played, the party to their guides, the Do soon list with peeking wikilinks.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { EntityRef } from "../session/types.js";
import { campaignsOf } from "./campaigns.js";
import type { HomeData, PrepItem } from "./home.js";
import { appRoutes, type Pages } from "./routes.js";
import { useTrailStep } from "./Trail.js";

const ref = (name: string, type: string, path: string): EntityRef => ({
  name,
  type,
  subtype: "",
  description: "",
  campaign: "homebrew",
  aliases: [],
  path,
});
const LAST_PATH = "historian/sessions/Session 35 Ledger/Session 35 Ledger.md";

const HOME: HomeData = {
  world: "homebrew",
  next: [
    {
      name: "Session 36 Bridge",
      number: 36,
      date: "2026-12-02",
      description: "Shaw speaks.",
      path: "scheduler/sessions/Session 36 Bridge/Session 36 Bridge.md",
    },
    {
      name: "Session 37 Road",
      number: 37,
      date: "2026-12-09",
      description: "",
      path: "scheduler/sessions/Session 37 Road/Session 37 Road.md",
    },
  ],
  last: {
    name: "Session 35 Ledger",
    number: 35,
    date: "2026-11-24",
    description: "",
    recap: "The reeve rode in.",
    cliffhanger: "Shaw holds out a letter.",
    path: LAST_PATH,
  },
  party: [
    {
      name: "Shaw Proudfoot",
      player: "[[Tyler]]",
      raceClass: "Halfling Rogue",
      level: "5",
      state: "active",
      path: "historian/characters/pcs/Shaw Proudfoot.md",
    },
    {
      name: "Dip",
      player: "",
      raceClass: "",
      level: "",
      state: "away",
      path: "historian/characters/pcs/Dip.md",
    },
  ],
  prep: [
    {
      title: "Ben's run",
      items: [
        {
          ...item("71", "together", "Ben + Tyler", "settle [[Shaw Proudfoot]]'s bridge"),
          title: "Shaw's bridge",
        },
        item("97", "do", "Ben", "ask the **three**"),
      ],
    },
    {
      title: "Build",
      items: [
        item("8", "do", "Jeff", "build the battlemap"),
        { ...item("11", "together", "Jeff", "the base card"), note: "parked with Redwater" },
        { ...item("6", "fyi", "anyone", "no retune"), people: [], note: "FYI" },
      ],
    },
  ],
};

function item(number: string, kind: PrepItem["kind"], who: string, text: string): PrepItem {
  return { number, kind, who, people: who.split(" + "), note: "", title: "", text };
}

function EntityStub() {
  useTrailStep("Ledger");
  return <p>entity</p>;
}

let home: HomeData = HOME;
const asked: string[] = [];

const pages: Pages = {
  Timeline: () => <p data-testid="timeline">timeline</p>,
  home: () => import("./HomePage.js"),
  run: async () => ({ Component: () => <p data-testid="run">runner</p> }),
  players: async () => ({ Component: () => <p data-testid="players">guides</p> }),
  entity: async () => ({ Component: EntityStub }),
  sessions: async () => ({ Component: () => null }),
  mysteries: async () => ({ Component: () => null }),
  reputation: async () => ({ Component: () => null }),
  maps: async () => ({ Component: () => null }),
  entities: async () => ({
    root: "/repo",
    entities: [
      ref("Session 35 Ledger", "session", LAST_PATH),
      ref("Shaw Proudfoot", "character", "historian/characters/pcs/Shaw Proudfoot.md"),
    ],
  }),
};

const CAMPAIGNS = campaignsOf({
  calendar: null,
  events: [],
  campaigns: [{ slug: "homebrew", label: "Redwater", active: true }],
});

function open(url: string) {
  const router = createMemoryRouter(appRoutes(CAMPAIGNS, pages), { initialEntries: [url] });
  render(<RouterProvider router={router} />);
  return router;
}
const card = (title: string) =>
  screen.getByRole("heading", { name: title }).closest<HTMLElement>("section, article, div")!;

beforeAll(() => import("./HomePage.js"), 30_000);
beforeEach(() => {
  home = HOME;
  asked.length = 0;
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    if (url.startsWith("/__home")) return Response.json(home);
    return new Response("A halfling with a letter.");
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the campaign home", () => {
  it("asks for its campaign's world", async () => {
    open("/redwater");
    await screen.findByText("Session 36 Bridge");
    expect(asked).toContain("/__home?world=homebrew");
  });

  it("shows the next session with a link to run it, and the ones after", async () => {
    const router = open("/redwater");
    await screen.findByText("Session 36 Bridge");
    expect(screen.getByText("Next · planned for 2026-12-02")).toBeTruthy();
    expect(screen.getByText("Then Session 37 Road · 2026-12-09")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Run it" }));
    await screen.findByTestId("run");
    expect(router.state.location.pathname).toBe("/redwater/run/36");
  });

  it("shows where the last session left off, linked to its page for the recap", async () => {
    open("/redwater");
    const link = await screen.findByRole("link", { name: "Session 35 Ledger" });
    expect(link.getAttribute("href")).toBe("/redwater/session/session-35-ledger");
    expect(screen.getByText("Shaw holds out a letter.")).toBeTruthy();
    expect(screen.queryByText("The reeve rode in.")).toBeNull();
  });

  it("falls back to the recap when the last session has no cliffhanger", async () => {
    home = { ...HOME, last: { ...HOME.last!, cliffhanger: "" } };
    open("/redwater");
    expect(await screen.findByText("The reeve rode in.")).toBeTruthy();
  });

  it("links the party to their guides, the ones away last", async () => {
    home = { ...HOME, party: [...HOME.party].reverse() };
    open("/redwater");
    await screen.findByText("Halfling Rogue · level 5");
    const party = within(card("Party"));
    const shaw = party.getByRole("link", { name: "Shaw Proudfoot" });
    expect(shaw.getAttribute("href")).toBe("/players/shaw-proudfoot");
    expect(party.getByText("Tyler")).toBeTruthy();
    expect(party.getAllByRole("link").map((a) => a.textContent)).toEqual(["Shaw Proudfoot", "Dip"]);
    expect(party.getByText("away")).toBeTruthy();
  });

  it("names a level the whole party shares once, in the title", async () => {
    const [shaw, dip] = HOME.party;
    home = { ...HOME, party: [shaw!, { ...dip!, level: "5" }] };
    open("/redwater");
    await screen.findByText("Halfling Rogue");
    expect(card("Party · level 5")).toBeTruthy();
  });

  it("shows the open Do soon items one line each, parked and FYI held back", async () => {
    open("/redwater");
    await screen.findByText("Ben's run");
    const still = within(card("Still open · 3"));
    const row = (head: string) => still.getByText(head).closest("summary")!;
    expect(row("Shaw's bridge").textContent).toBe(
      "71BenTylerShaw's bridge · settle Shaw Proudfoot's bridge",
    );
    expect(row("Ask the three").textContent).toBe("97BenAsk the three");
    expect(still.queryByText(/the base card/i)).toBeNull();
    expect(still.queryByText(/no retune/i)).toBeNull();
    fireEvent.click(still.getByRole("button", { name: "Parked & FYI 2" }));
    expect(row("The base card").textContent).toContain("parked with Redwater");
    expect(row("No retune").textContent).toBe("6anyoneNo retuneFYI");
  });

  it("shows two people on an item, then how many more", async () => {
    const many = { ...item("9", "do", "Ben", "map"), people: ["Ben", "Kellan", "Paul", "Miguel"] };
    home = { ...HOME, prep: [{ title: "Maps", items: [many] }] };
    open("/redwater");
    const row = (await screen.findByText("Map")).closest("summary")!;
    expect(row.textContent).toBe("9BenKellan+2Map");
  });

  it("narrows the items to one person, busiest first", async () => {
    open("/redwater");
    await screen.findByText("Ben's run");
    const still = within(card("Still open · 3"));
    const chips = still.getAllByRole("button").map((b) => b.textContent);
    expect(chips).toEqual(["Everyone", "Ben 2", "Jeff 1", "Tyler 1", "Parked & FYI 2"]);
    fireEvent.click(still.getByRole("button", { name: "Jeff 1" }));
    expect(still.queryByText("Ben's run")).toBeNull();
    expect(still.getByText("Build the battlemap")).toBeTruthy();
    fireEvent.click(still.getByRole("button", { name: "Everyone" }));
    expect(still.getByText("Ben's run")).toBeTruthy();
  });

  it("opens an item to its whole text, its wikilinks peeking", async () => {
    open("/redwater");
    await screen.findByText("Ben's run");
    const still = within(card("Still open · 3"));
    fireEvent.click(still.getByText("Shaw's bridge"));
    fireEvent.click(still.getByRole("link", { name: "Shaw Proudfoot" }));
    const peek = await screen.findByRole("complementary", { name: "Peek" });
    expect(await within(peek).findByText("A halfling with a letter.")).toBeTruthy();
  });

  it("says so when nothing is planned or played", async () => {
    home = { ...HOME, next: [], last: null, party: [], prep: [] };
    open("/redwater");
    expect(await screen.findByText("Nothing planned.")).toBeTruthy();
    expect(screen.getByText("Nothing played yet.")).toBeTruthy();
    expect(screen.getByText("No PCs in this world.")).toBeTruthy();
    expect(screen.getByText("Nothing to do soon.")).toBeTruthy();
  });

  it("puts Home on the trail", async () => {
    open("/redwater");
    fireEvent.click(await screen.findByRole("link", { name: "Session 35 Ledger" }));
    const trail = await screen.findByRole("navigation", { name: "Trail" });
    expect(trail.textContent).toContain("Home");
  });
});
