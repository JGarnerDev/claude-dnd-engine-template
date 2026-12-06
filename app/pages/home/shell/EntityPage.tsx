// One entity's page, /<campaign>/<kind>/<slug>: the runner's entity view (header,
// fields, body fetched from /__entity), its wikilinks peeking in a drawer
// (PeekDrawer). The page puts itself on the trail.

import { Box } from "jeff-ui";
import { useLoaderData } from "react-router";
import { EntityView } from "../session/EntityView.js";
import { useCampaign } from "./CampaignContext.js";
import type { EntityEntry, EntityTable } from "./entities.js";
import { PeekDrawer } from "./PeekDrawer.js";
import { useTrailStep } from "./Trail.js";

export interface EntityPageData {
  table: EntityTable;
  entry: EntityEntry;
}

export function EntityPage() {
  const { table, entry } = useLoaderData() as EntityPageData;
  const { current } = useCampaign();
  useTrailStep(entry.ref.name);
  return (
    <PeekDrawer table={table}>
      <title>{`${entry.ref.name} · ${current.label}`}</title>
      <Box padding={4}>
        <EntityView e={entry.ref} root={table.root} />
      </Box>
    </PeekDrawer>
  );
}
export { EntityPage as Component };
