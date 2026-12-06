// Dev config for pages/home — the user-facing timeline view fed by the LIVE
// campaign graph.
//
// `npm --prefix app run app` -> vite serves this with
// the campaign-data plugin, which runs scripts/timeline-data.py under the hood
// and hot-reloads on entity edits.
// One page app, routed by shell/routes.tsx: /<campaign> the campaign home (fed by
// the campaign-home plugin's /__home), /<campaign>/timeline[/tracks] the
// timeline, /<campaign>/run[/<n>] the session runner (session/, fetched from the
// session-data plugin's /__session), /players[/<pc>] the player guides (player/,
// fed by the player-guides plugin), /<campaign>/<kind>/<slug> an entity's page
// (its list from the entity-index plugin; Ctrl+K searches it).
// No build step: these pages are a local DM tool, served only by this dev server.

import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { optimizeDeps, reactCompiler } from "../../react-compiler";
import { campaignData } from "./campaign-data-plugin";
import { sessionData } from "./session-data-plugin";
import { playerGuides } from "./player-guide-plugin";
import { entityIndex } from "./entity-index-plugin";
import { campaignHome } from "./campaign-home-plugin";
import { campaignLists } from "./campaign-lists-plugin";

const here = dirname(fileURLToPath(import.meta.url)); // app/pages/home
const repoRoot = resolve(here, "..", "..", ".."); // up out of app/pages/home to the campaign repo root

export default defineConfig({
  root: here,
  plugins: [
    react(),
    reactCompiler(),
    campaignData(repoRoot),
    sessionData(repoRoot),
    playerGuides(repoRoot),
    entityIndex(repoRoot),
    campaignHome(repoRoot),
    campaignLists(repoRoot),
  ],
  optimizeDeps,
  server: {
    // Fixed port, shared with scripts/run.json: a second copy fails instead of
    // drifting to the next port. Start it with `npm --prefix app run app`.
    port: 5177,
    strictPort: true,
    open: true,
    // home imports charts from components/ and opens source .md via /@fs/ —
    // both live outside the page root, so allow the whole repo.
    fs: { allow: [repoRoot] },
  },
});
