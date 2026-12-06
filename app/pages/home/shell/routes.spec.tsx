// @vitest-environment happy-dom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, data, RouterProvider, useLoaderData, useParams } from "react-router";
import type { EntityRef } from "../session/types.js";
import { campaignsOf, type Campaign } from "./campaigns.js";
import type { EntityPageData } from "./EntityPage.js";
import type { HomePageData } from "./HomePage.js";
import type { ListPageData } from "./ListPage.js";
import { appRoutes, type Pages } from "./routes.js";

// Stand-in pages: the real ones read virtual data modules.
// The runner stub's loader knows sessions 1 and 9; the timeline stub shows its
// tab and flips it; the entity stub shows the entity its loader found; the home
// stub shows the world its loader asked /__home for.
const pages: Pages = {
  Timeline: ({ world, view, onView }) => (
    <button data-testid="home" onClick={() => onView(view === "world" ? "tracks" : "world")}>
      {`home:${world ?? "all"}:${view}`}
    </button>
  ),
  home: async () => ({
    Component: () => (
      <p data-testid="campaign-home">
        campaign-home:{(useLoaderData() as HomePageData).home.world || "all"}
      </p>
    ),
  }),
  run: async () => ({
    loader: ({ params }) => {
      if (params.session && !["1", "9"].includes(params.session))
        throw data("none", { status: 404 });
      return params.session ?? "default";
    },
    Component: () => <p data-testid="run">runner:{String(useLoaderData())}</p>,
  }),
  players: async () => ({
    Component: () => <p data-testid="players">guides:{useParams().pc ?? "first"}</p>,
  }),
  entity: async () => ({
    Component: () => (
      <p data-testid="entity">entity:{(useLoaderData() as EntityPageData).entry.ref.name}</p>
    ),
  }),
  sessions: listStub("sessions"),
  mysteries: listStub("mysteries"),
  reputation: listStub("reputation"),
  maps: listStub("maps"),
  entities: async () => ({ root: "/repo", entities: ENTITIES }),
};

// A list page stub: its name and the world its loader asked /__lists for.
function listStub(name: string) {
  return async () => ({
    Component: () => (
      <p data-testid="list">
        {name}:{(useLoaderData() as ListPageData).lists.world || "all"}
      </p>
    ),
  });
}

const ref = (name: string, type: string, campaign = "", aliases: string[] = []): EntityRef => ({
  name,
  type,
  subtype: "",
  description: "",
  campaign,
  aliases,
  path: `data/${name}.md`,
});
const ENTITIES = [
  ref("Castle Ravenloft", "location", "strahd"),
  ref("Redwater Docks", "location", "homebrew", ["The Docks"]),
  ref("Goblin", "monster"),
];

const CAMPAIGNS = campaignsOf({
  calendar: null,
  events: [],
  campaigns: [
    { slug: "strahd", label: "Curse of Strahd", active: false },
    { slug: "homebrew", label: "Redwater", active: false },
    { slug: "homebrew", label: "The Northward Pilgrimage", active: true },
  ],
});

function open(url: string, campaigns: Campaign[] = CAMPAIGNS) {
  const router = createMemoryRouter(appRoutes(campaigns, pages), { initialEntries: [url] });
  render(<RouterProvider router={router} />);
  return router;
}
const where = (router: ReturnType<typeof open>) => {
  const { pathname, search, hash } = router.state.location;
  return pathname + search + hash;
};

