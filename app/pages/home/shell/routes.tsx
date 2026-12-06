// The app's route table. Every DM page sits under its campaign:
//
//   /                          -> /<default campaign>
//   /<campaign>                the campaign home: what's next and what's still
//                              open, under the top bar
//   /<campaign>/timeline       the world timeline, under the top bar
//   /<campaign>/timeline/tracks  the campaign tracks, under the top bar
//   /<campaign>/run[/<n>]      the Table view: the session runner (session n, or
//                              the default one), full screen
//   /<campaign>/sessions       every session of the world, under the top bar
//   /<campaign>/mysteries      the mysteries tracker's open and answered questions
//   /<campaign>/reputation     every PC's fame and infamy, as of the latest deeds
//   /<campaign>/maps           the map images on disk and the handout cards
//   /<campaign>/<kind>/<slug>  an entity's page, under the top bar
//   /players[/<pc>]            the Players view: the player guides, no DM chrome
//
// Ctrl+K (⌘K) opens the palette on every page under a campaign. The DM pages put
// themselves on the trail, shown under the top bar (Trail.tsx).
//
// Pages come in through `pages`, so tests can route without the virtual data
// modules the real pages import.

import type { ComponentType } from "react";
import { Box, Column, EmptyState } from "jeff-ui";
import {
  data,
  isRouteErrorResponse,
  Navigate,
  Outlet,
  useNavigate,
  useParams,
  useRouteError,
  type LoaderFunction,
  type RouteObject,
} from "react-router";
import type { View } from "../TimelineView.js";
import { type Campaign, defaultCampaign } from "./campaigns.js";
import { CampaignContext, useCampaign } from "./CampaignContext.js";
import { type EntityIndex, type EntityTable, entityTable } from "./entities.js";
import { fetchHome } from "./home.js";
import { fetchLists } from "./lists.js";
import { PaletteProvider } from "./Palette.js";
import { RouteLink } from "./RouteLink.js";
import { TopBar } from "./TopBar.js";
import { Trail, TrailProvider, useTrailStep } from "./Trail.js";

type LazyPage = () => Promise<{ Component: ComponentType; loader?: LoaderFunction }>;

export interface TimelineProps {
  world: string | null;
  view: View;
  onView: (view: View) => void;
}

export interface Pages {
  // The timeline, scoped to the campaign's world, on the tab the URL names.
  Timeline: ComponentType<TimelineProps>;
  // The campaign home; its data comes from the route's loader (fetchHome).
  home: LazyPage;
  run: LazyPage;
  players: LazyPage;
  entity: LazyPage;
  // The list pages; their data comes from the route's loader (fetchLists).
  sessions: LazyPage;
  mysteries: LazyPage;
  reputation: LazyPage;
  maps: LazyPage;
  // Every entity, for the palette and the entity pages.
  entities: () => Promise<EntityIndex>;
}

