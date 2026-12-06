// The campaigns the app routes between, one per campaign entity
// (scheduler/campaign/*.md, listed in the campaign graph). Each gets a URL id
// made from its name: "The Northward Pilgrimage" -> "northward-pilgrimage".
//
// `world` is the beat tag the timeline scopes by. Two campaigns can share one
// world (Redwater and The Northward Pilgrimage are both `homebrew`), so the id,
// never the world, names a campaign in the URL.

import type { TimelineData } from "../../../components/charts/_common/types.js";

export interface Campaign {
  id: string; // URL segment: /<id>/…
  world: string | null; // beat tag for the timeline's scope; null scopes nothing
  label: string;
  active: boolean;
}

// A graph with no campaign entities yet (a fresh template) still routes, under
// one stand-in campaign that scopes nothing.
export const STAND_IN: Campaign = { id: "campaign", world: null, label: "Campaign", active: true };

// Lowercase ASCII words joined by "-", with a leading "the" dropped.
export function urlId(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function claim(base: string, taken: Set<string>): string {
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  taken.add(id);
  return id;
}

export function campaignsOf(data: TimelineData | null): Campaign[] {
  const known = data?.campaigns ?? [];
  if (!known.length) return [STAND_IN];
  const taken = new Set<string>();
  return known.map((c) => {
    const label = c.label || c.slug || STAND_IN.label;
    return {
      id: claim(urlId(label) || STAND_IN.id, taken),
      world: c.slug || null,
      label,
      active: Boolean(c.active),
    };
  });
}

// Where `/` goes: the active campaign, or the first one if none is active.
export function defaultCampaign(campaigns: Campaign[]): Campaign {
  return campaigns.find((c) => c.active) ?? campaigns[0] ?? STAND_IN;
}

// The same page under another campaign: /strahd/run -> /redwater/run.
export function switchCampaign(pathname: string, id: string): string {
  const rest = pathname.split("/").slice(2).join("/");
  return rest ? `/${id}/${rest}` : `/${id}`;
}
