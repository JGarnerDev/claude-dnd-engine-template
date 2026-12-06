// The player guide page: one PC's guide (meta/player-guides/<PC>.md) as tabs, one
// per `## ` section, each shown as cards of tappable plays (GuidePlays). A search box
// above the tabs finds plays across every section. The PC's stats (GuideStats) and the
// guide's `## Notes` and `## Roleplay` sit apart in two sticky rails on a wide screen:
// Abilities then Roleplay at the left, Skills then Notes at the right (the left rail
// drops under the right when the screen is too narrow for both). The stat folds start
// open, the Notes and Roleplay panels folded. On a phone each group is folded above the
// search. Starred plays (favorites) are kept per PC in this browser, like the done to-dos.
// A PC picker when there are several guides (the caller keeps the pick: the app
// shell holds it in the URL, /players/<pc>); a notice when the PC file's level has
// moved past the guide's.

import { useState, type ReactNode } from "react";
import {
  Box,
  Column,
  Disclosure,
  EmptyState,
  Link,
  Notice,
  PageHeader,
  SearchInput,
  Select,
  Tabs,
} from "jeff-ui";
import {
  isBehind,
  isSessionsBehind,
  parseGuide,
  sessionsSince,
  type Guide,
  type GuideFile,
} from "./guide-file.js";
import { searchTree, searchWords, treeOf } from "./guide-items.js";
import { splitNotes } from "./guide-notes.js";
import { GuideNotes, ROLEPLAY_HUE } from "./GuideNotes.js";
import { GuideAbilities, GuideSkills } from "./GuideStats.js";
import { onlyHit, SearchPlays, SectionPlays, type Opened } from "./GuidePlays.js";
import { useStoredSet } from "./stored-set.js";
import "./player.css";

function StaleNotice({ guide }: { guide: Guide }) {
  const levels = isBehind(guide);
  const sessions = isSessionsBehind(guide);
  if (!levels && !sessions) return null;
  const missed = sessionsSince(guide);
  return (
    <Notice tone="warn" className="pg-stale">
      {levels && (
        <>
          {guide.pc} is level {guide.pcLevel}, but this guide is for level {guide.level}.{" "}
        </>
      )}
      {sessions && (
        <>
          This guide was last checked at session {guide.confirmed || "0"}, and {guide.pc} has played{" "}
          {missed.length} since ({missed.join(", ")}).{" "}
        </>
      )}
      Run <code>/player-guide {guide.pc}</code> to refresh it.
    </Notice>
  );
}

function GuideBody({ guide, header }: { guide: Guide; header: ReactNode }) {
  const { sections, panels, roleplay } = splitNotes(guide.sections);
  const [tab, setTab] = useState(sections[0]?.slug ?? "");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Opened | null>(null);
  const done = useStoredSet(`player-guide/${guide.pc}/done`);
  const favs = useStoredSet(`player-guide/${guide.pc}/favs`);
  const tree = treeOf(sections);
  const section = tree.find((s) => s.slug === tab) ?? tree[0];
  const words = searchWords(query);
  // Tapping the open play again closes it.
  const tap = (o: Opened) => setOpen(open?.key === o.key ? null : o);
  const notes = <GuideNotes panels={panels} done={done} start="folded" />;
  const hooks = <GuideNotes panels={roleplay} done={done} hue={ROLEPLAY_HUE} start="folded" />;
  const hasStats = guide.stats !== null || guide.statsProblem !== null;
  const abilities = (
    <GuideAbilities
      pc={guide.pc}
      level={guide.pcLevel}
      stats={guide.stats}
      problem={guide.statsProblem}
    />
  );
  const skills = <GuideSkills pc={guide.pc} stats={guide.stats} />;
  const right = guide.stats !== null || panels.length > 0;
  const left = hasStats || roleplay.length > 0;
  const rail = right || left;
  return (
    <div className={rail ? "pg-layout pg-layout-rail" : "pg-layout"}>
      <Column gap={3} className="pg-main">
        {header}
        <StaleNotice guide={guide} />
        {hasStats && (
          <Disclosure title="Stats" className="pg-notes-phone">
            <Column gap={3}>
              {abilities}
              {skills}
            </Column>
          </Disclosure>
        )}
        {panels.length > 0 && (
          <Disclosure title="Notes" className="pg-notes-phone">
            <Column gap={3}>{notes}</Column>
          </Disclosure>
        )}
        {roleplay.length > 0 && (
          <Disclosure title="Roleplay" className="pg-notes-phone">
            <Column gap={3}>{hooks}</Column>
          </Disclosure>
        )}
        {tree.length > 0 && (
          <SearchInput
            label="Find a play"
            placeholder="flyers, prone, heal…"
            value={query}
            onChange={(v) => {
              setQuery(v);
              // A search down to one play opens it.
              setOpen(onlyHit(searchTree(tree, searchWords(v))));
            }}
          />
        )}
        {words.length > 0 ? (
          <SearchPlays
            hits={searchTree(tree, words)}
            query={query}
            open={open}
            onTap={tap}
            favs={favs}
          />
        ) : (
          section && (
            <>
              <Tabs
                label="Guide sections"
                items={tree.map((s) => ({ value: s.slug, label: s.title }))}
                selected={section.slug}
                onPick={(v) => {
                  if (!v) return;
                  setTab(v);
                  setOpen(null);
                }}
                className="pg-tabs"
              />
              <SectionPlays section={section} open={open} onTap={tap} favs={favs} />
            </>
          )
        )}
      </Column>
      {right && (
        <aside className="pg-side pg-side-right" aria-label="Skills and notes">
          {skills}
          {notes}
        </aside>
      )}
      {left && (
        <aside className="pg-side pg-side-left" aria-label="Abilities and roleplay">
          {abilities}
          {hooks}
        </aside>
      )}
    </div>
  );
}

export interface PlayerGuideProps {
  files: readonly GuideFile[];
  // The PC whose guide shows; left out (or unknown), the first guide's.
  pc?: string;
  onPick?: (pc: string) => void;
}

export function PlayerGuide({ files, pc: picked, onPick = () => {} }: PlayerGuideProps) {
  const guides = files.map(parseGuide);
  const guide = guides.find((g) => g.pc === picked) ?? guides[0];
  const home = (
    <Link variant="button" href="/" className="pg-home">
      Timeline
    </Link>
  );

  if (!guide)
    return (
      <Box padding={4} className="pg-root">
        <Column gap={3} className="pg-empty-page">
          <PageHeader title="Player guide">{home}</PageHeader>
          <EmptyState className="pg-empty">
            No player guides yet. Run <code>/player-guide</code> to write one.
          </EmptyState>
        </Column>
      </Box>
    );

  return (
    <Box padding={4} className="pg-root">
      <GuideBody
        key={guide.pc}
        guide={guide}
        header={
          <PageHeader title={`${guide.pc} Player Guide`}>
            {guides.length > 1 && (
              <Select
                label="Character"
                options={guides.map((g) => g.pc)}
                value={guide.pc}
                onChange={onPick}
                className="pg-pick"
              />
            )}
            {home}
          </PageHeader>
        }
      />
    </Box>
  );
}
