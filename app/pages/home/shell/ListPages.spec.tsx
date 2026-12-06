// @vitest-environment happy-dom
// The real list pages (sessions, mysteries, reputation, maps) inside the real routes,
// fed a stubbed /__lists.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { EntityRef, Reputation } from "../session/types.js";
import { campaignsOf } from "./campaigns.js";
import type { ListsData } from "./lists.js";
import { appRoutes, type Pages } from "./routes.js";

const PLAYED = "historian/sessions/Session 5 Ferry/Session 5 Ferry.md";
const ref = (name: string, path: string): EntityRef => ({
  name,
  type: "session",
  subtype: "",
  description: "",
  campaign: "homebrew",
  aliases: [],
  path,
});

const track = (score: number, tier: string) => ({ score, gain: 0, tier, rank: 1, up: false });
const REP: Reputation = {
  session: 5,
  campaign: "homebrew",
  partyFame: 1200,
  partyTier: "Talked About",
  pcs: [
    { pc: "Shaw", fame: track(900, "Noticed"), infamy: track(0, ""), local: [], deeds: [] },
    {
      pc: "Ilse",
      fame: track(300, "Unknown"),
      infamy: track(50, "Whispered"),
      local: [],
      deeds: [],
    },
  ],
  crossings: [],
  warnings: [],
};

const LISTS: ListsData = {
  world: "homebrew",
  sessions: [
    {
      name: "Session 6 Bridge",
      number: 6,
      date: "2026-12-09",
      state: "planned",
      description: "Cross the bridge.",
      cliffhanger: "",
      path: "scheduler/sessions/Session 6 Bridge/Session 6 Bridge.md",
      cards: [],
    },
    {
      name: "Session 5 Ferry",
      number: 5,
      date: "2026-12-02",
      state: "played",
      description: "",
      cliffhanger: "The ferryman *vanished*.",
      path: PLAYED,
      cards: [
        { path: "handouts/toll.html", title: "Toll Token", url: "https://example.test/toll" },
        { path: "handouts/map.html", title: "River Map", url: "" },
      ],
    },
  ],
  mysteries: {
    open: [{ title: "Who paid the ferryman?", md: "The reeve, in silver." }],
    answered: [{ title: "Where is the bell?", md: "Under the mill." }],
  },
  reputation: REP,
  maps: [
    {
      title: "Locations",
      items: [
        {
          title: "Mill",
          path: "maps/locations/mill-vtt.webp",
          key: "maps/locations/mill-key.webp",
        },
      ],
    },
  ],
};

let lists: ListsData = LISTS;
const asked: string[] = [];

const pages: Pages = {
  Timeline: () => <p>timeline</p>,
  home: async () => ({ Component: () => <p>home</p> }),
  run: async () => ({ Component: () => <p data-testid="run">runner</p> }),
  players: async () => ({ Component: () => <p>guides</p> }),
  entity: async () => ({ Component: () => <p data-testid="entity">entity</p> }),
  sessions: () => import("./SessionsPage.js"),
  mysteries: () => import("./MysteriesPage.js"),
  reputation: () => import("./ReputationPage.js"),
  maps: () => import("./MapsPage.js"),
  entities: async () => ({ root: "/repo", entities: [ref("Session 5 Ferry", PLAYED)] }),
};

const CAMPAIGNS = campaignsOf({
  calendar: null,
  events: [],
  campaigns: [
    { slug: "homebrew", label: "Redwater", active: true },
    { slug: "strahd", label: "Curse of Strahd", active: false },
  ],
});

function open(url: string) {
  const router = createMemoryRouter(appRoutes(CAMPAIGNS, pages), { initialEntries: [url] });
  render(<RouterProvider router={router} />);
  return router;
}

beforeAll(
  () =>
    Promise.all([
      import("./SessionsPage.js"),
      import("./MysteriesPage.js"),
      import("./ReputationPage.js"),
      import("./MapsPage.js"),
    ]),
  30_000,
);
beforeEach(() => {
  lists = LISTS;
  asked.length = 0;
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    if (url.startsWith("/__lists")) return Response.json(lists);
    return new Response("");
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the sessions page", () => {
  it("asks for its campaign's world and lists planned before played", async () => {
    open("/redwater/sessions");
    await screen.findByText("Session 6 Bridge");
    expect(asked).toContain("/__lists?world=homebrew");
    const rows = screen.getAllByRole("row").map((r) => r.textContent ?? "");
    expect(rows.findIndex((r) => r.includes("Bridge"))).toBeLessThan(
      rows.findIndex((r) => r.includes("Ferry")),
    );
  });

  it("runs a planned session and links a played one to its page", async () => {
    const router = open("/redwater/sessions");
    const page = await screen.findByRole("link", { name: "Session 5 Ferry" });
    expect(page.getAttribute("href")).toBe("/redwater/session/session-5-ferry");
    fireEvent.click(screen.getByRole("link", { name: "Run it" }));
    await screen.findByTestId("run");
    expect(router.state.location.pathname).toBe("/redwater/run/6");
  });

  it("shows the cliffhanger and links published cards only", async () => {
    open("/redwater/sessions");
    await screen.findByText("vanished");
    expect(screen.getByRole("link", { name: "Toll Token" }).getAttribute("href")).toBe(
      "https://example.test/toll",
    );
    expect(screen.queryByRole("link", { name: "River Map" })).toBeNull();
    expect(screen.getByText("River Map")).toBeTruthy();
  });
});

describe("the mysteries page", () => {
  it("folds each answer under its question, open then answered", async () => {
    open("/redwater/mysteries");
    expect(await screen.findByText("Who paid the ferryman?")).toBeTruthy();
    expect(screen.getByText("The reeve, in silver.")).toBeTruthy();
    expect(screen.getByText("Open (1)")).toBeTruthy();
    expect(screen.getByText("Answered (1)")).toBeTruthy();
  });

  it("says so for a world with no answer key", async () => {
    lists = { ...LISTS, world: "strahd", mysteries: null };
    open("/curse-of-strahd/mysteries");
    expect(await screen.findByText(/no mysteries answer key/)).toBeTruthy();
  });
});

describe("the reputation page", () => {
  it("shows every PC, moved or not", async () => {
    open("/redwater/reputation");
    expect(await screen.findByText("Shaw")).toBeTruthy();
    expect(screen.getByText("Ilse")).toBeTruthy();
    expect(screen.getByText("Talked About")).toBeTruthy();
  });

  it("says so with no deeds scored", async () => {
    lists = { ...LISTS, reputation: null };
    open("/redwater/reputation");
    expect(await screen.findByText(/No deeds scored/)).toBeTruthy();
  });
});

describe("the maps page", () => {
  it("shows each map from /__map with its key, and the handouts", async () => {
    open("/redwater/maps");
    const img = await screen.findByRole("img", { name: "Mill" });
    expect(img.getAttribute("src")).toBe(
      `/__map?path=${encodeURIComponent("maps/locations/mill-vtt.webp")}`,
    );
    expect(screen.getByRole("link", { name: "Key" }).getAttribute("href")).toContain("mill-key");
    expect(screen.getByRole("link", { name: "Toll Token" })).toBeTruthy();
  });

  it("says how to fetch maps when there are none", async () => {
    lists = { ...LISTS, maps: [], sessions: [] };
    open("/redwater/maps");
    expect(await screen.findByText(/fetch-maps\.py/)).toBeTruthy();
  });
});
