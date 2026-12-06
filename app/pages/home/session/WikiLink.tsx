// A [[wikilink]] in campaign prose. Clicking it opens the entity in the side panel;
// a name the campaign doesn't know is flagged `is-missing` (and still opens, to
// show that it's missing). In the runner it acts rather than navigates, so it's an
// InlineButton. Where the entity has a page (SessionContext's `hrefFor`) it's a
// Link to it: a plain click still opens the panel, a Ctrl or middle click the page.

import type { MouseEvent, ReactNode } from "react";
import { InlineButton, Link } from "jeff-ui";
import { useSession } from "./SessionContext.js";

const isPlainClick = (e: MouseEvent) =>
  e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;

export function WikiLink({ entity, children }: { entity: string; children?: ReactNode }) {
  const { known, openEntity, hrefFor } = useSession();
  const found = known(entity);
  const href = found ? hrefFor?.(entity) : undefined;
  if (href)
    return (
      <Link
        className="sr-wiki"
        href={href}
        data-entity={entity}
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          openEntity(entity);
        }}
      >
        {children ?? entity}
      </Link>
    );
  return (
    <InlineButton
      className={found ? "sr-wiki" : "sr-wiki is-missing"}
      hue={found ? undefined : "var(--ui-muted)"}
      data-entity={entity}
      onClick={() => openEntity(entity)}
    >
      {children ?? entity}
    </InlineButton>
  );
}
