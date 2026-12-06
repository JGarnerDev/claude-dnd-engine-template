---
description: "Plain-language DM dashboard of everything needing attention: player questionnaires, drafts, sessions awaiting recap, housekeeping."
---

Give the DM a plain-language summary of everything that needs attention or action — outstanding player questionnaires, unfinished drafts, sessions awaiting canonization, engine housekeeping.

**Audience note: the output is for a DM, not an engine operator.** The DM's name appears in the script header (`DM: <name>` — sourced from the active campaign's `dm:` field — read it, don't assume; the DM can differ per campaign and rotate within one). If that name differs from the DM the existing dashboard's Scope line names, lead with it: "the dashboard still names `<old>` as DM: finish the rotation with `/handover`". Address them by name where it reads naturally, and never list the DM as someone to "chase" — 🙋 chasing is for players; the DM's own creative calls are just stated as theirs. No frontmatter jargon, no file paths unless the DM would open the file, no internal terms (`exists: false`, "canonize" → say "make official", "stale index" → say "search needs a refresh"). Every line says *what* and *why it matters* in one sentence.

---

## Step 1 — Gather signals (one script call, no manual reads)

```text
uv run scripts/todo-brief.py
```

This collects: uncanonized/pending sessions, recap inbox files, **no-plan-for-next-game-night warning** (game night is Tuesday — sourced from the campaign's Rules Decisions), open threads (characters missing/imprisoned/transformed), NPC voice stamps (`--- NPC VOICES ---`, Backlog), NPC stat-block stamps (`--- NPC STAT BLOCKS ---`, Backlog), party state staleness (level stamps and the Rest Clock — translate as "character levels / the party's rest tracker haven't been confirmed since session N; next session's encounter math leans on them"), **spotlight flags** (the `--- SPOTLIGHT ---` block: an overdue character whose arc hasn't been in the sun lately, and any PC with no story hooks on file — translate as "Mara's backstory hasn't driven a scene in a while; consider leaning her way next session" and "Kuro has no story hooks captured yet — a backstory pass would let the planner feature him"; silent before 3 sessions; plus `PC ARC:` lines, which show from the first session — translate as "Mara has no PC arc yet — draft one together so planning knows where her story leans", "Mara's PC arc hasn't been checked since session N — look it over before the next plan leans on it", "the hook Mara's PC arc is waiting on already paid off — pick her next one"), graph health (validate error count), index staleness, **world buildout gaps** (the `--- WORLD BUILDOUT ---` block: empty entity types like PCs/events/rumors, and scheduler structure — placeholder-only act, no missions), questionnaire fill states, draft lore/acts/missions, and undeployed design preferences (with an AGING CHECK line every 5th played session — when it appears, surface it as a 🤝 item: review the group wishlist together, seed or retire what's stalling). **Do not re-read the underlying files** — the script output is the complete signal set. Read a file only if the DM asks a follow-up about a specific item.

If a session in `scheduler/sessions/` is `draft` or `planned`, also run `uv run scripts/prep-status.py` once. Its TODO lines are that session's prep: put them under 🔴 Do soon as one item per area (placeholders, draft beats, maps, tokens, hand-kept `_tasks.md` lines), not one item per line, and skip what the brief already said (levels, the index).

There is no separate master-checklist file. Derivable "create regions/factions/PCs/…" work surfaces automatically from the WORLD BUILDOUT scan; genuinely-manual items (stretch ideas, historian backfill, pre-canon checks) live as `## Backlog` items in `TODO.md` itself and are preserved across runs by the merge in Step 3.

**Stale-checklist cross-check:** while translating todo-file items, flag any that look already done against other signals in the same script output — e.g. a lore file listed as no-longer-draft while its fill-it item sits unchecked, or a "create X" item where X now exists. Present those as *"possibly done — confirm and I'll delete it"* rather than as open work. Do not remove items yourself without the DM's confirmation.

**Graph health phrasing:** report the validate count in plain words, and if the errors are the known placeholder world names (world still under construction), say so — "19 broken references, all expected placeholder names" — rather than raising alarm.

## Step 2 — Present, grouped by who acts

Three groups, in this order. One line per item: plain-language what + why it matters. Skip empty groups silently.

**Number every item sequentially across all groups (1, 2, 3… — do not restart per group)** so the DM can reference items in conversation ("tell me more about 7", "do 3"). When the DM refers to an item by number in a follow-up, resolve it against the numbering from your most recent /todo output.

**Within-group ordering** — inside 🟡 Waiting on people and ⚪ Backlog, order items by actor tag in this fixed sequence: 🤖, then 🤝, then 🙋, then ❓, then ⚪. 🔴 Do soon is the exception: it stays urgency-ranked (no plan for game night pinned at top), not actor-sorted.

**Lead every item with its actor emoji, then the person who should do it.** After the number comes the emoji tag, then the responsible person in bold, then an em-dash, then the what+why. The party counts as a "person" — use **The party** when the task is theirs collectively. Named people: the DM by name (their creative calls), a specific player by name, **Claude** (anything 🤖). When it's genuinely unclear who should act, use **anyone** with a parenthetical reason — e.g. "**anyone** (whoever opens the file next)". Never leave an item without an emoji and a person.