beforeEach(() => {
  vi.stubGlobal("fetch", async (url: string) => {
    const world = new URL(url, "http://x").searchParams.get("world");
    return Response.json({ world, next: [], last: null, party: [], prep: "" });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("app routes", () => {
  it("sends / to the active campaign's home", async () => {
    const router = open("/");
    expect(await screen.findByTestId("campaign-home")).toHaveProperty(
      "textContent",
      "campaign-home:homebrew",
    );
    expect(where(router)).toBe("/northward-pilgrimage");
  });

  it("opens a campaign's home, under the top bar, scoped by its world", async () => {
    open("/curse-of-strahd");
    expect((await screen.findByTestId("campaign-home")).textContent).toBe("campaign-home:strahd");
    expect(document.querySelector(".shell-topbar")).not.toBeNull();
  });

  it("links the top bar's campaign name to its home", async () => {
    const router = open("/redwater/timeline");
    await screen.findByTestId("home");
    fireEvent.click(screen.getByRole("link", { name: "Redwater" }));
    await screen.findByTestId("campaign-home");
    expect(where(router)).toBe("/redwater");
  });

  it("scopes each campaign's timeline by its world", async () => {
    open("/curse-of-strahd/timeline");
    expect((await screen.findByTestId("home")).textContent).toBe("home:strahd:world");
  });

  it("keeps the timeline tab in the URL", async () => {
    const router = open("/redwater/timeline/tracks");
    const home = await screen.findByTestId("home");
    expect(home.textContent).toBe("home:homebrew:tracks");
    act(() => {
      fireEvent.click(home);
    });
    expect(where(router)).toBe("/redwater/timeline");
    expect(screen.getByTestId("home").textContent).toBe("home:homebrew:world");
    act(() => {
      fireEvent.click(screen.getByTestId("home"));
    });
    expect(where(router)).toBe("/redwater/timeline/tracks");
    act(() => {
      void router.navigate(-1);
    });
    expect((await screen.findByTestId("home")).textContent).toBe("home:homebrew:world");
  });

  it("picks the runner's session from the URL", async () => {
    open("/redwater/run/9");
    expect((await screen.findByTestId("run")).textContent).toBe("runner:9");
  });

  it("runs the default session with none in the URL", async () => {
    open("/redwater/run");
    expect((await screen.findByTestId("run")).textContent).toBe("runner:default");
  });

  it("shows not-found for a session that doesn't exist", async () => {
    open("/redwater/run/77");
    expect(await screen.findByText(/No page here/)).toBeTruthy();
  });

  it("names the player guide's PC in the URL", async () => {
    open("/players/iggy");
    expect((await screen.findByTestId("players")).textContent).toBe("guides:iggy");
  });

  it("gives the runner and the guides no top bar", async () => {
    open("/redwater/run");
    await screen.findByTestId("run");
    expect(document.querySelector(".shell-topbar")).toBeNull();
  });

  it("switching campaign changes the URL and keeps the page", async () => {
    const router = open("/curse-of-strahd/timeline");
    await screen.findByTestId("home");
    const pick = document.querySelector<HTMLSelectElement>(".shell-campaign-select")!;
    expect([...pick.options].map((o) => o.textContent)).toEqual([
      "Curse of Strahd",
      "Redwater",
      "The Northward Pilgrimage",
    ]);
    expect(pick.value).toBe("curse-of-strahd");
    act(() => {
      fireEvent.change(pick, { target: { value: "redwater" } });
    });
    expect(where(router)).toBe("/redwater/timeline");
    expect((await screen.findByTestId("home")).textContent).toBe("home:homebrew:world");
  });

  it("links the top bar to the runner and the guides", async () => {
    const router = open("/redwater/timeline");
    await screen.findByTestId("home");
    fireEvent.click(screen.getByText("Run session"));
    await screen.findByTestId("run");
    expect(where(router)).toBe("/redwater/run");
  });

  it("shows a not-found page, listing campaigns, for an unknown campaign", async () => {
    open("/no-such-campaign");
    expect(await screen.findByText(/No page here/)).toBeTruthy();
    expect(screen.getByText("Redwater").getAttribute("href")).toBe("/redwater");
  });

  it("routes a graph with no campaigns under the stand-in, with no switcher", async () => {
    const router = open("/", campaignsOf(null));
    expect((await screen.findByTestId("campaign-home")).textContent).toBe("campaign-home:all");
    expect(where(router)).toBe("/campaign");
    expect(document.querySelector(".shell-campaign-select")).toBeNull();
  });
});

describe("entity pages", () => {
  it("opens an entity by kind and slug, under the top bar", async () => {
    open("/curse-of-strahd/location/castle-ravenloft");
    expect((await screen.findByTestId("entity")).textContent).toBe("entity:Castle Ravenloft");
    expect(document.querySelector(".shell-topbar")).not.toBeNull();
  });

  it("opens any campaign's entity, so a link always lands", async () => {
    open("/redwater/location/castle-ravenloft");
    expect((await screen.findByTestId("entity")).textContent).toBe("entity:Castle Ravenloft");
  });

  it("opens a campaign's list pages, scoped by its world", async () => {
    open("/curse-of-strahd/sessions");
    expect((await screen.findByTestId("list")).textContent).toBe("sessions:strahd");
    expect(document.querySelector(".shell-topbar")).not.toBeNull();
    cleanup();
    open("/redwater/maps");
    expect((await screen.findByTestId("list")).textContent).toBe("maps:homebrew");
  });

  it("shows not-found for an unknown entity", async () => {
    open("/redwater/location/nowhere");
    expect(await screen.findByText(/No page here/)).toBeTruthy();
  });
});

describe("the Ctrl+K palette", () => {
  const press = () =>
    act(() => {
      fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    });
  const options = () => screen.getAllByRole("option").map((o) => o.textContent ?? "");

  it("finds an entity by alias and opens its page", async () => {
    const router = open("/redwater/timeline");
    await screen.findByTestId("home");
    press();
    const box = screen.getByRole("combobox", { name: "Go to" });
    await screen.findByText("Redwater Docks");
    fireEvent.change(box, { target: { value: "the docks" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect((await screen.findByTestId("entity")).textContent).toBe("entity:Redwater Docks");
    expect(where(router)).toBe("/redwater/location/redwater-docks");
    expect(screen.queryByRole("combobox", { name: "Go to" })).toBeNull();
  });

  it("lists the campaign's entities and the shared ones, not other worlds'", async () => {
    open("/redwater/timeline");
    await screen.findByTestId("home");
    press();
    await screen.findByText("Goblin");
    expect(screen.queryByText("Castle Ravenloft")).toBeNull();
  });

  it("switches campaign and keeps the page", async () => {
    const router = open("/redwater/timeline/tracks");
    await screen.findByTestId("home");
    press();
    const box = screen.getByRole("combobox", { name: "Go to" });
    fireEvent.change(box, { target: { value: "strahd" } });
    expect(options()[0]).toContain("Curse of Strahd");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(where(router)).toBe("/curse-of-strahd/timeline/tracks");
  });

  it("opens from the top bar's Search and works in the runner", async () => {
    open("/redwater/timeline");
    await screen.findByTestId("home");
    fireEvent.click(screen.getByRole("button", { name: /Search/ }));
    expect(screen.getByRole("combobox", { name: "Go to" })).toBeTruthy();
    press();
    expect(screen.queryByRole("combobox", { name: "Go to" })).toBeNull();
    cleanup();
    open("/redwater/run");
    await screen.findByTestId("run");
    press();
    expect(screen.getByRole("combobox", { name: "Go to" })).toBeTruthy();
  });

  it("opens the list pages by name", async () => {
    const router = open("/redwater/timeline");
    await screen.findByTestId("home");
    press();
    const box = screen.getByRole("combobox", { name: "Go to" });
    fireEvent.change(box, { target: { value: "mysteries" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect((await screen.findByTestId("list")).textContent).toBe("mysteries:homebrew");
    expect(where(router)).toBe("/redwater/mysteries");
  });

  it("isn't on the players' guide", async () => {
    open("/players");
    await screen.findByTestId("players");
    press();
    expect(screen.queryByRole("combobox", { name: "Go to" })).toBeNull();
  });
});
