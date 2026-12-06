// @vitest-environment happy-dom
// The runner, opened at /<campaign>/run/<n>, keeps its walk under the same
// localStorage key it always has (session-runner:<folder>:v1), so a session
// walked before the routed app picks up where it was.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { fixture } from "../session/fixture-data.js";
import { campaignsOf } from "./campaigns.js";
import { appRoutes, type Pages } from "./routes.js";

const KEY = "session-runner:scheduler/sessions/Session 9 Test:v1";

const pages: Pages = {
  Timeline: () => null,
  home: async () => ({ Component: () => null }),
  run: () => import("./RunPage.js"),
  players: async () => ({ Component: () => null }),
  entity: async () => ({ Component: () => null }),
  sessions: async () => ({ Component: () => null }),
  mysteries: async () => ({ Component: () => null }),
  reputation: async () => ({ Component: () => null }),
  maps: async () => ({ Component: () => null }),
  entities: async () => ({ root: "", entities: [] }),
};

const asked: string[] = [];

function open(url: string) {
  const router = createMemoryRouter(appRoutes(campaignsOf(null), pages), {
    initialEntries: [url],
  });
  render(<RouterProvider router={router} />);
}

const current = () => document.querySelector<HTMLElement>(".sr-scene")?.dataset.current;
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? "null") as { history: string[] } | null;

describe("run page", () => {
  // Its first import transforms the whole runner, seconds on a cold run: longer
  // than a waitFor allows.
  beforeAll(() => import("./RunPage.js"), 30_000);

  beforeEach(() => {
    localStorage.clear();
    asked.length = 0;
    history.replaceState(null, "", location.pathname);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (!url.startsWith("/__session")) return new Response("");
        asked.push(url);
        if (url === "/__session?session=77") return new Response("", { status: 404 });
        return new Response(JSON.stringify(fixture()));
      }),
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("asks the server for the session the URL names", async () => {
    open("/campaign/run/9");
    await vi.waitFor(() => expect(current()).toBe("S1_OPEN"));
    expect(asked).toEqual(["/__session?session=9"]);
  });

  it("asks for the default session with none in the URL", async () => {
    open("/campaign/run");
    await vi.waitFor(() => expect(current()).toBe("S1_OPEN"));
    expect(asked).toEqual(["/__session"]);
  });

  it("resumes and saves the walk under session-runner:<folder>:v1", async () => {
    localStorage.setItem(KEY, JSON.stringify({ history: ["S1_OPEN", "S1_REST"] }));
    open("/campaign/run/9");
    await vi.waitFor(() => expect(current()).toBe("S1_REST"));
    const user = userEvent.setup();
    await user.click(document.querySelector<HTMLButtonElement>(".sr-opt")!);
    expect(current()).not.toBe("S1_REST");
    expect(saved()?.history).toEqual(["S1_OPEN", "S1_REST", current()]);
  });

  it("shows not-found for a session the server doesn't have", async () => {
    open("/campaign/run/77");
    expect(await screen.findByText(/No page here/)).toBeTruthy();
  });
});
