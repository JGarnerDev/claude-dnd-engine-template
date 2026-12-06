import { describe, it, expect } from "vitest";
import { campaignsOf, defaultCampaign, STAND_IN, switchCampaign, urlId } from "./campaigns.js";
import type { TimelineData } from "../../../components/charts/_common/types.js";

const graph = (campaigns: TimelineData["campaigns"]): TimelineData => ({
  calendar: null,
  events: [],
  campaigns,
});

describe("urlId", () => {
  it("makes lowercase words joined by dashes, dropping a leading 'the'", () => {
    expect(urlId("Curse of Strahd")).toBe("curse-of-strahd");
    expect(urlId("The Northward Pilgrimage")).toBe("northward-pilgrimage");
    expect(urlId("Redwater")).toBe("redwater");
  });

  it("strips accents and punctuation", () => {
    expect(urlId("  Éllis' Rest: Part II ")).toBe("ellis-rest-part-ii");
    expect(urlId("Theros")).toBe("theros"); // "the" only as a word
  });
});

describe("campaignsOf", () => {
  it("names each campaign by its name, keeping its world for scoping", () => {
    const list = campaignsOf(
      graph([
        { slug: "strahd", label: "Curse of Strahd", active: false },
        { slug: "homebrew", label: "Redwater", active: false },
        { slug: "homebrew", label: "The Northward Pilgrimage", active: true },
      ]),
    );
    expect(list.map((c) => [c.id, c.world, c.active])).toEqual([
      ["curse-of-strahd", "strahd", false],
      ["redwater", "homebrew", false],
      ["northward-pilgrimage", "homebrew", true],
    ]);
  });

  it("keeps ids unique when two names collide", () => {
    const list = campaignsOf(
      graph([
        { slug: "a", label: "Redwater", active: false },
        { slug: "b", label: "Redwater!", active: false },
      ]),
    );
    expect(list.map((c) => c.id)).toEqual(["redwater", "redwater-2"]);
  });

  it("falls back to the stand-in when the graph knows no campaigns", () => {
    expect(campaignsOf(null)).toEqual([STAND_IN]);
    expect(campaignsOf(graph(undefined))).toEqual([STAND_IN]);
  });
});

describe("defaultCampaign", () => {
  it("is the active campaign, else the first", () => {
    const list = campaignsOf(
      graph([
        { slug: "strahd", label: "Curse of Strahd", active: false },
        { slug: "homebrew", label: "Redwater", active: true },
      ]),
    );
    expect(defaultCampaign(list).id).toBe("redwater");
    expect(defaultCampaign(list.map((c) => ({ ...c, active: false }))).id).toBe("curse-of-strahd");
  });
});

describe("switchCampaign", () => {
  it("keeps the page, swapping the campaign", () => {
    expect(switchCampaign("/curse-of-strahd", "redwater")).toBe("/redwater");
    expect(switchCampaign("/curse-of-strahd/run", "redwater")).toBe("/redwater/run");
  });
});
