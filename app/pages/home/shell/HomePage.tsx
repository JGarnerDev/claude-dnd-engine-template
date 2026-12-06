// The campaign home, /<campaign>: what's next and what's still open. A main column
// holds the sessions card (the next planned session to run, one line when there's none,
// then where the last one left off; the whole recap is on its page) and the TODO's Do
// soon items, one line each (StillOpen.tsx). A rail at the right holds the party, each
// to their player guide, the ones at the table first. A phone stacks them (home.css).
// Sessions and PCs carry only their world's tag, so two campaigns in one world
// share a home. Wikilinks peek (PeekDrawer). The page puts itself on the trail.

import { Badge, Box, Card, Column, Divider, EmptyState, Heading, List, Row, Text } from "jeff-ui";
import { useLoaderData } from "react-router";
import { InlineMd } from "../session/MarkdownView.js";
import { urlId } from "./campaigns.js";
import { useCampaign } from "./CampaignContext.js";
import { type EntityTable, entityPath } from "./entities.js";
import {
  brief,
  plainText,
  type HomeData,
  type LastSession,
  type PartyMember,
  type SessionSummary,
} from "./home.js";
import "./home.css";
import { PeekDrawer } from "./PeekDrawer.js";
import { RouteLink } from "./RouteLink.js";
import { StillOpenCard } from "./StillOpen.js";
import { useTrailStep } from "./Trail.js";

export interface HomePageData {
  table: EntityTable;
  home: HomeData;
}

export function HomePage() {
  const { table, home } = useLoaderData() as HomePageData;
  const { current } = useCampaign();
  useTrailStep("Home");
  // A session's own page, when the entity index has it.
  const pageOf = (path: string) => {
    const e = table.all.find((x) => x.ref.path === path);
    return e && entityPath(current.id, e);
  };
  return (
    <PeekDrawer table={table}>
      <title>{`${current.label} · Home`}</title>
      <Box padding={4} className="home-root">
        <div className="home-layout">
          <Column gap={4} className="home-main">
            <Card>
              <Column gap={3}>
                <NextSession sessions={home.next} campaignId={current.id} />
                <Divider />
                <LastSession
                  last={home.last}
                  href={home.last ? pageOf(home.last.path) : undefined}
                />
              </Column>
            </Card>
            <StillOpenCard groups={home.prep} />
          </Column>
          <PartyCard party={home.party} />
        </div>
      </Box>
    </PeekDrawer>
  );
}
export { HomePage as Component };

const sessionLabel = (s: SessionSummary) => [s.name, s.date].filter(Boolean).join(" · ");

function NextSession({ sessions, campaignId }: { sessions: SessionSummary[]; campaignId: string }) {
  const [next, ...later] = sessions;
  if (!next)
    return (
      <Row gap={2} align="center">
        <Heading level={2} variant="eyebrow">
          Next
        </Heading>
        <Text tone="muted">Nothing planned.</Text>
      </Row>
    );
  const runTo = `/${campaignId}/run${next.number === null ? "" : `/${next.number}`}`;
  return (
    <Column gap={1}>
      <Row gap={2} align="center" justify="between">
        <Heading level={2} variant="eyebrow">
          {next.date ? `Next · planned for ${next.date}` : "Next"}
        </Heading>
        <RouteLink to={runTo} variant="button">
          Run it
        </RouteLink>
      </Row>
      <Heading level={3}>{next.name}</Heading>
      {next.description && (
        <Text lines={2} title={plainText(next.description)}>
          <InlineMd md={next.description} />
        </Text>
      )}
      {later.length > 0 && (
        <Text size="sm" tone="muted">
          {`Then ${later.map(sessionLabel).join("; ")}`}
        </Text>
      )}
    </Column>
  );
}

function LastSession({ last, href }: { last: LastSession | null; href: string | undefined }) {
  if (!last)
    return (
      <Row gap={2} align="center">
        <Heading level={2} variant="eyebrow">
          Last
        </Heading>
        <Text tone="muted">Nothing played yet.</Text>
      </Row>
    );
  // The cliffhanger is the short answer; the whole recap is on the session's page.
  const gist = last.cliffhanger || brief(last.recap || last.description);
  return (
    <Column gap={1}>
      <Heading level={2} variant="eyebrow">
        {last.date ? `Last · played ${last.date}` : "Last"}
      </Heading>
      <Heading level={3}>
        {href ? (
          <RouteLink to={href} variant="nav">
            {last.name}
          </RouteLink>
        ) : (
          last.name
        )}
      </Heading>
      {gist && (
        <Text tone="muted" lines={3} title={plainText(gist)}>
          <InlineMd md={gist} />
        </Text>
      )}
    </Column>
  );
}

// "[[Ben]]" -> "Ben": the player field is a link to their meta/players file.
const plainName = (s: string) => s.replace(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g, "$1");

// At the table first, then the ones away; each keeps the order the index gave.
const byPresence = (party: PartyMember[]) => [
  ...party.filter((pc) => !isAway(pc)),
  ...party.filter(isAway),
];
const isAway = (pc: PartyMember) => Boolean(pc.state) && pc.state !== "active";

// One level for the whole party reads once in the title, not on every row.
const sharedLevel = (party: PartyMember[]) => {
  const levels = new Set(party.map((pc) => pc.level));
  const [only] = levels;
  return levels.size === 1 && only ? only : "";
};

function PartyCard({ party }: { party: PartyMember[] }) {
  const level = sharedLevel(party);
  return (
    <Card title={level ? `Party · level ${level}` : "Party"}>
      {party.length === 0 ? (
        <EmptyState>No PCs in this world.</EmptyState>
      ) : (
        <List variant="divided">
          {byPresence(party).map((pc) => {
            const away = isAway(pc);
            const detail = [pc.raceClass, !level && pc.level && `level ${pc.level}`]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={pc.path} className={away ? "home-away" : undefined}>
                <Column gap={0}>
                  <Row gap={2} align="center" justify="between">
                    <RouteLink to={`/players/${urlId(pc.name)}`} variant="nav">
                      {pc.name}
                    </RouteLink>
                    <Row gap={1} align="center">
                      <Text as="span" size="sm" tone="muted">
                        {plainName(pc.player)}
                      </Text>
                      {away && <Badge size="sm">{pc.state}</Badge>}
                    </Row>
                  </Row>
                  <Text size="sm" tone="muted" lines={1} title={detail}>
                    {detail}
                  </Text>
                </Column>
              </li>
            );
          })}
        </List>
      )}
    </Card>
  );
}
