// The peek: wikilinks inside it are real links to their entity pages, and a plain
// click on one peeks at that entity in a drawer over the page (links in the peek
// peek too). The peek's Open page goes to the entity's page; a Ctrl or middle click
// on a link opens the page in a new tab. Escape or Close shuts it, and going to
// another page shuts it too. Used by the entity pages and the campaign home.

import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Drawer, Icon, IconButton, Row } from "jeff-ui";
import { useLocation } from "react-router";
import { EntityView } from "../session/EntityView.js";
import { SessionContext, type SessionCtx } from "../session/SessionContext.js";
import "../session/session.css";
import { useCampaign } from "./CampaignContext.js";
import { type EntityEntry, type EntityTable, entityPath } from "./entities.js";
import { RouteLink } from "./RouteLink.js";

// A peek belongs to the page it was opened on.
interface Peek {
  on: string;
  entry: EntityEntry;
}

export function PeekDrawer({ table, children }: { table: EntityTable; children: ReactNode }) {
  const { current } = useCampaign();
  const here = useLocation().pathname;
  const [peek, setPeek] = useState<Peek | null>(null);
  const shown = peek?.on === here ? peek.entry : undefined;
  const panel = useRef<HTMLElement>(null);
  // Braces matter: Chrome's scrollTo returns a Promise, which React would take as cleanup.
  useLayoutEffect(() => {
    panel.current?.scrollTo?.({ top: 0 });
  }, [shown?.ref.path]);
  const links: SessionCtx = {
    known: (name) => table.byName(name) !== undefined,
    hrefFor: (name) => {
      const to = table.byName(name);
      return to && entityPath(current.id, to);
    },
    openEntity: (name) => {
      const to = table.byName(name);
      if (to) setPeek({ on: here, entry: to });
    },
  };
  const close = () => setPeek(null);
  return (
    <SessionContext value={links}>
      <Drawer
        label="Peek"
        open={shown !== undefined}
        onClose={close}
        panelRef={panel}
        header={
          shown && (
            <Row grow justify="between" align="center" gap={2}>
              <RouteLink to={entityPath(current.id, shown)} variant="button">
                Open page
              </RouteLink>
              <IconButton label="Close the peek" onClick={close}>
                <Icon name="close" />
              </IconButton>
            </Row>
          )
        }
        panel={shown && <EntityView e={shown.ref} root={table.root} />}
      >
        {children}
      </Drawer>
    </SessionContext>
  );
}
