// Build config for the player site: the timeline and the player guides as a
// static site the players can open, with none of the DM material.
//
// `npm --prefix app run build:players` builds it into app/dist/player-site, then
// checks the output for DM material (leak-check.ts).
//
// Only player-safe data reaches the bundle: the campaign-data plugin runs the
// extractor's players view (--players: played sessions and what the party
// knows, no file paths), and the player-guides plugin reads meta/player-guides.
// The DM-only plugins (session-data, entity-index, campaign-home) are not
// registered, so a page that imported their modules would fail to build rather
// than ship them. The site routes by hash (/#/redwater/timeline), so it works
// from any static host, GitHub Pages included, under any base path.

import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { reactCompiler } from "../../react-compiler";
import { campaignData } from "../home/campaign-data-plugin";
import { playerGuides } from "../home/player-guide-plugin";

const here = dirname(fileURLToPath(import.meta.url)); // app/pages/players-site
const repoRoot = resolve(here, "..", "..", "..");

export default defineConfig({
  root: here,
  base: "./",
  plugins: [
    react(),
    reactCompiler(),
    campaignData(repoRoot, { view: "players" }),
    playerGuides(repoRoot),
  ],
  build: {
    outDir: resolve(here, "..", "..", "dist", "player-site"),
    emptyOutDir: true,
    // No source maps: the site ships what it runs and nothing more.
    sourcemap: false,
  },
});