export function appRoutes(campaigns: Campaign[], pages: Pages): RouteObject[] {
  let table: Promise<EntityTable> | undefined;
  const loadTable = () => (table ??= pages.entities().then(entityTable));
  const loadEntity: LoaderFunction = async ({ params }) => {
    const t = await loadTable();
    const entry = t.bySlug(params.kind ?? "", params.slug ?? "");
    if (!entry) throw data(null, { status: 404 });
    return { table: t, entry };
  };
  const loadHome: LoaderFunction = async ({ params, request }) => {
    const c = campaigns.find((x) => x.id === params.campaign);
    if (!c) throw data(null, { status: 404 });
    const [t, home] = await Promise.all([loadTable(), fetchHome(c.world, request.signal)]);
    return { table: t, home };
  };
  const loadLists: LoaderFunction = async ({ params, request }) => {
    const c = campaigns.find((x) => x.id === params.campaign);
    if (!c) throw data(null, { status: 404 });
    const [t, lists] = await Promise.all([loadTable(), fetchLists(c.world, request.signal)]);
    return { table: t, lists };
  };
  return [
    {
      errorElement: <RouteError campaigns={campaigns} />,
      children: [
        {
          path: "/",
          element: <Navigate replace to={`/${defaultCampaign(campaigns).id}`} />,
        },
        { path: "/players", lazy: pages.players },
        { path: "/players/:pc", lazy: pages.players },
        {
          path: "/:campaign",
          element: <CampaignRoute campaigns={campaigns} loadEntities={loadTable} />,
          children: [
            {
              element: <DmLayout />,
              children: [
                { index: true, loader: loadHome, lazy: pages.home },
                {
                  path: "timeline",
                  element: <TimelinePage Timeline={pages.Timeline} view="world" />,
                },
                {
                  path: "timeline/tracks",
                  element: <TimelinePage Timeline={pages.Timeline} view="tracks" />,
                },
                { path: "sessions", loader: loadLists, lazy: pages.sessions },
                { path: "mysteries", loader: loadLists, lazy: pages.mysteries },
                { path: "reputation", loader: loadLists, lazy: pages.reputation },
                { path: "maps", loader: loadLists, lazy: pages.maps },
                { path: ":kind/:slug", loader: loadEntity, lazy: pages.entity },
              ],
            },
            { path: "run", lazy: pages.run },
            { path: "run/:session", lazy: pages.run },
            { path: "*", element: <NotFound campaigns={campaigns} /> },
          ],
        },
        { path: "*", element: <NotFound campaigns={campaigns} /> },
      ],
    },
  ];
}

function CampaignRoute({
  campaigns,
  loadEntities,
}: {
  campaigns: Campaign[];
  loadEntities: () => Promise<EntityTable>;
}) {
  const { campaign: id } = useParams();
  const current = campaigns.find((c) => c.id === id);
  if (!current) return <NotFound campaigns={campaigns} />;
  return (
    <CampaignContext value={{ campaigns, current }}>
      <TrailProvider>
        <PaletteProvider loadEntities={loadEntities}>
          <Outlet />
        </PaletteProvider>
      </TrailProvider>
    </CampaignContext>
  );
}

// The DM pages: the top bar and the trail over a page that fills the rest of the
// window.
function DmLayout() {
  return (
    <Column fill className="shell-layout">
      <Box padding={3} className="shell-header">
        <Column gap={2}>
          <TopBar />
          <Trail />
        </Column>
      </Box>
      <Column grow className="shell-page">
        <Outlet />
      </Column>
    </Column>
  );
}

const TAB_PATHS: Record<View, string> = { world: "timeline", tracks: "timeline/tracks" };
const TAB_LABELS: Record<View, string> = { world: "Timeline", tracks: "Campaign tracks" };

function TimelinePage({ Timeline, view }: { Timeline: Pages["Timeline"]; view: View }) {
  const { current } = useCampaign();
  const navigate = useNavigate();
  useTrailStep(TAB_LABELS[view]);
  return (
    <>
      <title>{`${current.label} · ${TAB_LABELS[view]}`}</title>
      <Timeline
        world={current.world}
        view={view}
        onView={(next) => navigate(`/${current.id}/${TAB_PATHS[next]}`)}
      />
    </>
  );
}

// A loader's 404 (an unknown session) is a not-found page; anything else says
// what broke.
function RouteError({ campaigns }: { campaigns: Campaign[] }) {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404)
    return <NotFound campaigns={campaigns} />;
  const message = error instanceof Error ? error.message : String(error);
  return (
    <Box padding={4} className="shell-not-found">
      <title>Error</title>
      <EmptyState>{`Something broke: ${message}`}</EmptyState>
    </Box>
  );
}

function NotFound({ campaigns }: { campaigns: Campaign[] }) {
  return (
    <Box padding={4} className="shell-not-found">
      <title>Not found</title>
      <EmptyState
        action={
          <Column gap={1}>
            {campaigns.map((c) => (
              <RouteLink key={c.id} to={`/${c.id}`} variant="nav">
                {c.label}
              </RouteLink>
            ))}
            <RouteLink to="/players" variant="nav">
              Player guide
            </RouteLink>
          </Column>
        }
      >
        No page here. Pick a campaign:
      </EmptyState>
    </Box>
  );
}
