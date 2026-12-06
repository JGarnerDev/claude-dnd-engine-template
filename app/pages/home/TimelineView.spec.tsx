// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { TimelineView, type TimelineViewProps, type View } from "./TimelineView.js";
import type { TimelineData } from "../../components/charts/_common/types.js";

// The shell keeps the tab in the URL; here it is plain state.
function Hosted({
  initial = "world",
  ...rest
}: Omit<TimelineViewProps, "view" | "onView"> & { initial?: View }) {
  const [view, setView] = useState<View>(initial);
  return <TimelineView {...rest} view={view} onView={setView} />;
}

describe("TimelineView", () => {
  let container: HTMLElement;
  beforeEach(() => localStorage.clear());

  const mount = (d: TimelineData | null, initial?: View) => {
    container = render(<Hosted data={d} initial={initial} />).container;
  };

  const data: TimelineData = {
    calendar: null,
    events: [
      { date: "1340-02-15", label: "War begins", track: "world", major: true },
      { date: "1341-06-01", label: "Aelith born", track: "character:Aelith" },
    ],
  };

  const tab = (label: string) =>
    [...container.querySelectorAll<HTMLElement>('[role="tab"]')].find(
      (b) => b.textContent === label,
    )!;
  const isSelected = (label: string) => tab(label).getAttribute("aria-selected") === "true";

  it("renders a World and Campaign tab", () => {
    mount(data);
    const labels = [...container.querySelectorAll('[role="tab"]')].map((b) => b.textContent);
    expect(labels).toEqual(["World", "Campaign"]);
  });

  it("shows the world view by default (single-axis markers, no swimlanes)", () => {
    mount(data);
    expect(container.querySelector(".ui-chart-canvas")).toBeTruthy();
    expect(container.querySelector(".ui-chart-swim-canvas")).toBeFalsy();
    expect(isSelected("World")).toBe(true);
  });

  it("honors an explicit initial view", () => {
    mount(data, "tracks");
    expect(container.querySelector(".ui-chart-swim-canvas")).toBeTruthy();
    expect(isSelected("Campaign")).toBe(true);
  });

  it("swaps to the swimlane view when Campaign is clicked", () => {
    mount(data);
    fireEvent.click(tab("Campaign"));
    expect(container.querySelector(".ui-chart-swim-canvas")).toBeTruthy();
    expect(container.querySelector(".ui-chart-canvas")).toBeFalsy();
    expect(isSelected("Campaign")).toBe(true);
    expect(isSelected("World")).toBe(false);
  });

  it("swaps back to the world view", () => {
    mount(data, "tracks");
    fireEvent.click(tab("World"));
    expect(container.querySelector(".ui-chart-canvas")).toBeTruthy();
    expect(container.querySelector(".ui-chart-swim-canvas")).toBeFalsy();
  });

  it("mounts Save · Load · Settings in the header actions, in that order", () => {
    mount(data);
    const actions = container.querySelector(".chart-actions")!;
    const btns = [...actions.querySelectorAll<HTMLButtonElement>("button[title]")].map(
      (b) => b.title,
    );
    expect(btns).toEqual(["Save view", "Load view", "Settings"]);
  });

  it("hosts the active chart's controls in the settings panel", () => {
    mount(data);
    // Each chart portals its own panel, so re-query after every swap.
    const groups = () => container.querySelectorAll(".ui-settings-panel .ui-settings-group").length;
    const before = groups();
    expect(before).toBeGreaterThan(0);
    // Swapping charts swaps the controls with them, not appends.
    fireEvent.click(tab("Campaign"));
    expect(container.querySelectorAll(".ui-settings-panel")).toHaveLength(1);
    fireEvent.click(tab("World"));
    expect(container.querySelectorAll(".ui-settings-panel")).toHaveLength(1);
    expect(groups()).toBe(before);
  });

  it("saves the current view and restores its tab via Load", () => {
    mount(data); // world tab active
    fireEvent.change(container.querySelector(".chart-sv-name")!, { target: { value: "home" } });
    fireEvent.click(container.querySelector(".chart-sv-confirm")!);
    fireEvent.click(tab("Campaign")); // drift away
    expect(container.querySelector(".ui-chart-swim-canvas")).toBeTruthy();
    fireEvent.click(container.querySelector<HTMLButtonElement>('button[title="Load view"]')!); // open Load
    fireEvent.click(container.querySelector(".chart-sv-load")!); // apply 'home'
    expect(container.querySelector(".ui-chart-canvas")).toBeTruthy();
    expect(container.querySelector(".ui-chart-swim-canvas")).toBeFalsy();
    expect(isSelected("World")).toBe(true);
  });

  it("renders the empty state (no tabs/canvas) when there are no events", () => {
    for (const empty of [null, { calendar: null, events: [] } as TimelineData]) {
      mount(empty);
      expect(container.querySelector(".chart-empty")).toBeTruthy();
      expect(container.querySelector('[role="tab"]')).toBeFalsy();
      expect(container.querySelector(".ui-chart-canvas")).toBeFalsy();
    }
  });

  describe("world scope", () => {
    const multi: TimelineData = {
      calendar: null,
      campaigns: [
        { slug: "strahd", label: "Curse of Strahd", active: true },
        { slug: "homebrew", label: "Homebrew Campaign", active: false },
      ],
      events: [
        { date: "1340-02-15", label: "War begins", track: "world", campaign: "strahd" },
        { date: "1341-06-01", label: "A timeless myth", track: "world" }, // agnostic
      ],
    };
    const scopedTo = (d: TimelineData, world?: string | null, initial?: View) => {
      container = render(<Hosted data={d} world={world} initial={initial} />).container;
    };
    const markers = (sel: string) =>
      [...container.querySelectorAll<HTMLElement>(sel)].map((m) => m.dataset.label);

    it("defaults to the active campaign's world, plus agnostic beats", () => {
      scopedTo(multi);
      const labels = markers(".ui-chart-marker");
      expect(labels).toContain("War begins"); // strahd
      expect(labels).toContain("A timeless myth"); // agnostic: shows under every world
    });

    it("scopes out other worlds, keeping agnostic beats", () => {
      scopedTo(multi, "homebrew");
      expect(markers(".ui-chart-marker")).toEqual(["A timeless myth"]);
    });

    it("shows every beat when the world is null", () => {
      scopedTo(multi, null);
      expect(markers(".ui-chart-marker")).toEqual(["War begins", "A timeless myth"]);
    });

    it("renders the chart empty state when a world has no visible beats", () => {
      scopedTo(
        {
          calendar: null,
          campaigns: multi.campaigns,
          events: [{ date: "1340-02-15", label: "War begins", track: "world", campaign: "strahd" }],
        },
        "homebrew",
      );
      expect(container.querySelector(".ui-chart-canvas")).toBeFalsy();
      expect(container.querySelector(".chart-empty")).toBeTruthy();
      expect(container.querySelector('[role="tab"]')).toBeTruthy(); // header stays
    });

    it("Campaign (tracks) view spans every world whatever the scope", () => {
      scopedTo(multi, "homebrew", "tracks");
      const labels = markers(".ui-chart-swim-marker");
      expect(labels).toContain("War begins");
      expect(labels).toContain("A timeless myth");
    });
  });
});