Format per line: `- **N.** <emoji> **<Person>** — **<Headline>:** <what + why>`. The headline is a bold 2–5 word name for the item (`**Shaw's letter:**`, `**Skill Challenge DCs:**`); the campaign home shows it as the item's line, so it must say what the item is on its own. Without one the home falls back to the text's first clause.

**In `TODO.md`, an item is one line, never a paragraph.** The line says what to do and its status in one sentence, then links its notes: `- **N.** <emoji> **<Person>** — **<Headline>:** <what + status>: [notes](tasks/<slug>.md)` (a backlog item's notes are in `tasks/backlog/<slug>.md`). Detail, history, sub-points and "still open" lists go in the notes file: task frontmatter (below), `# <title>`, a `TODO item (<section>). Who acts: <emoji> <Person>.` line, then the detail. An item that fits in one sentence needs no notes file. The slug names the thing, never the number, so renumbering never renames files. Context that is not open work (how the season got here, past rulings) lives in `docs/<campaign>-season-background.md`, linked once under the legend.

**Every notes file starts with task frontmatter**, which the pre-commit hook checks (`notes-kit tasks --check`). Keep it in step with the item's line whenever you write or move one, and set `updated` to today:

```yaml
---
type: task
summary: "<the item's what, one line, at most 150 characters>"
status: open        # open; active once started; waiting when parked or held by someone outside; backlog under tasks/backlog/ only
next_by: ben        # the item's person in lower case: jeff, ben, kellan, claude, party; anyone for ⚪ FYI
waits_on: ["<campaign> resuming"]   # only with status waiting: who or what it waits on ("parked until <campaign> resumes" becomes this)
updated: YYYY-MM-DD
---
```

A waiting item that waits on another task uses `blocked_by: [<slug>]` instead of, or as well as, `waits_on`. The check also fails when a notes file has no line linking it in `TODO.md`, or a backlog note is linked outside `## Backlog` (or the other way round), so move the note and its line together.

**Write the number as literal bold text inside a bullet — never as a real ordered-list marker (`N.` at line start).** `TODO.md` numbers items continuously across section headings, which markdownlint reads as a restarted ordered list (MD029). The pre-commit hook in `.githooks/pre-commit` runs `markdownlint-cli2 --fix` on staged Markdown, so real ordered-list markers get silently renumbered per section on commit — which breaks the "do N" references this command depends on. A literal-numbered bullet is inert to the fixer and survives.

**Project access — command-running tasks go to the repo holder.** Only one person has direct access to this project, and it is whoever is running the command — resolve them from the active campaign's `dm:` field rather than hardcoding a name. Any task that requires running a command, script, or slash command *inside the engine* (index rebuilds, `/region`, `/session`, validation, questionnaire ingestion, canonization) is therefore theirs to trigger — never assign it to another player or to "anyone." 🤖 still marks work Claude executes, but the human who invokes it is the repo holder, so address the "say *do N*" prompt to them. Only tasks doable **outside** the engine stay with the other players: filling a shared questionnaire sheet, manual map/image edits, creative or table input. When unsure whether a task needs project access, default it to the repo holder. "**anyone**" is reserved for pure ⚪ FYI lines that no one need act on — never for a task that runs a command.

**Tag every item with who can act**, so the DM sees at a glance what to delegate to Claude vs. chase in person:

- 🤖 — Claude can do it now; name the command or script ("say *do 2* and I'll rebuild the search index")
- 🙋 — needs a human: a player filling something in, the DM making a creative call (name them — "`<DM>` decides"), or manual work outside the engine (image edits)
- 🤝 — joint: Claude drafts or runs the mechanics, but the DM must decide or approve (session plans, canonization, ingesting questionnaires)
- ⚪ — just FYI: nothing to do right now, worth knowing (parked story ideas, open threads the DM may never touch, informational counts). Use only when no one is expected to act; if an item has any owner, tag that owner instead.

Judge honestly: anything requiring taste, approval, or table knowledge is 🤝 at best, not 🤖. Pure script runs, index rebuilds, validation, drafting from existing answers are 🤖.

**Map work is delegable:** when a 🙋 item is manual map or image work (world map labels, region/city maps, derivatives), remind the DM that the group's map-maker (`meta/campaigns.md`) can take it — *unless* the map is a secret players should only see when discovered in play. Phrase it as an option, not an assignment: "hand to `<map-maker>` if it's not a spoiler — say the word and I'll draft a request sheet from `maps/map-request-template.md`."

**🔴 Do soon** — things that block or degrade the next session:

- No plan drafted for the next game night (the single most urgent line when it appears)
- Sessions played but never written up (memory fades — historian drifts from the table)
- Notes sitting in the recap inbox
- A search index that needs a refresh (story suggestions quietly get worse without it)
- Stale party state (LEVEL STALE / REST CLOCK flags) — encounter difficulty is computed from these, so a stale value means the next plan may be balanced for the wrong party (🤝 — two quick questions at the next /session or /recap settles it)

**🟡 Waiting on people** — things the DM should chase, with names:

- Questionnaires waiting on specific players (name the player, say what the questionnaire designs)
- Filled questionnaires ready to be made official
- Blank preference/difficulty files (say what improves once filled — e.g. "encounters are generic D&D math until difficulty.md is filled")

**⚪ Backlog** — worth knowing, nothing urgent:

- Open story threads (name the characters in plain terms — "the night hag is still out there with the child"; suggest /threads if the list is long)
- Spotlight rotation (🤝): an overdue character whose arc hasn't driven a scene lately — frame as a lean for the next /session, not a chore ("consider giving Mara the spotlight next session"). A PC with no story hooks on file is 🤝 too — "run a backstory pass on Kuro so the planner can feature him". `PC ARC:` flags (no PC arc, stale, next-step hook paid or not found) are 🤝: Claude drafts, the DM picks
- NPC voices (the `--- NPC VOICES ---` block, 🤝): VOICE STALE means an NPC was in a session since their voice was last checked, so their current mood may be out of date — "`<NPC>`'s voice hasn't been checked since she was rescued; the next recap settles it". VOICE UNSTAMPED means an older voice note that was never confirmed — "`<NPC>`'s voice note predates the voice tracker; a quick /voice pass brings it in"
- NPC stat blocks (the `--- NPC STAT BLOCKS ---` block, 🤝): STATS STALE means an NPC fought or appeared since their stat block was last checked, so what the table saw may not be recorded — "Nella's stat block hasn't been checked since session 34; the next recap locks in what she showed". STATS UNSTAMPED means a stat block that was never confirmed — "Harrow's stat block was never confirmed; the next recap checks it"
- Broken cross-references beyond the expected placeholders
- Draft world docs pending questionnaire answers
- Map label work (manual image edits)
- Unused design wishlist count ("N story ideas from the group still waiting for their moment")
- Anything else from the todo files, summarized — collapse long sections to "N items about X" rather than listing every line

## Step 3 — Merge into `TODO.md`

`TODO.md` is the source of truth for manual todos, so do **not** blind-overwrite it. `/todo` owns everything from `## Table prep` down; **never touch the header, the Next line or `## Engine`** (engine work Claude keeps by hand). **Read the existing file first, then merge:**

1. **Auto items** — anything the brief regenerates (sessions, threads, party state, index, graph, questionnaires, drafts, design prefs, **world buildout gaps**). Rewrite these freshly from this run's signals. Drop any whose signal has cleared (e.g. a buildout type that is no longer empty, a questionnaire now ingested).
2. **Done items — delete, never mark.** `TODO.md` carries **open items only**. An item whose work is finished is removed from the file entirely, and its notes file in `tasks/` or `tasks/backlog/` is deleted with it; never leave it in place with a ✅ or a "done" note. Completion detail belongs in git history, `CHANGELOG.md`, or the historian record. Before deleting, scan the surviving items for references to the deleted one by number and rewrite each to name the thing instead ("since item 21 landed it" → "since that entity landed"). A ✅ marker *inside* an otherwise-open item — noting which part of a batch already landed — is fine and stays.
3. **Manual items** — backlog lines (and their notes files) with **no matching signal in the brief** (stretch ideas, historian backfill, pre-canon checks, faction-internal notes, anything the DM typed). **Preserve these verbatim.** Carry forward any DM edits, relocations, or inline notes from the prior file — if the DM moved an item to another section or annotated it, honor that placement on the next write. Backlog items sit under `## Backlog`, the file's last section, with their notes in `tasks/backlog/`; moving an item into or out of the backlog moves its notes file too (`notes-kit tasks` checks that each note is linked from the matching section).
4. Renumber sequentially across all groups after merging — numbering is rebuilt on a full `/todo` regeneration, so gaps left by mid-session deletions close here, not before. Keep the same sectioned format (no fences, no checkboxes) — every line is `- **N.** <emoji> **<Person>** — **<Headline>:** <task>`, leading with the literal bold number (see Step 2 — never a real ordered-list marker), then the actor emoji, then the bold responsible person (**The party** / the DM / a player / **Claude** / **anyone** (reason)) per Step 2. Keep the file's header (title, intro, the blockquote maintenance rule, **Next**) and `## Engine` as they are; the `/todo` part starts at `## Table prep`. No frontmatter — this is a working index, not an entity.

Directly under `## Table prep`, emit the actor legend as a flat bullet list (one tag per line, not an inline `·`-separated run) under a `**Who acts:**` heading: 🤖 / 🙋 / 🤝 / ⚪ / ❓ with the short gloss for each.

When unsure whether a line is auto or manual, treat it as manual and preserve it; never silently drop a DM-authored line. Number references in conversation resolve against this file.

## Step 4 — Close with one suggestion

End with a single "if you do one thing today" line — the highest-leverage item, chosen by judgment: an uncanonized session beats everything; otherwise whichever blank file or pending questionnaire most affects the next session.

Keep total output under ~30 lines. The DM should read it in one glance, not scroll.

Open with a one-line themed header (🎲 something fun, vary it run to run) and always close with exactly: **🤘 👑 All hail the DM 👑 🤘**
