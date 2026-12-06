// The campaign's mysteries, /<campaign>/mysteries: the DM's answer key
// (scheduler/campaign/_mysteries.md), each open question a fold holding its answer,
// then the answered ones. Only for a campaign with the `mysteries` feature (meta/campaigns.md).

import { Column, Disclosure, EmptyState, Heading } from "jeff-ui";
import { unlink } from "../session/deck.js";
import { InlineMd, Markdown } from "../session/MarkdownView.js";
import type { Section } from "../session/types.js";
import { ListPage, useListData } from "./ListPage.js";

export function MysteriesPage() {
  const { table, lists } = useListData();
  const m = lists.mysteries;
  return (
    <ListPage label="Mysteries" table={table}>
      {!m ? (
        <EmptyState>This world keeps no mysteries answer key.</EmptyState>
      ) : (
        <>
          <Answers title="Open" sections={m.open} empty="No open mysteries." />
          {m.answered.length > 0 && <Answers title="Answered" sections={m.answered} />}
        </>
      )}
    </ListPage>
  );
}
export { MysteriesPage as Component };

function Answers({
  title,
  sections,
  empty,
}: {
  title: string;
  sections: Section[];
  empty?: string;
}) {
  return (
    <Column gap={2}>
      <Heading level={2} variant="eyebrow">
        {`${title} (${sections.length})`}
      </Heading>
      {sections.length === 0 && empty ? <EmptyState>{empty}</EmptyState> : null}
      {sections.map((s) => (
        <Disclosure key={s.title} title={<InlineMd md={unlink(s.title)} />}>
          <Markdown md={s.md} />
        </Disclosure>
      ))}
    </Column>
  );
}
