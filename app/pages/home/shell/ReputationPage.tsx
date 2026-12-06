// The party's reputation, /<campaign>/reputation: every PC's fame and infamy as of the
// last scored session, drawn by the recap deck's board (session/Reputation.tsx).
// Only for the campaign with the `reputation` feature. What a tier unlocks stays in
// scheduler/campaign/_reputation.md.

import { EmptyState } from "jeff-ui";
import { ReputationBoard } from "../session/Reputation.js";
import { ListPage, useListData } from "./ListPage.js";

export function ReputationPage() {
  const { table, lists } = useListData();
  const r = lists.reputation;
  return (
    <ListPage label="Reputation" table={table}>
      {r && r.pcs.length ? (
        <ReputationBoard r={r} pcs={r.pcs} />
      ) : (
        <EmptyState>No deeds scored in this world yet.</EmptyState>
      )}
    </ListPage>
  );
}
export { ReputationPage as Component };
