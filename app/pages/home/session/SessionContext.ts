// What every component deep in the runner needs without threading it through props:
// which entity names resolve (a link to a missing one is flagged), and how to open
// one in the side panel. Runner.tsx provides it; tests can wrap a component in it.
// The shell's entity pages also give each name its page (`hrefFor`), so a wikilink
// is a real link there: a plain click still calls openEntity (the peek), a Ctrl or
// middle click opens the page in a new tab.

import { createContext, useContext } from "react";
import type { Known } from "./markdown.js";

export interface SessionCtx {
  known: Known;
  openEntity: (name: string) => void;
  hrefFor?: (name: string) => string | undefined;
}

export const SessionContext = createContext<SessionCtx>({
  known: () => true,
  openEntity: () => {},
});

export const useSession = (): SessionCtx => useContext(SessionContext);
