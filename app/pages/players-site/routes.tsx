// The player site's route table. Player-safe pages only:
//
//   /                              -> the default campaign's timeline
//   /<campaign>/timeline           the world timeline, under the top bar
//   /<campaign>/timeline/tracks    the campaign tracks, under the top bar
//   /players[/<pc>]                the player guides
//
// No campaign home, session runner, entity pages or palette: those read DM
// material. Pages come in through `pages`, so tests can route without the
// virtual data modules.

import type { ComponentType } from "react";
import { Box, Column, EmptyState, Row, Select } from "jeff-ui";
import {
  Navigate,
  Outlet,
  useNavigate,
  useParams,
  type LoaderFunction,
  type RouteObject,
} from "react-router";
import type { View } from "../home/TimelineView.js";
import type { TimelineProps } from "../home/shell/routes.js";
import { type Campaign, defaultCampaign } from "../home/shell/campaigns.js";
import { RouteLink } from "../home/shell/RouteLink.js";

type LazyPage = () => Promise<{ Component: ComponentType; loader?: LoaderFunction }>;

export interface PlayerPages {
  // The timeline, scoped to the campaign's world, on the tab the URL names.
  Timeline: ComponentType<TimelineProps>;
  players: LazyPage;
}

const TAB_PATHS: Record<View, string> = { world: "timeline", tracks: "timeline/tracks" };
const TAB_LABELS: Record<View, string> = { world: "Timeline", tracks: "Campaign tracks" };

export function playerRoutes(campaigns: Campaign[], pages: PlayerPages): RouteObject[] {
  const timeline = (view: View) => (
    <TimelinePage campaigns={campaigns} Timeline={pages.Timeline} view={view} />
  );
  return [
    {
      errorElement: <NotFound campaigns={campaigns} />,
      children: [
        {
          path: "/",
          element: <Navigate replace to={`/${defaultCampaign(campaigns).id}/timeline`} />,
        },
        { path: "/players", lazy: pages.players },
        { path: "/players/:pc", lazy: pages.players },
        {
          path: "/:campaign",
          element: <PlayerLayout campaigns={campaigns} />,
          children: [
            { index: true, element: <Navigate replace to="timeline" /> },
            { path: "timeline", element: timeline("world") },
            { path: "timeline/tracks", element: timeline("tracks") },
            { path: "*", element: <NotFound campaigns={campaigns} /> },
          ],
        },
        { path: "*", element: <NotFound campaigns={campaigns} /> },
      ],
    },
  ];
}

function useCurrent(campaigns: Campaign[]): Campaign | undefined {
  const { campaign: id } = useParams();
  return campaigns.find((c) => c.id === id);
}

// The top bar (the campaign picker and a link to the player guides) over a page
// that fills the rest of the window.
function PlayerLayout({ campaigns }: { campaigns: Campaign[] }) {
  const current = useCurrent(campaigns);
  const navigate = useNavigate();
  if (!current) return <NotFound campaigns={campaigns} />;
  return (
    <Column fill>
      <Box padding={3}>
        <Row align="center" gap={3}>
          {campaigns.length > 1 && (
            <Select
              label="Campaign"
              options={campaigns.map((c) => ({ value: c.id, label: c.label }))}
              value={current.id}
              onChange={(id) => navigate(`/${id}/timeline`)}
            />
          )}
          <RouteLink to="/players" variant="nav">
            Player guide
          </RouteLink>
        </Row>
      </Box>
      <Column grow>
        <Outlet />
      </Column>
    </Column>
  );
}

function TimelinePage({
  campaigns,
  Timeline,
  view,
}: {
  campaigns: Campaign[];
  Timeline: PlayerPages["Timeline"];
  view: View;
}) {
  const current = useCurrent(campaigns);
  const navigate = useNavigate();
  if (!current) return null;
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

function NotFound({ campaigns }: { campaigns: Campaign[] }) {
  return (
    <Box padding={4}>
      <title>Not found</title>
      <EmptyState
        action={
          <Column gap={1}>
            {campaigns.map((c) => (
              <RouteLink key={c.id} to={`/${c.id}/timeline`} variant="nav">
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
