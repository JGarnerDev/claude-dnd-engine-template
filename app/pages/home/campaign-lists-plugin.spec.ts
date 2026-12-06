// /__map serves only images under maps/: never a path that climbs out, never other files.
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { mapImageType } from "./campaign-lists-plugin.js";

const ROOT = resolve("/repo");

describe("mapImageType", () => {
  it("types an image under maps/", () => {
    expect(mapImageType(ROOT, "maps/world/masters/world.webp")).toBe("image/webp");
    expect(mapImageType(ROOT, "maps/locations/Mill-VTT.JPG")).toBe("image/jpeg");
  });

  it("refuses anything outside maps/ or not an image", () => {
    expect(mapImageType(ROOT, "maps/../historian/secret.png")).toBeNull();
    expect(mapImageType(ROOT, "mapsx/a.png")).toBeNull();
    expect(mapImageType(ROOT, "maps")).toBeNull();
    expect(mapImageType(ROOT, "maps/CLAUDE.md")).toBeNull();
    expect(mapImageType(ROOT, "/etc/passwd")).toBeNull();
  });
});
