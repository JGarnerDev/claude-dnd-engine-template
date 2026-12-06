// Entry for the player site: the timeline (the extractor's players view) and the
// player guides, routed by hash so the built site runs from any static host.

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, RouterProvider } from "react-router";
import "jeff-ui/tokens.css";
import "jeff-ui/base.css";
import data from "virtual:campaign-data";
import { TimelineView } from "../home/TimelineView.js";
import { campaignsOf } from "../home/shell/campaigns.js";
import { playerRoutes, type PlayerPages } from "./routes.js";

const pages: PlayerPages = {
  // Players open on the whole timeline, not zoomed on the latest beats.
  Timeline: (props) => <TimelineView data={data} openOn="whole" {...props} />,
  players: () => import("../home/shell/PlayersPage.js"),
};

const router = createHashRouter(playerRoutes(campaignsOf(data), pages));

const root = document.getElementById("app");
if (root)
  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
