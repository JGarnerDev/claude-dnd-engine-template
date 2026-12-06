// The Ctrl+K palette (⌘K on a Mac), on every page under a campaign: the DM pages
// and the runner, never the players' guide. It jumps to a page, to another
// campaign (the same page there), or to any entity of the current campaign. The
// entity index loads the first time it opens, so the pages and campaigns come
// first and the entities join a moment later.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CommandPalette, type CommandItem } from "jeff-ui";
import { useLocation, useNavigate } from "react-router";
import { type Campaign, switchCampaign } from "./campaigns.js";
import { useCampaign } from "./CampaignContext.js";
import { type EntityTable, entityPath, inCampaign } from "./entities.js";

export interface PaletteItem extends CommandItem {
  to: string;
}

const PaletteContext = createContext<(() => void) | null>(null);

// Opens the palette; for a button that shows the shortcut.
export function usePaletteOpener(): () => void {
  const open = useContext(PaletteContext);
  if (!open) throw new Error("usePaletteOpener() needs a page under PaletteProvider");
  return open;
}

export function isPaletteKey(e: KeyboardEvent): boolean {
  return (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k";
}

export function paletteItems({
  current,
  campaigns,
  pathname,
  table,
}: {
  current: Campaign;
  campaigns: Campaign[];
  pathname: string;
  table: EntityTable | null;
}): PaletteItem[] {
  const page = (id: string, title: string, to: string, keywords: string[] = []) => ({
    id: `page:${id}`,
    title,
    group: "Page",
    keywords,
    to,
  });
  const pages: PaletteItem[] = [
    page("home", "Home", `/${current.id}`, ["next", "prep", "todo", "party"]),
    page("world", "World timeline", `/${current.id}/timeline`, ["timeline"]),
    page("tracks", "Campaign timeline", `/${current.id}/timeline/tracks`, ["tracks", "timeline"]),
    page("sessions", "Sessions", `/${current.id}/sessions`, ["played", "planned", "recap"]),
    page("mysteries", "Mysteries", `/${current.id}/mysteries`, ["questions", "answers"]),
    page("reputation", "Reputation", `/${current.id}/reputation`, ["fame", "infamy"]),
    page("maps", "Maps and handouts", `/${current.id}/maps`, ["battle maps", "cards"]),
    page("run", "Run session", `/${current.id}/run`, ["runner", "table"]),
    page("players", "Player guide", "/players", ["players", "pcs"]),
  ];
  const others: PaletteItem[] = campaigns
    .filter((c) => c.id !== current.id)
    .map((c) => ({
      id: `campaign:${c.id}`,
      title: c.label,
      sub: "Switch to this campaign",
      group: "Campaign",
      to: switchCampaign(pathname, c.id),
    }));
  const entities: PaletteItem[] = (table?.all ?? [])
    .filter((e) => inCampaign(e, current.world))
    .map((e) => ({
      id: `entity:${e.kind}/${e.slug}`,
      title: e.ref.name,
      sub: e.ref.description || e.ref.path,
      group: e.ref.subtype || e.ref.type || "entity",
      keywords: e.ref.aliases,
      to: entityPath(current.id, e),
    }));
  return [...pages, ...others, ...entities];
}

export function PaletteProvider({
  loadEntities,
  children,
}: {
  loadEntities: () => Promise<EntityTable>;
  children: ReactNode;
}) {
  const { campaigns, current } = useCampaign();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [table, setTable] = useState<EntityTable | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPaletteKey(e)) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open || table) return;
    let live = true;
    loadEntities().then(
      (t) => live && setTable(t),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [open, table, loadEntities]);

  return (
    <PaletteContext value={() => setOpen(true)}>
      {children}
      {open && (
        <CommandPalette
          label="Go to"
          placeholder="A page, a campaign, or any name…"
          items={paletteItems({ current, campaigns, pathname, table })}
          onPick={(item) => {
            setOpen(false);
            navigate(item.to);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </PaletteContext>
  );
}
