// Vite plugin: feed the player guide page (/players) every guide in
// meta/player-guides/*.md (files starting with `_` are templates and skipped).
//
// Each guide comes with the PC file's current `level` and stats, read from
// historian/characters/pcs/<pc>.md (or, for a companion with no PC file, its creature file
// historian/creatures/<pc>.md, which has stats but no level), and the completed sessions whose `pcs_present`
// lists the PC (historian/sessions/), so the page can warn when the guide lags either.
// Exposed as the virtual module `virtual:player-guides`; editing a guide, a PC or
// creature file, or a session reloads the page.

import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import {
  frontmatterList,
  frontmatterValue,
  pcStats,
  type GuideFile,
  type PcStats,
} from "./player/guide-file.js";

const VIRTUAL_ID = "virtual:player-guides";
const RESOLVED_ID = "\0" + VIRTUAL_ID;

function readText(path: string): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

interface PcFile {
  pcLevel: number | null;
  stats: PcStats | null;
  statsProblem: string | null;
}

/** Where a guide's stats can come from, first match wins (paths relative to the repo root). */
const STAT_DIRS = [
  ["historian", "characters", "pcs"],
  ["historian", "creatures"],
] as const;

/**
 * What the page needs from the PC's file (historian/characters/pcs/<pc>.md) or, failing
 * that, a companion's creature file (historian/creatures/<pc>.md). Bad stats are
 * reported with the file's path, not thrown.
 */
function pcFile(repoRoot: string, pc: string): PcFile {
  for (const dir of STAT_DIRS) {
    const text = readText(resolve(repoRoot, ...dir, `${pc}.md`));
    if (text === null) continue;
    const raw = frontmatterValue(text, "level");
    const pcLevel = raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
    try {
      return { pcLevel, stats: pcStats(text), statsProblem: null };
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      return {
        pcLevel,
        stats: null,
        statsProblem: `${why} (in ${[...dir, `${pc}.md`].join("/")})`,
      };
    }
  }
  return { pcLevel: null, stats: null, statsProblem: null };
}

interface PlayedSession {
  number: number;
  pcs: string[];
}

/** A session record's path: `Session NN Name.md`, flat or in its own `Session NN Name/` folder. */
function sessionFiles(sessionsDir: string): string[] {
  let entries;
  try {
    entries = readdirSync(sessionsDir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((e) => e.name.startsWith("Session "))
    .map((e) =>
      e.isDirectory() ? resolve(sessionsDir, e.name, `${e.name}.md`) : resolve(sessionsDir, e.name),
    )
    .filter((p) => p.endsWith(".md"));
}

export function playedSessions(sessionsDir: string): PlayedSession[] {
  return sessionFiles(sessionsDir).flatMap((path) => {
    const text = readText(path);
    if (text === null || frontmatterValue(text, "state") !== "completed") return [];
    const raw = frontmatterValue(text, "session_number");
    if (raw === null || !/^\d+$/.test(raw)) return [];
    return [{ number: Number(raw), pcs: frontmatterList(text, "pcs_present") }];
  });
}

function sessionsWith(sessions: readonly PlayedSession[], pc: string): number[] {
  return sessions
    .filter((s) => s.pcs.includes(pc))
    .map((s) => s.number)
    .sort((a, b) => a - b);
}

export function loadGuides(repoRoot: string): GuideFile[] {
  const guidesDir = resolve(repoRoot, "meta", "player-guides");
  const sessions = playedSessions(resolve(repoRoot, "historian", "sessions"));
  let names: string[];
  try {
    names = readdirSync(guidesDir).filter((n) => n.endsWith(".md") && !n.startsWith("_"));
  } catch {
    return [];
  }
  return names.sort().map((file) => {
    const text = readText(resolve(guidesDir, file)) ?? "";
    const pc = frontmatterValue(text, "pc") ?? file.replace(/\.md$/, "");
    return { file, text, ...pcFile(repoRoot, pc), sessionsPlayed: sessionsWith(sessions, pc) };
  });
}

export function playerGuides(repoRoot: string): Plugin {
  const watched = [
    resolve(repoRoot, "meta", "player-guides"),
    ...STAT_DIRS.map((dir) => resolve(repoRoot, ...dir)),
    resolve(repoRoot, "historian", "sessions"),
  ];
  return {
    name: "player-guides",

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },

    load(id) {
      if (id !== RESOLVED_ID) return;
      return `export default ${JSON.stringify(loadGuides(repoRoot))};`;
    },

    configureServer(server) {
      server.watcher.add(watched);
      const onChange = (file: string) => {
        if (!file.endsWith(".md") || !watched.some((d) => resolve(file).startsWith(d))) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("change", onChange);
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}
