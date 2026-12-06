import { describe, expect, it } from "vitest";
import { campaignTrail, stepTrail, TRAIL_MAX, type Crumb } from "./crumbs.js";

const c = (to: string, label = to): Crumb => ({ to, label });

describe("stepTrail", () => {
  it("adds a new page at the end", () => {
    expect(stepTrail([c("/a/x")], c("/a/y"))).toEqual([c("/a/x"), c("/a/y")]);
  });

  it("cuts back to a page already on the trail", () => {
    const trail = [c("/a/x"), c("/a/y"), c("/a/z")];
    expect(stepTrail(trail, c("/a/x"))).toEqual([c("/a/x")]);
  });

  it("returns the same trail when the page is already last", () => {
    const trail = [c("/a/x"), c("/a/y")];
    expect(stepTrail(trail, c("/a/y"))).toBe(trail);
  });

  it("keeps the newest TRAIL_MAX pages", () => {
    let trail: readonly Crumb[] = [];
    for (let i = 0; i < TRAIL_MAX + 2; i++) trail = stepTrail(trail, c(`/a/${i}`));
    expect(trail).toHaveLength(TRAIL_MAX);
    expect(trail[0].to).toBe("/a/2");
  });
});

describe("campaignTrail", () => {
  it("keeps only the campaign's pages, by whole path segment", () => {
    const trail = [c("/red/x"), c("/redwater/y"), c("/red/z")];
    expect(campaignTrail(trail, "red")).toEqual([c("/red/x"), c("/red/z")]);
  });

  it("keeps the campaign's home, but not a longer name's", () => {
    const trail = [c("/red"), c("/redwater"), c("/red/x")];
    expect(campaignTrail(trail, "red")).toEqual([c("/red"), c("/red/x")]);
  });
});
