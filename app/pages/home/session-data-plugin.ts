// Vite plugin: feed the session runner (/<campaign>/run/<n>) its session.
//
// `/__session?session=<number or folder>` runs scripts/session-cards.py (flow
// chart + written plan + entity index as one JSON blob) and serves the result.
// With no `session`, $SESSION picks it; unset too, the script picks the earliest
// planned session that has a _flow.md, and the answer is `null` when there is
// none. A session asked for by number or name that doesn't exist is a 404.
//
// Entity bodies are not in the blob — the side panel fetches one on demand from
// `/__entity?path=<repo-relative .md>`, which serves only .md files under the
// entity layers. Editing any .md under those layers drops the cached blobs and
// reloads the page, which fetches its session again.

import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import type { Plugin } from "vite";
import { runPython } from "./run-python.js";

// meta/loot-options holds the items a plan hands out (confirmed loot options).
const ENTITY_DIRS = ["data", "historian", "scheduler", "meta/loot-options"];

function extract(repoRoot: string, session: string): string | null {
  const args = ["--root", repoRoot];
  if (session) args.push("--session", session);
  return runPython(repoRoot, "session-cards.py", args, "session-data");
}

export function sessionData(repoRoot: string): Plugin {
  // Extracted blobs by the session asked for ("" is the default one).
  const cached = new Map<string, string | null>();
  const roots = ENTITY_DIRS.map((d) => resolve(repoRoot, d));

  return {
    name: "session-data",

    configureServer(server) {
      server.middlewares.use("/__session", (req, res) => {
        const asked = new URL(req.url ?? "", "http://local").searchParams.get("session") ?? "";
        const session = asked || process.env.SESSION || "";
        if (!cached.has(session)) cached.set(session, extract(repoRoot, session));
        const blob = cached.get(session) ?? null;
        if (blob === null && asked) {
          res.statusCode = 404;
          res.end();
          return;
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(blob ?? "null");
      });

      server.middlewares.use("/__entity", (req, res) => {
        const rel = new URL(req.url ?? "", "http://local").searchParams.get("path") ?? "";
        const abs = resolve(repoRoot, rel);
        if (!abs.endsWith(".md") || !roots.some((r) => abs.startsWith(r + sep))) {
          res.statusCode = 403;
          res.end();
          return;
        }
        readFile(abs, "utf8").then(
          (text) => {
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.end(text);
          },
          () => {
            res.statusCode = 404;
            res.end();
          },
        );
      });

      // Re-extract on any entity edit, on a handout card edit (its artifact link), and
      // when the extractor itself changes.
      const script = resolve(repoRoot, "scripts", "session-cards.py");
      server.watcher.add([...roots, script]);
      const onChange = (file: string) => {
        const isEntity = file.endsWith(".md") && roots.some((r) => file.startsWith(r));
        const isCard =
          file.endsWith(".html") &&
          file.includes(`${sep}handouts${sep}`) &&
          roots.some((r) => file.startsWith(r));
        if (!isEntity && !isCard && resolve(file) !== script) return;
        cached.clear();
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("change", onChange);
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}
