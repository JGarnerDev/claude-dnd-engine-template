// Vite plugin: feed the campaign home (/<campaign>) what's next and what's still open.
//
// `/__home?world=<campaign tag>` runs scripts/campaign-home.py (next planned sessions,
// the last played one, the party, TODO.md's "Do soon" section) and serves its JSON.
// An empty world means every world (the stand-in campaign). Answers are cached per
// world; editing any .md under historian/ or scheduler/, or TODO.md, or the script
// itself, drops the cache.

import { resolve } from "node:path";
import type { Plugin } from "vite";
import { runPython } from "./run-python.js";

const DIRS = ["historian", "scheduler"];

export function campaignHome(repoRoot: string): Plugin {
  const cached = new Map<string, string | null>();
  const roots = DIRS.map((d) => resolve(repoRoot, d));
  const todo = resolve(repoRoot, "TODO.md");
  const script = resolve(repoRoot, "scripts", "campaign-home.py");

  return {
    name: "campaign-home",

    configureServer(server) {
      server.middlewares.use("/__home", (req, res) => {
        const world = new URL(req.url ?? "", "http://local").searchParams.get("world") ?? "";
        if (!cached.has(world))
          cached.set(
            world,
            runPython(
              repoRoot,
              "campaign-home.py",
              ["--world", world, "--root", repoRoot],
              "campaign-home",
            ),
          );
        const blob = cached.get(world) ?? null;
        if (blob === null) {
          res.statusCode = 500;
          res.end();
          return;
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(blob);
      });

      server.watcher.add([...roots, todo, script]);
      const onChange = (file: string) => {
        const abs = resolve(file);
        const isEntity = abs.endsWith(".md") && roots.some((r) => abs.startsWith(r));
        if (!isEntity && abs !== todo && abs !== script) return;
        cached.clear();
      };
      server.watcher.on("change", onChange);
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}
