// The entities the app can open, each with its page URL under a campaign:
// /<campaign>/<kind>/<slug>, where kind is the entity's `type` ("location",
// "npc"…) and slug its name, both as URL ids ("Castle Ravenloft" ->
// "castle-ravenloft"). Two entities of one kind with the same name get -2, -3… in
// the index's order, so a slug stays put while the files do.
//
// The palette lists a campaign's entities: those tagged with its world, plus the
// untagged ones every campaign shares (the monster and spell pools, the rules).
// A page opens any entity, under any campaign, so a wikilink always lands.

import type { EntityRef } from "../session/types.js";
import { urlId } from "./campaigns.js";

export interface EntityIndex {
  root: string; // the repo's absolute path, for "Open in VS Code"
  entities: EntityRef[];
}

export interface EntityEntry {
  ref: EntityRef;
  kind: string;
  slug: string;
}

export interface EntityTable {
  root: string;
  all: EntityEntry[];
  bySlug: (kind: string, slug: string) => EntityEntry | undefined;
  // By name or alias, any case: what a [[wikilink]] names.
  byName: (name: string) => EntityEntry | undefined;
}

export const FALLBACK_KIND = "entity";

export function entityTable(index: EntityIndex): EntityTable {
  const taken = new Set<string>();
  const all = index.entities.map((ref) => {
    const kind = urlId(ref.type) || FALLBACK_KIND;
    const base = urlId(ref.name) || "unnamed";
    let slug = base;
    for (let n = 2; taken.has(`${kind}/${slug}`); n++) slug = `${base}-${n}`;
    taken.add(`${kind}/${slug}`);
    return { ref, kind, slug };
  });
  const slugs = new Map(all.map((e) => [`${e.kind}/${e.slug}`, e]));
  const names = new Map<string, EntityEntry>();
  for (const e of all)
    for (const n of [e.ref.name, ...e.ref.aliases]) {
      const key = n.toLowerCase();
      if (!names.has(key)) names.set(key, e);
    }
  return {
    root: index.root,
    all,
    bySlug: (kind, slug) => slugs.get(`${kind}/${slug}`),
    byName: (name) => names.get(name.toLowerCase()),
  };
}

export function entityPath(campaignId: string, e: EntityEntry): string {
  return `/${campaignId}/${e.kind}/${e.slug}`;
}

// Untagged entities belong to every campaign; a stand-in campaign (world null) sees all.
export function inCampaign(e: EntityEntry, world: string | null): boolean {
  return world === null || !e.ref.campaign || e.ref.campaign === world;
}
