// Maps and handouts, /<campaign>/maps: the world map, locations and battle maps from
// maps/ as thumbnails, each opening the full image (with its DM key when there is one),
// then each session's handout cards. Map images aren't committed:
// `uv run scripts/fetch-maps.py` fetches them.

import { Card, Column, EmptyState, Grid, Heading, Link, Row, Text } from "jeff-ui";
import { ListPage, useListData } from "./ListPage.js";
import { mapUrl, type MapGroup, type SessionRow } from "./lists.js";

export function MapsPage() {
  const { table, lists } = useListData();
  const withCards = lists.sessions.filter((s) => s.cards.length > 0);
  return (
    <ListPage label="Maps and handouts" table={table}>
      {lists.maps.length === 0 && withCards.length === 0 && (
        <EmptyState>
          No maps or handouts in this world. Map images aren't committed: run{" "}
          <code>uv run scripts/fetch-maps.py</code>.
        </EmptyState>
      )}
      {lists.maps.map((g) => (
        <MapGrid key={g.title} g={g} />
      ))}
      {withCards.length > 0 && <Handouts sessions={withCards} />}
    </ListPage>
  );
}
export { MapsPage as Component };

function MapGrid({ g }: { g: MapGroup }) {
  return (
    <Column gap={2}>
      <Heading level={2} variant="eyebrow">
        {g.title}
      </Heading>
      <Grid min="14rem" gap={3}>
        {g.items.map((m) => (
          <Column key={m.path} gap={1}>
            <a href={mapUrl(m.path)} target="_blank" rel="noreferrer" title={m.title}>
              <img loading="lazy" className="lists-map-thumb" src={mapUrl(m.path)} alt={m.title} />
            </a>
            <Row gap={2} align="baseline" wrap>
              <Text as="span" size="sm">
                {m.title}
              </Text>
              {m.key && (
                <Link href={mapUrl(m.key)} target="_blank" rel="noreferrer">
                  Key
                </Link>
              )}
            </Row>
          </Column>
        ))}
      </Grid>
    </Column>
  );
}

function Handouts({ sessions }: { sessions: SessionRow[] }) {
  return (
    <Column gap={2}>
      <Heading level={2} variant="eyebrow">
        Handouts
      </Heading>
      <Grid min="20rem" gap={3}>
        {sessions.map((s) => (
          <Card key={s.path}>
            <Column gap={1}>
              <Text strong>{s.name}</Text>
              {s.cards.map((c) =>
                c.url ? (
                  <Link key={c.path} href={c.url} target="_blank" rel="noreferrer">
                    {c.title}
                  </Link>
                ) : (
                  <Text key={c.path} as="span" size="sm" tone="muted" title="Not published yet">
                    {c.title}
                  </Text>
                ),
              )}
            </Column>
          </Card>
        ))}
      </Grid>
    </Column>
  );
}
