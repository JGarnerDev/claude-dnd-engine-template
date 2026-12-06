// Vite plugin: feed the list pages (/<campaign>/sessions, /mysteries, /reputation, /maps).
//
// `/__lists?world=<campaign tag>` runs scripts/campaign-lists.py (every session of the
// world, the mysteries tracker, the latest reputation, the map images on disk) and
// serves its JSON. An empty world means every world. Answers are cached per world;
// editing any .md under historian/ or scheduler/, any file under maps/, or the script
// itself, drops the cache.
//
// `/__map?path=<repo-relative image>` serves one map image, and only images under maps/:
// no map is committed, so the page shows whatever scripts/fetch-maps.py fetched.

import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import type { Plugin } from "vite";
import { runPython } from "./run-python.js";

const DIRS = ["historian", "scheduler"];
const IMAGE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
};

// The image's content type when `rel` names an image under maps/, else null.
export function mapImageType(repoRoot: string, rel: string): string | null {
  const maps = resolve(repoRoot, "maps");
  const abs = resolve(repoRoot, rel);
  if (!abs.startsWith(maps + sep)) return null;
  return IMAGE_TYPES[extname(abs).toLowerCase()] ?? null;
}

export function campaignLists(repoRoot: string): Plugin {
  const cached = new Map<string, string | null>();
  const roots = DIRS.map((d) => resolve(repoRoot, d));
  const maps = resolve(repoRoot, "maps");
  const script = resolve(repoRoot, "scripts", "campaign-lists.py");

  return {
    name: "campaign-lists",

    configureServer(server) {
      server.middlewares.use("/__lists", (req, res) => {
        const world = new URL(req.url ?? "", "http://local").searchParams.get("world") ?? "";
        if (!cached.has(world))
          cached.set(
            world,
            runPython(
              repoRoot,
              "campaign-lists.py",
              ["--world", world, "--root", repoRoot],
              "campaign-lists",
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

      server.middlewares.use("/__map", (req, res) => {
        const rel = new URL(req.url ?? "", "http://local").searchParams.get("path") ?? "";
        const type = mapImageType(repoRoot, rel);
        if (!type) {
          res.statusCode = 403;
          res.end();
          return;
        }
        readFile(resolve(repoRoot, rel)).then(
          (bytes) => {
            res.setHeader("Content-Type", type);
            res.end(bytes);
          },
          () => {
            res.statusCode = 404;
            res.end();
          },
        );
      });

      server.watcher.add([...roots, maps, script]);
      const onChange = (file: string) => {
        const abs = resolve(file);
        const isEntity = abs.endsWith(".md") && roots.some((r) => abs.startsWith(r));
        if (!isEntity && !abs.startsWith(maps + sep) && abs !== script) return;
        cached.clear();
      };
      server.watcher.on("change", onChange);
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}
