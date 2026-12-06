import { describe, expect, it } from "vitest";
import type { EntityRef } from "../session/types.js";
import { entityPath, entityTable, inCampaign } from "./entities.js";

const ref = (name: string, type: string, extra: Partial<EntityRef> = {}): EntityRef => ({
  name,
  type,
  subtype: "",
  description: "",
  campaign: "",
  aliases: [],
  path: `data/${name}.md`,
  ...extra,
});

describe("entityTable", () => {
  const table = entityTable({
    root: "/repo",
    entities: [
      ref("Castle Ravenloft", "location", { campaign: "strahd", aliases: ["The Castle"] }),
      ref("Ireena Kolyana", "npc", { campaign: "strahd" }),
      ref("Goblin", "monster"),
      ref("Goblin", "monster", { path: "data/other/Goblin.md" }),
      ref("Goblin", "npc"),
      ref("Ølstad", ""),
    ],
  });

  it("gives each entity kind and slug URL ids", () => {
    expect(table.all.map((e) => `${e.kind}/${e.slug}`)).toEqual([
      "location/castle-ravenloft",
      "npc/ireena-kolyana",
      "monster/goblin",
      "monster/goblin-2",
      "npc/goblin",
      "entity/lstad",
    ]);
  });

  it("finds by slug, and by name or alias in any case", () => {
    expect(table.bySlug("monster", "goblin-2")?.ref.path).toBe("data/other/Goblin.md");
    expect(table.bySlug("npc", "nobody")).toBeUndefined();
    expect(table.byName("the castle")?.slug).toBe("castle-ravenloft");
    expect(table.byName("GOBLIN")?.kind).toBe("monster");
  });

  it("builds the page URL under a campaign", () => {
    expect(entityPath("curse-of-strahd", table.all[0]!)).toBe(
      "/curse-of-strahd/location/castle-ravenloft",
    );
  });

  it("puts untagged entities in every campaign", () => {
    const [castle, , goblin] = table.all;
    expect(inCampaign(castle!, "strahd")).toBe(true);
    expect(inCampaign(castle!, "homebrew")).toBe(false);
    expect(inCampaign(goblin!, "homebrew")).toBe(true);
    expect(inCampaign(castle!, null)).toBe(true);
  });
});
