// Vite plugin: every entity's frontmatter summary, for the Ctrl+K palette and the
// entity pages (/<campaign>/<kind>/<slug>).
//
// Runs `scripts/session-cards.py --entities` (the same index the runner gets in its
// session blob: name, type, subtype, description, campaign, aliases, path) and
// exposes `{root, entities}` as the virtual module `virtual:entity-index`. The app
// imports it lazily, so the extractor runs only once the palette or an entity page
// first needs it. Bodies are not here: they load through `/__entity`.
//
// Editing, adding or removing any .md under the entity layers drops the cache and
// reloads the page.

import { resolve } from "node:path";
import type { Plugin } from "vite";
import { runPython } from "./run-python.js";

const VIRTUAL_ID = "virtual:entity-index";
const RESOLVED_ID = "\0" + VIRTUAL_ID;

// The layers session-cards.py reads entities from (ENTITY_DIRS and LOOT_DIR).
const ENTITY_DIRS = ["data", "historian", "scheduler", "meta/loot-options"];

const EMPTY = '{"root":"","entities":[]}';

export function entityIndex(repoRoot: string): Plugin {
  let cached: string | null = null;
  const roots = ENTITY_DIRS.map((d) => resolve(repoRoot, d));
  const script = resolve(repoRoot, "scripts", "session-cards.py");

  return {
    name: "entity-index",

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },

    load(id) {
      if (id !== RESOLVED_ID) return;
      cached ??=
        runPython(
          repoRoot,
          "session-cards.py",
          ["--entities", "--root", repoRoot],
          "entity-index",
        ) ?? EMPTY;
      return `export default ${cached};`;
    },

    configureServer(server) {
      server.watcher.add([...roots, script]);
      const onChange = (file: string) => {
        const isEntity = file.endsWith(".md") && roots.some((r) => file.startsWith(r));
        if (!isEntity && resolve(file) !== script) return;
        cached = null;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (!mod) return; // never loaded: nothing on screen to refresh
        server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("change", onChange);
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}
