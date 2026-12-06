// The list pages' data (/<campaign>/sessions, /mysteries, /reputation, /maps): every
// session, the mysteries tracker, the latest reputation and the map images of one
// world, from the campaign-lists plugin (/__lists, backed by scripts/campaign-lists.py).

import type { CardRef, Reputation, Section } from "../session/types.js";

export interface SessionRow {
  name: string;
  number: number | null;
  date: string; // played_date, or planned_date for a planned session
  state: "played" | "planned";
  description: string;
  cliffhanger: string;
  path: string;
  cards: CardRef[]; // the session folder's handout cards
}

export interface MapItem {
  title: string;
  path: string; // repo-relative image
  key: string; // the paired -key render, "" when none
}

export interface MapGroup {
  title: string;
  items: MapItem[];
}

export interface ListsData {
  world: string;
  sessions: SessionRow[]; // newest first, planned on top
  mysteries: { open: Section[]; answered: Section[] } | null; // null outside a `mysteries` campaign
  reputation: Reputation | null; // as of the latest ledgered session
  maps: MapGroup[]; // [] outside a `maps` campaign, or before scripts/fetch-maps.py
}

// A stand-in campaign (world null) asks for every world.
export async function fetchLists(world: string | null, signal: AbortSignal): Promise<ListsData> {
  const res = await fetch(`/__lists?world=${encodeURIComponent(world ?? "")}`, { signal });
  if (!res.ok) throw new Error(`Couldn't load the campaign lists (${res.status})`);
  return (await res.json()) as ListsData;
}

// The URL a map image is served at (campaign-lists-plugin's /__map).
export const mapUrl = (path: string): string => `/__map?path=${encodeURIComponent(path)}`;
