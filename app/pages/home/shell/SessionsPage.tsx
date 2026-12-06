// Every session of the campaign's world, /<campaign>/sessions: the planned ones on
// top with a Run it link, then the played ones newest first, each to its own page
// when the entity index has it, with its cliffhanger and its handout cards.

import { Badge, Column, EmptyState, Link, Row, Table, Text, type TableColumn } from "jeff-ui";
import { InlineMd } from "../session/MarkdownView.js";
import { useCampaign } from "./CampaignContext.js";
import { entityPath } from "./entities.js";
import { plainText } from "./home.js";
import { ListPage, useListData } from "./ListPage.js";
import type { SessionRow } from "./lists.js";
import { RouteLink } from "./RouteLink.js";

export function SessionsPage() {
  const { table, lists } = useListData();
  const { current } = useCampaign();
  // A session's own page, when the entity index has it.
  const pageOf = (path: string) => {
    const e = table.all.find((x) => x.ref.path === path);
    return e && entityPath(current.id, e);
  };
  const runTo = (s: SessionRow) => `/${current.id}/run${s.number === null ? "" : `/${s.number}`}`;
  const columns: TableColumn<SessionRow>[] = [
    {
      key: "number",
      header: "#",
      width: "3.5rem",
      align: "end",
      cell: (s) => (s.number === null ? "" : s.number),
    },
    {
      key: "session",
      header: "Session",
      cell: (s) => <SessionCell s={s} href={pageOf(s.path)} />,
    },
    { key: "date", header: "Date", width: "8rem", cell: (s) => s.date },
    {
      key: "state",
      header: "",
      width: "7rem",
      align: "end",
      cell: (s) =>
        s.state === "planned" ? (
          <RouteLink to={runTo(s)} variant="button">
            Run it
          </RouteLink>
        ) : (
          <Badge size="sm">played</Badge>
        ),
    },
  ];
  return (
    <ListPage label="Sessions" table={table}>
      <Table
        columns={columns}
        rows={lists.sessions}
        rowKey={(s) => s.path}
        empty={<EmptyState>No sessions in this world yet.</EmptyState>}
      />
    </ListPage>
  );
}
export { SessionsPage as Component };

function SessionCell({ s, href }: { s: SessionRow; href: string | undefined }) {
  const gist = s.cliffhanger || s.description;
  return (
    <Column gap={1}>
      {href ? (
        <RouteLink to={href} variant="nav">
          {s.name}
        </RouteLink>
      ) : (
        <Text as="span" strong>
          {s.name}
        </Text>
      )}
      {gist && (
        <Text size="sm" tone="muted" lines={2} title={plainText(gist)}>
          <InlineMd md={gist} />
        </Text>
      )}
      {s.cards.length > 0 && (
        <Row gap={2} wrap>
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
        </Row>
      )}
    </Column>
  );
}
