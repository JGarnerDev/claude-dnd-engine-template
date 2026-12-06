// Entry for the DM pages: one app, routed by shell/routes.tsx, over the live
// campaign graph (virtual:campaign-data, backed by the Python extractor). The
// runner, the player guides and the entity index load when first needed.

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import "jeff-ui/tokens.css";
import "jeff-ui/base.css";
import data from "virtual:campaign-data";
import { TimelineView } from "../TimelineView.js";
import { campaignsOf } from "./campaigns.js";
import { appRoutes, type Pages } from "./routes.js";

const pages: Pages = {
  Timeline: (props) => <TimelineView data={data} {...props} />,
  home: () => import("./HomePage.js"),
  run: () => import("./RunPage.js"),
  players: () => import("./PlayersPage.js"),
  entity: () => import("./EntityPage.js"),
  sessions: () => import("./SessionsPage.js"),
  mysteries: () => import("./MysteriesPage.js"),
  reputation: () => import("./ReputationPage.js"),
  maps: () => import("./MapsPage.js"),
  entities: () => import("virtual:entity-index").then((m) => m.default),
};

const router = createBrowserRouter(appRoutes(campaignsOf(data), pages));

const root = document.getElementById("app");
if (root)
  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
