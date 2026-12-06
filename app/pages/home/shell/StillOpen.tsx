// The campaign home's Still open card: TODO.md's Do soon items, one line each, grouped
// by their `###` heading and flowed into two columns when there's room (home.css). A
// line is the item's number, who acts and its headline (home.ts headline()). Chips narrow it to one person's items; parked and FYI items
// wait behind their own chip. A row opens to the item's whole text, its wikilinks
// peeking. TODO.md keeps the prose around the items; the home shows only the items.

import { useState } from "react";
import { Badge, Card, Chip, Column, Disclosure, EmptyState, Heading, Row, Text } from "jeff-ui";
import { Markdown } from "../session/MarkdownView.js";
import { busiestPeople, headline, isWaiting, type PrepGroup, type PrepItem } from "./home.js";

export function StillOpenCard({ groups }: { groups: PrepGroup[] }) {
  const [person, setPerson] = useState<string | null>(null);
  const [showWaiting, setShowWaiting] = useState(false);
  const items = groups.flatMap((g) => g.items);
  const active = items.filter((i) => !isWaiting(i));
  const waiting = items.length - active.length;
  const people = busiestPeople(showWaiting ? items : active);
  const keep = (i: PrepItem) =>
    (showWaiting || !isWaiting(i)) && (person === null || i.people.includes(person));
  const shown = groups
    .map((g) => ({ ...g, items: g.items.filter(keep) }))
    .filter((g) => g.items.length > 0);

  if (items.length === 0)
    return (
      <Card title="Still open">
        <EmptyState>Nothing to do soon.</EmptyState>
      </Card>
    );
  return (
    <Card title={`Still open · ${active.length}`}>
      <Column gap={3}>
        <Row gap={1} role="group" aria-label="Whose items">
          <Chip pressed={person === null} onToggle={() => setPerson(null)}>
            Everyone
          </Chip>
          {people.map((p) => (
            <Chip
              key={p.name}
              pressed={person === p.name}
              onToggle={(on) => setPerson(on ? p.name : null)}
            >
              {`${p.name} ${p.count}`}
            </Chip>
          ))}
          {waiting > 0 && (
            <Chip pressed={showWaiting} onToggle={setShowWaiting}>
              {`Parked & FYI ${waiting}`}
            </Chip>
          )}
        </Row>
        {shown.length === 0 ? (
          <EmptyState>Nothing open for {person}.</EmptyState>
        ) : (
          <div className="home-open-groups">
            {shown.map((g) => (
              <Column gap={1} key={g.title} className="home-open-group">
                {g.title && (
                  <Heading level={4} variant="eyebrow">
                    {g.title}
                  </Heading>
                )}
                <div>
                  {g.items.map((i) => (
                    <ItemRow key={i.number || i.text} item={i} />
                  ))}
                </div>
              </Column>
            ))}
          </div>
        )}
      </Column>
    </Card>
  );
}

// Who acts, as badges: the first two, then "+N" for the rest.
const MAX_WHO = 2;

function ItemRow({ item }: { item: PrepItem }) {
  const { head, rest } = headline(item);
  // "anyone" and "the group" aren't people but still say who.
  const names = item.people.length > 0 ? item.people : [item.who].filter(Boolean);
  const shownPeople = names.slice(0, MAX_WHO);
  const more = names.length - shownPeople.length;
  return (
    <Disclosure
      variant="flush"
      title={
        <span className="home-item" title={[item.who, head, rest].filter(Boolean).join(" · ")}>
          <Text as="span" size="sm" tone="muted" mono numeric className="home-item-number">
            {item.number}
          </Text>
          {shownPeople.map((p) => (
            <Badge key={p} size="sm">
              {p}
            </Badge>
          ))}
          {more > 0 && <Badge size="sm">{`+${more}`}</Badge>}
          <Text as="span" lines={1} className="home-item-text">
            <Text as="span" strong>
              {head}
            </Text>
            {rest && (
              <Text as="span" tone="muted">
                {` · ${rest}`}
              </Text>
            )}
          </Text>
        </span>
      }
      aside={
        item.note ? (
          <Text as="span" size="sm" tone="muted">
            {item.note}
          </Text>
        ) : undefined
      }
    >
      <Markdown md={item.text} />
    </Disclosure>
  );
}
