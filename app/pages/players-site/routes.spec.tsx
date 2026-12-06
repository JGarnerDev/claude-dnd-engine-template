// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useParams } from "react-router";
import { campaignsOf, type Campaign } from "../home/shell/campaigns.js";
import { playerRoutes, type PlayerPages } from "./routes.js";

// Stand-in pages: the real ones read virtual data modules. The timeline stub
// shows its world and tab and flips the tab when clicked.
const pages: PlayerPages = {
  Timeline: ({ world, view, onView }) => (
    <button
      data-testid="timeline"
      onClick={() => onView(view === "world" ? "tracks" : "world")}
    >{`timeline:${world ?? "all"}:${view}`}</button>
  ),
  players: async () => ({
    Component: () => <p data-testid="players">guides:{useParams().pc ?? "first"}</p>,
  }),
};

const CAMPAIGNS = campaignsOf({
  calendar: null,
  events: [],
  campaigns: [
    { slug: "strahd", label: "Curse of Strahd", active: false },
    { slug: "homebrew", label: "The Northward Pilgrimage", active: true },
  ],
});

function open(url: string, campaigns: Campaign[] = CAMPAIGNS) {
  const router = createMemoryRouter(playerRoutes(campaigns, pages), { initialEntries: [url] });
  render(<RouterProvider router={router} />);
  return router;
}
const where = (router: ReturnType<typeof open>) => router.state.location.pathname;

afterEach(cleanup);

describe("player site routes", () => {
  it("sends / to the active campaign's timeline", async () => {
    const router = open("/");
    expect((await screen.findByTestId("timeline")).textContent).toBe("timeline:homebrew:world");
    expect(where(router)).toBe("/northward-pilgrimage/timeline");
  });

  it("sends a campaign's root to its timeline", async () => {
    const router = open("/curse-of-strahd");
    expect((await screen.findByTestId("timeline")).textContent).toBe("timeline:strahd:world");
    expect(where(router)).toBe("/curse-of-strahd/timeline");
  });

  it("keeps the timeline tab in the URL", async () => {
    const router = open("/curse-of-strahd/timeline/tracks");
    const timeline = await screen.findByTestId("timeline");
    expect(timeline.textContent).toBe("timeline:strahd:tracks");
    act(() => {
      fireEvent.click(timeline);
    });
    expect(where(router)).toBe("/curse-of-strahd/timeline");
  });

  it("opens the player guides", async () => {
    open("/players/dip");
    expect((await screen.findByTestId("players")).textContent).toBe("guides:dip");
  });

  it.each(["/curse-of-strahd/run", "/curse-of-strahd/entity/Strahd", "/nowhere/timeline"])(
    "has no DM page at %s",
    async (url) => {
      open(url);
      expect(await screen.findByText(/No page here/)).toBeTruthy();
      expect(screen.queryByTestId("timeline")).toBeNull();
    },
  );
});
