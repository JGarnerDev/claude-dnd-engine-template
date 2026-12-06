---
description: "Plan the next session of a full-engine campaign from campaign state, threads, and the scheduler: a beat spine the DM edits first, then the full plan."
argument-hint: "[--depth narrated|notes] [--scope inline|linked]"
---

Plan the next session.

**Arguments (optional):**

- `--depth narrated` — key scenes include read-aloud blockquote narration
- `--depth notes` — DM-facing bullet notes only
- `--scope inline` — full session in a single file
- `--scope linked` — session folder; encounter files live alongside the main file

If `--depth` or `--scope` are not provided, ask in Phase 4.

---

## Phase 1 — Orient

Do not generate any content yet.

**Step 1 — Run the dashboard script:**

```text
uv run scripts/session-brief.py
```

Do not manually re-read anything it already covers. A 5th-session milestone flag is worth marking at the table.

**Step 2 — Index staleness.** If the brief printed `SEARCH INDEX STALE` or `NEVER BUILT`, pass that line to the DM. Never rebuild automatically — the searches in this command degrade silently on a stale index, so the DM should decide.

**Step 3 — Targeted manual reads** (only what the script doesn't cover):

1. Active mission file body (`state: active` in `scheduler/missions/`) — objective, hook, obstacles, last_updated session
2. Last session file — `new_entities` and recap detail (cliffhanger and summary already came from the script)
3. Active campaign file body (`state: active` in `scheduler/campaign/`) — tone, central conflict, themes
4. `data/lore/` — frontmatter scan only; open a lore body only when that domain is directly relevant to this session; treat `state: draft` sections as open questions, not settled canon
5. Table feedback — one grep, no file reads: `grep -A2 "table_notes:" historian/sessions/*.md | tail -20` (last 2–3 sessions' worth). What landed and what fell flat at recent sessions should bias scene design — more of what the table loved, less of what dragged. This is also the live check on the player-agency principle: if recent notes suggest choices aren't landing as consequential, weight the plan toward visible consequences of past party decisions.
6. Recent party choices — one grep, no file reads: `grep -rA6 "^choices:" historian/sessions/ | tail -30`. These are the decisions the world should remember. Pick at least one whose consequence this session can show (see `meta/player-agency.md` → Remember what they chose). An empty result is normal for sessions recorded before the field existed.

**Step 4 — Meta reference files.** Each is read **once per run**, never re-read per sub-task. Tiered — do not read a conditional file unless its trigger applies:

Always:

- `meta/difficulty.md` — two-axis difficulty spectrum (attrition × lethality), Non-Combat Stakes, DC ranges. Note the frontmatter defaults here, but **do not resolve tiers yet** — the picks happen in Phase 4, after the story hook is chosen, so the difficulty answer can push back on the story (and vice versa). Exception: tiers given in the DM's prompt are settled immediately. The combat axes apply only if the session ends up planning combat — for a roleplay-only shape they sit inert and Non-Combat Stakes is the operative difficulty guidance.
- `meta/worldbuilding.md` — tone, themes, setting pillars, what to avoid
- `meta/mysteries.md` — load-bearing unknowns; do not accidentally answer these in session content
- `meta/player-agency.md` — what counts as a real choice, how many a session needs, and how to mark them in the plan

Conditional:

- `meta/rewards.md` — only if the session will include treasure, magic items, or a level-up. If it draws on `meta/loot-options/`, name only `status: confirmed` items in the plan, and refer to drafts by character and slot ("a Common from `<PC>`'s folder")
- `meta/players/*.md` (excluding `player-template.md`) — TRANSITION mode, roleplay-heavy shape, or the hook centers on a specific player's PC
- `meta/party-relationships.md` — only when planning scenes with PC-to-PC stakes
- `meta/campaign-design-preferences.md` — TRANSITION mode, or a CONTINUATION session that introduces a new antagonist, event, or mission element; note which items have `Deployed: —` (not yet used)
- `meta/worldbuilding-approach.md` — only when the session creates new world detail (new locations, factions, lore-adjacent content)
- `meta/literary-devices.md` — only when constructing hooks or scenes (Phase 3 onward). Suggest at most one per session, never force, respect scale
- `meta/references.md` — only when an external D&D stat lookup is needed

**Step 5 — State the orientation aloud**, using the two-part recap format from root CLAUDE.md (narrative prose first, then TL;DR bullets):

- Party level and size (from PC frontmatter `level` fields — `party-status.py` or a quick frontmatter scan) — ask the DM to confirm or correct; the confirmed level feeds the RTD math in `meta/difficulty.md`. If any PC's `level_confirmed` is older than the last played session number (party-status flags this as LEVEL STALE), call it out explicitly — it means a `/recap` skipped the level question and a level-up may have been missed
- Rest Clock state (from the session brief): in-world time now, rounds and short rests since the last long rest, and whether a long rest is currently available. If the brief shows REST CLOCK STALE or NOT INITIALIZED, reconstruct it with the DM now — three questions ("what's the in-world date/time? when did they last long rest? roughly how many rounds since?"), write the answers back to the campaign file's `### Rest Clock` block with the current stamp, then continue
- Long-rest availability (`meta/difficulty.md` → Long Rest Rules): compute from the clock — a long rest is offerable only if ≥24 in-world hours have passed since the last one started, the party can reach a safe spot for 8 uninterrupted hours, and no PC is at 0 HP. State this plainly ("party long-rested ~14h ago — no fresh reset available this session without 10h more in-world") so it shapes pacing before any beats are written
- Campaign trackers (full-engine campaigns): for each `scheduler/campaign/_*.md` file with an `(as of: Session NN)` header, read its `## Engine` section and state its current state in one line. If its stamp is older than the last played session, say so and reconstruct with the DM, as for the Rest Clock. Do what its `## Engine` section says `/session` checks
- What the current act is (or "no act defined yet")
- What active mission(s) exist (or "no active mission")
- What the last session ended on (cliffhanger or final recap note)
- What the next session number will be
- Spotlight state (from the brief, once ≥3 sessions): lifetime balance and recent trend (whether the campaign owes spotlight or agnostic material this week), the overdue PC if any, and any PC flagged as missing hooks. State it as a lean, never a mandate (Phase 2 → Spotlight)

**Step 6 — Callback search** on the cliffhanger or active mission hook, to surface historian entities the story may be ready to revisit:

```text
uv run scripts/semantic-search.py "<cliffhanger or mission hook text>" --source historian -k 5
```

Note any results with score > 0.35 — these are callback candidates. Do not force them into the plan; use only if they fit naturally.

### Spitballs aimed at this act

Pull the loose ideas filed for the act being planned:

```text
uv run scripts/spitball-brief.py --target <act-slug>
uv run scripts/spitball-brief.py --target unassigned --campaign <campaign>
```

List what comes back as **candidates only** — a spitball is not canon and has not been approved (see `meta/spitball.md`). Surface them so the DM can reach for one; never adopt one into the plan unprompted. If an idea gets used, set its `state: used`.

---

## Phase 2 — Mode Detection

**CONTINUATION mode** — use when: an active mission exists in `scheduler/missions/` AND the last session's cliffhanger is unresolved (story is mid-arc).

**TRANSITION mode** — use when: no active mission exists, OR the last session reached a natural conclusion (mission completed, major beat landed, party at a resting point between arcs).

If the mode is ambiguous, default to TRANSITION and say so — the DM can redirect.

### Spotlight

Once ≥3 sessions: if the brief flagged an overdue, present, normal-appetite PC and the trend owes spotlight material, read that PC's open/seeded `spotlight_hooks:`. If the PC has a PC arc (`scheduler/arcs/`, rules in `meta/pc-arcs.md`), offer its `next_step:` hooks first, framed by its logline; when the brief flags the PC arc stale, say so in one line and fall back to choosing by fit. Surface 1–2 candidates, not a mandate. No hooks → surface *"[Name] has no spotlight hooks — needs a backstory pass"* instead. If the trend says lean agnostic, skip the spotlight push this session.

---

## Phase 3A — CONTINUATION

The session advances the active mission. Proceed directly to Phase 4.

Keep the following in scope:

- Active mission: objective, hook, listed obstacles
- Last session cliffhanger
- Key NPCs and locations already established in the mission or recent sessions
- Any unresolved `new_entities` from the last session (things invented at the table that should be revisited)
- **Spotlight opportunities:** thread one candidate from Phase 2 → Spotlight into the mission — a 1–2 line opportunity, never a forced detour

---

## Phase 3B — TRANSITION (3 hooks)

Read `meta/session-transition.md` and follow it: three 2–4 sentence hooks from historian threads, free entities and campaign themes. Wait for the DM's pick.

---

## Phase 4 — Scoping + Elaboration

After the hook is chosen (or confirmed in CONTINUATION mode), do the **Elaboration Check first**, then ask the scoping questions, one per message (CLAUDE.md → Working Rules → Asking the DM).

**Elaboration Check (before generating anything):** identify the session's likely key NPCs and locations from the hook, mission, and callback candidates. Check every key `./data` and `./historian` entity against the elaboration protocol in `data/CLAUDE.md`. Historian entities can be just as sparse as data entities — canonized does not mean ready for detailed play. **Do not fill gaps silently.** Sparse key entities are flagged at the **Immediate** tier and resolved via the scoping questions below — before any scene is written, so elaboration answers can't invalidate finished scenes.

**Scoping questions:**

1. **Session length** — Short (~1.5 hr), Standard (~2 hr), or Long (~2.5 hr+)?
2. **Session shape** — Roleplay-only (no combat planned), roleplay-heavy, combat-heavy, exploration-heavy, or balanced?
3. **Difficulty** — attrition and lethality tiers for the adventuring day (`meta/difficulty.md`; moot if shape is roleplay-only). Don't ask cold: propose tiers that fit the chosen hook, note the frontmatter defaults, and **flag any discrepancy** between what the story implies and what the defaults say (a boss confrontation on soft lethality, a dungeon crawl on light attrition, a hook that ignores a nearly-spent Rest Clock). The DM's answer settles it — and may reshape the story beats, not just the encounter math. Skip the question entirely only if the DM's prompt already specified tiers.
4. **Depth** — (only if `--depth` not provided) `narrated` (read-aloud blockquotes for key moments) or `notes` (DM bullet notes only)?
5. **Scope** — (only if `--scope` not provided) `inline` (single file) or `linked` (folder with separate encounter files)?
6. **Elaboration decisions** — for each sparse key entity: draft the elaboration, or leave it to the DM?
7. At most **one** hook-specific question, only if something genuinely warrants it (e.g. "Is the party expected to find the villain's lair this session, or is that still a mystery to preserve?").

Do not ask questions that the established context already answers.

**Checkpoint 3b — draft approval (conditional).** If the DM delegates any elaboration drafting, the elaboration protocol (`data/CLAUDE.md`) requires drafts to come back for confirm/tweak/reject before any file is written. Show all delegated drafts (elaborations, new entities) together, numbered, so the DM confirms, tweaks or rejects each by number.

---

## Phase 5 — Spine

Settle the shape before writing any prose. Prose written for a beat the DM later cuts is wasted, so the full plan waits until the DM has seen and edited the skeleton.

**Start from what exists.** If the act's flow graph set or an existing `_flow.md` already draws this session, build the spine from its nodes, keeping their markers, and add only what the session still needs. The set's slot nodes (`A2_SLUG`) become this session's beats (`meta/flow-graphs.md` → Act nodes and session beats). **Carry-over:** when the last session stopped early, its unplayed beats lead this spine, renumbered under this session.

Present the spine in chat:

- **Header** — the proposed session name and the node id prefix `S<n>_`, where n is this session's real number (`S35_`)
- **Scenes** — `Scene N — Title`, then the scene's trigger in one line. Scale the scene count to session length (Short: 3–4, Standard: 4–6, Long: 6–8)
- **Beats** — one numbered line per beat under its scene, in play order: `<n>. SLUG — what happens, in one line [kind]`. A fork's options sit on adjacent lines. The kind is the beat's flow graph class: combat, social, decision, stake, seed, fail, or open for a beat waiting on a decision
- **Choices** — real choices start their line with `Choice (party):` or `Choice (<PC name>):` and give each option's cost on the same line
- **Fights** — one line under each combat beat: who and how many, the tier and XP band against the party, and the rounds expected. Stat blocks, kits and labels come in Phase 6
- **Choice check** — a closing line counting the choices against `meta/player-agency.md` → How often (about two or three party choices and one character choice, no run of more than about three reaction-only scenes), naming the beat that pays off a past choice from Phase 1 Step 3, item 6, and naming any spotlight beat. A `Choice (<PC name>):` should face that PC's growth or fall when they have a PC arc (read its Growth / Fall sections). If the spine falls short, add choices around its beats before showing it

Number the beats across the whole session, not per scene. **Numbers are stable:** a cut beat retires its number and an added beat takes the next free one, so the DM can answer by number from a phone across turns. The free entity rule applies already: flag any entity a beat needs that is not in `data/` or `historian/`.

End with: *"Edit by number (cut, change, add after), or say **go** to write the folder and flesh it. Say **chat** to flesh it here without writing files."*

Apply each round of edits, re-show only the changed and added lines, and wait again. Approving the spine is not committing it: every beat stays `[-]`, or `[?]` while it waits on a decision, until Phase 7.

---

## Phase 6 — Flesh

On **go** or **chat**, write the full plan for the approved spine.

**Prose and format:** read `meta/prose-style.md` and `meta/plan-format.md` once before writing (and `meta/plan-combat.md` if the plan has a fight). Draft every read-aloud box, NPC line, `Introduce:` block, `Private` message and Kit line to the prose guide, and run its **While drafting** checklist before the plan goes to disk. Order each scene's beats by its **Scene flow** rules. Phase 7's `/review` run checks it again in Pass 6, and the order in Pass 7.

**Pre-step:** run the party dashboard for the Orientation paragraph and encounter balance:

```text
uv run scripts/party-status.py
```

**The spine is fixed.** On **go**, mint each beat's id from its place in the approved spine, `S<n>_NN_SLUG` with forks as `NNA`/`NNB` (`meta/flow-graphs.md` → Positions); the spine's list numbers were only edit handles. Each beat becomes a `#### S<n>_NN_SLUG — <one line>` node heading under its `### Scene N — Title`, in position order, so the session runner shows each beat as its own step on the scene page. Do not rename, reorder or add beats while fleshing. If fleshing shows a missing beat, or a review pass wants a new choice, list it in the Phase 7 report as a proposed spine change.

**Frontmatter fields to populate:**

- **Session name** — the name from the spine (the DM can change it)
- **Key locations** — use `[[wiki-link]]` to entities in `historian/locations/` or `data/locations/` only; not factions (e.g., a realm's ruling faction is not the region it rules: link the region's location file)
- **Key NPCs** — note if free (`data/`) or canon (`historian/`)
- **Encounters** — for a roleplay-only shape, write `none planned` and stop; never invent encounters to satisfy a budget. Otherwise, list planned encounters sized to the resolved attrition tier (encounter count, round budget) and lethality tier (CR targets, tactics note per encounter); state the DMG XP band, then sanity-check with RTD and RTC math per `meta/difficulty.md`. RTC counts area spells per body they reach in the plan's own positions, and takes round 0 (readied actions, surprise, the party's planned opener) off monster HP first. The attrition budget belongs to the **adventuring day**, not the session: subtract the Rest Clock's rounds-since-long-rest from the tier budget and size to the remainder. If the remainder is near zero, the long rest is the content — plan it as a scene, or flag that pushing past budget bumps effective lethality a tier. Kits, labels, stat blocks and fight markers: `meta/plan-combat.md`
- **Loose threads** — unresolved promises, player action items, or dangling beats from prior sessions
- **Opening scene** — where the party is, what's immediately in front of them
- **Closing hook** — the cliffhanger or question that sends players home wanting more

**Body structure — produce the following sections in order:**

### Orientation

- One-paragraph party state: current location, known afflictions, resources expended, mood/tone coming out of the last session (sourced from `party-status.py` and the last session recap)
- Bullet list: any unresolved `new_entities` from the last session that need acknowledgment

### Scenes

One `### Scene N — [Title]` block per spine scene, with the spine's beats as its `####` node headings.

**Travel legs:** if the plan moves the party overland or by water between known points, read `meta/settlements.md` → Travel Legs first. It sizes the leg, advances the in-world clock (which feeds the Rest Clock and the long-rest gate), and keeps stops to 1–3 geography-derived working labels.

Write each scene to `meta/plan-format.md`: the scene header, real names, the node bullets (Introduce, Tokens, Private, Beats, Narration, Transition), Say blocks, dice, time jumps, loot, cues, plants. With a fight, also `meta/plan-combat.md`.

**Choices bullet:** the count was settled at the spine. List every choice point by node in a **Choices** bullet in the plan's Engine notes.

If `scope: linked`, replace the full encounter detail with a one-line reference: `→ see [[encounter-{slug}]]` and note that the encounter file will be written separately.

### NPC Quick-Reference

One entry per key NPC appearing this session. For canon NPCs, run `/voice <name>` first — **capped at the 2–3 NPCs carrying the most dialogue this session**. Skip `/voice` entirely for any NPC whose file was already read in full earlier in this run — derive the voice note from the in-context `personality`/`charm_hook` fields and body instead; a sub-command re-reading the same files adds nothing. Remaining canon NPCs get voice notes from their file's frontmatter and description only. Never invent fresh voice from scratch where history exists. Where a file has a `voice:` field, that line is the NPC's core voice (`meta/voice.md`): carry it into the voice note unchanged, and bend it only by the `## Voice` section's now lines when the file was read in full.

- **Name** — `[[wiki-link]]`
- **Motivation** — what they want right now
- **Knows** — bullet list of information they can reveal
- **Voice** — one sentence on speech pattern, demeanor, tells

### Contingencies

2–3 likely detours the party might take. For each: what triggers it, how to handle it without derailing the session, how to redirect.

If a player joins partway (a new PC's first scene, a player arriving after the start), cover them running late as well as not coming: how to stretch the scene before their entrance, and the time after which the not-coming version plays.

### Closing

- How to land the closing hook (specific DM move or line)
- What to leave unresolved going into the next session
- If the hook is an open question, one thing that gets answered first, so the session ends on a reveal as well as a wait

### Approaching Entities

Scan the active mission's `obstacles` field for entity references not already covered by the Phase 4 Elaboration Check. For each sparse entity named there that is **not** key this session but plausibly key within 1–2 sessions:

- Flag it as **Approaching** (light elaboration tier — see `data/CLAUDE.md`): *"[Name] appears in the mission's obstacles and is sparse. Consider a light sketch (personality + motivation) before they become immediate."*

These are lead-time flags, never blockers — the DM can defer or delegate at any point. Omit the section if nothing qualifies.

### Cameo Candidates

Use the brief's **CAMEO PLAYERS** block from Phase 1. Do not grep `questionnaires/` or open player files: the block lists every active cameo player (`role: cameo` in `meta/players/`) with availability, `preferred_alignment`, `preferred_archetypes` and description. It also flags filled cameo questionnaires that haven't been ingested yet. Those get ingested first (`entity-questionnaire.md` → Ingestion Mode), never matched raw.

For each cameo player, compare:

- `preferred_alignment` against the role and disposition of NPCs in this session
- `preferred_archetypes` against NPC archetypes and scene types
- with no stated preferences, the description (a player earmarked for a role is a match whenever that role is in this session)

Surface up to 3 strong matches as a short block:

> **Cameo Candidates**
>
> - **{Name}** — fits [{NPC or role}] ({one-line reason based on their stated preferences})

Omit this block if the brief printed no CAMEO PLAYERS section. Do not force matches — only surface genuinely good fits. If nothing fits well, skip silently.

---

**Apply the free entity rule:** if the session requires an entity not in `data/` or `historian/`, **stop and flag it** rather than inventing one. Ask the DM whether to create it or proceed differently.

**Deployment tracking:** if a preference item from `meta/campaign-design-preferences.md` or a device/twist from `meta/literary-devices.md` is used in this session, note it in the session plan. After the session is played and canonized via `/recap`, update that item's `Deployed:` line (or a device's `Last used:` line) with a wikilink to the session file.

For non-standard encounter types (chase, puzzle, trade negotiation, performance, mini-game), check `meta/mechanics/` for an applicable mechanic file before writing the scene.

If meta preference files are blank, note: *"Group preferences and worldbuilding details are not yet filled in — session is based on campaign tone and themes only. Consider filling in meta/ files for more tailored generation."*

---

### Writing

On **chat**: present the plan in chat, write no files, and stop after it. Phase 7 does not run.

On **go**:

1. Read `meta/schemas/session.md` to confirm the frontmatter template, then read `.claude/commands/review.md` and run its passes over the plan in its `/session` mode (applied directly, no findings list)
2. Determine path based on scope (filename = exact display name, matching canon precedent — e.g. `Session 14 The Road Remembers.md`):
   - Always create the folder `scheduler/sessions/Session {NN} {Name}/` and write the plan inside it as `Session {NN} {Name}.md`
   - `scope: linked` → also write each encounter into that folder as `Encounter {Name}.md`
   - Write `_flow.md`, the session's mermaid flow chart, in the same folder, drawn from the spine. Read `meta/flow-graphs.md` once for its conventions. Every node is `[-]` or `[?]` unless it came from an existing set already marked `[x]`, and the Commitment ledger says "nothing committed yet" when nothing is. Define the nodes in position order, the same order as the plan's headings; `uv run scripts/prep-status.py` flags any drift.
3. Populate all mandatory frontmatter fields from the plan above
4. Write the full body (Orientation, Scenes, NPC Quick-Reference, Contingencies, Closing) into the main file
5. Leave historian-only fields commented out (they are filled after play)
6. **Spotlight commitment:** if the plan builds a scene on a PC's `spotlight_hooks:` entry, advance that entry's `status` from `open → seeded` on the PC file (it becomes `paid` later, at `/recap`, when the beat lands). Only seed hooks the plan actually commits to — surfacing one as an option in Phase 3 is not a commitment.

Do not paste the written plan into chat. The report is the `/review` close list (changes by scene, placeholders the DM must set, the new-canon list, the choice count), followed by Phase 7.

---

## Phase 7 — Commit pass

Walk the plan's `[-]` nodes against the commit gate (`meta/flow-graphs.md` → The commit gate, already read in Phase 6). Present, numbered:

- the beats that now meet the gate, each with the plan heading that backs it
- the beats that do not, each with what is missing
- any spine changes proposed in Phase 6

The DM approves by number ("all" is a fine answer). Flip only the approved beats to `[x]` in `_flow.md` and add their Commitment ledger lines. **Never flip a beat on your own judgment.** Approved spine changes go in as new `[-]` beats with their prose, and come back to this list.

Before the DM marks a draft ready to run (`state: draft → planned`), suggest `/review {NN} --ready`.
