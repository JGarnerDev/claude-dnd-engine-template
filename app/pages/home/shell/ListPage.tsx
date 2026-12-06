// The frame every list page shares (/<campaign>/sessions, /mysteries, /reputation,
// /maps): it puts the page on the trail, titles the tab, lets wikilinks peek, and
// hands the page the loader's data.

import type { ReactNode } from "react";
import { Box, Column, Heading } from "jeff-ui";
import { useLoaderData } from "react-router";
import { useCampaign } from "./CampaignContext.js";
import type { EntityTable } from "./entities.js";
import type { ListsData } from "./lists.js";
import "./lists.css";
import { PeekDrawer } from "./PeekDrawer.js";
import { useTrailStep } from "./Trail.js";

export interface ListPageData {
  table: EntityTable;
  lists: ListsData;
}

export function useListData(): ListPageData {
  return useLoaderData() as ListPageData;
}

export function ListPage({
  label,
  table,
  children,
}: {
  label: string;
  table: EntityTable;
  children: ReactNode;
}) {
  const { current } = useCampaign();
  useTrailStep(label);
  return (
    <PeekDrawer table={table}>
      <title>{`${current.label} · ${label}`}</title>
      <Box padding={4} className="lists-root">
        <Column gap={4} className="lists-page">
          <Heading level={1} size="xl">
            {label}
          </Heading>
          {children}
        </Column>
      </Box>
    </PeekDrawer>
  );
}
