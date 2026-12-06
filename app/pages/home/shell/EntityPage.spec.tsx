// @vitest-environment happy-dom
// The real entity page inside the real routes: wikilinks peek, the peek opens the
// page, and the trail and the browser's Back both walk home.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { EntityRef } from "../session/types.js";
import { campaignsOf } from "./campaigns.js";
import { appRoutes, type Pages } from "./routes.js";

const ref = (name: string): EntityRef => ({
  name,
  type: "location",
  subtype: "",
  description: "",
  campaign: "homebrew",
  aliases: [],
  path: `data/${name}.md`,
});
const BODIES: Record<string, string> = {
  "data/Sable.md": "Drinks at [[Lioness]].",
  "data/Lioness.md": "Owned by [[Marlow]].",
  "data/Marlow.md": "Old money. Sable owes them; see [[Sable]].",
};

const pages: Pages = {
  Timeline: () => <p data-testid="home">home</p>,
  home: async () => ({ Component: () => <p>home</p> }),
  run: async () => ({ Component: () => <p>runner</p> }),
  players: async () => ({ Component: () => <p>guides</p> }),
  entity: () => import("./EntityPage.js"),
  sessions: async () => ({ Component: () => null }),
  mysteries: async () => ({ Component: () => null }),
  reputation: async () => ({ Component: () => null }),
  maps: async () => ({ Component: () => null }),
  entities: async () => ({
    root: "/repo",
    entities: ["Sable", "Lioness", "Marlow"].map(ref),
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
const peek = () => screen.getByRole("complementary", { name: "Peek" });
const trail = () =>
  [...(screen.queryByRole("navigation", { name: "Trail" })?.children ?? [])]
    .map((x) => x.textContent)
    .filter((t) => t !== "›");
const heading = () => screen.getAllByRole("heading", { level: 2 })[0].textContent;
// Peeks at `name` from the page's body, then opens its page from the peek.
async function walkTo(name: string) {
  fireEvent.click(await screen.findByRole("link", { name }));
  fireEvent.click(await screen.findByRole("link", { name: "Open page" }));
  await onPage(name);
}
// The main page's heading (the peek has one too, after it).
const onPage = (name: string) => waitFor(() => expect(heading()).toBe(name));

beforeAll(() => import("./EntityPage.js"), 30_000);
beforeEach(() => {
  vi.stubGlobal("fetch", async (url: string) => {
    const path = new URL(url, "http://x").searchParams.get("path") ?? "";
    return new Response(BODIES[path] ?? "", { status: path in BODIES ? 200 : 404 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the entity page", () => {
  it("links a wikilink to its page and peeks on a plain click", async () => {
    const router = open("/redwater/location/sable");
    const link = await screen.findByRole("link", { name: "Lioness" });
    expect(link.getAttribute("href")).toBe("/redwater/location/lioness");
    fireEvent.click(link);
    expect(await within(peek()).findByRole("link", { name: "Marlow" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/redwater/location/sable");
  });

  it("leaves a Ctrl click to the browser", async () => {
    open("/redwater/location/sable");
    const link = await screen.findByRole("link", { name: "Lioness" });
    expect(fireEvent.click(link, { ctrlKey: true })).toBe(true); // not prevented
    expect(peek().hasAttribute("inert")).toBe(true);
  });

  it("shuts the peek on Escape and when the page changes", async () => {
    open("/redwater/location/sable");
    fireEvent.click(await screen.findByRole("link", { name: "Lioness" }));
    await screen.findByRole("link", { name: "Open page" });
    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(peek().hasAttribute("inert")).toBe(true);
    await walkTo("Lioness");
    expect(peek().hasAttribute("inert")).toBe(true);
  });

  it("walks Sable, Lioness, Marlow and back by the trail", async () => {
    const router = open("/redwater/timeline");
    await screen.findByTestId("home");
    await act(() => router.navigate("/redwater/location/sable"));
    await walkTo("Lioness");
    await walkTo("Marlow");
    await waitFor(() => expect(trail()).toEqual(["Timeline", "Sable", "Lioness", "Marlow"]));
    const nav = screen.getByRole("navigation", { name: "Trail" });
    fireEvent.click(within(nav).getByRole("link", { name: "Sable" }));
    await onPage("Sable");
    await waitFor(() => expect(trail()).toEqual(["Timeline", "Sable"]));
  });

  it("walks back with the browser's Back too", async () => {
    const router = open("/redwater/location/sable");
    await walkTo("Lioness");
    await walkTo("Marlow");
    await act(() => router.navigate(-1));
    await onPage("Lioness");
    await act(() => router.navigate(-1));
    await onPage("Sable");
    expect(trail()).toEqual([]); // one page: no trail shown
  });
});
