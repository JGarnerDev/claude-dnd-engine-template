---
type: meta
tags: [guideline]
---

# Session Transition Hooks

`/session` Phase 3B, TRANSITION mode: when there is no active mission or the arc has reached a conclusion, surface options from three sources. Do not generate a full session plan yet — only brief hooks.

## Step 1 — Scan historian/ for unresolved threads

```text
uv run scripts/threads-brief.py
```

It lists historian entities in unresolved states, forgotten hostiles, and pending `Seeded:` lines, each tagged with its `[campaign: …]`. Drop entries tagged for the other season unless the DM asked for a crossover. Do not sweep historian frontmatter by hand. Add what the script can't see: PC afflictions (already in the Phase 1 brief) and unresolved cliffhangers from recent sessions.

## Step 2 — Find free entities

First identify the active campaign (`state: active` file in `scheduler/campaign/`). When surfacing entities, exclude historian entities tagged with another campaign's `campaign:` value unless the DM explicitly requests a crossover. Untagged data entities are campaign-agnostic and always eligible.

Run semantic search using the themes of the current session direction (from cliffhanger, mission hook, or chosen thread):

```text
uv run scripts/semantic-search.py "<themes from cliffhanger or direction>" --exists false -k 8
```

Then surface importance-flagged entities the semantic search may not rank highly:

```text
uv run scripts/free-entities.py
```

Filter its output to `importance: major` or `critical` with `active: true`. Combine both lists — semantic results for thematic fit, script output for importance-flagged entities. Do not manually sweep `data/` frontmatter; the script replaces that.

## Step 3 — Check meta preferences

Use `meta/worldbuilding.md` (already read in Phase 1). Player files in `meta/players/` carry identity and character links only — no preference sections — so group-level desires come from `meta/campaign-design-preferences.md`; fall back to the `themes` and `tone` in the active campaign file (already read in Phase 1) for anything not covered.

Also check `meta/campaign-design-preferences.md` (conditional-tier file — TRANSITION is its trigger): identify items with `Deployed: —` that haven't fired yet. If any are aging (many sessions have passed without use), flag the most relevant one as a candidate for Option C. Do not force a preference into a hook — only suggest it if the current story state creates a plausible opening.

Also check `meta/literary-devices.md`: if the story state creates a natural opening for one device or twist, name it as a light suggestion alongside the hooks (e.g. *"this hook would support a cold open"* or *"the patron thread is ripe for The patron's true face"*). At most one suggestion; skip silently when nothing fits. Twist suggestions must pass the file's safety check (no contradiction with historian canon, no accidental answer to a `meta/mysteries.md` unknown). Avoid devices whose `Last used:` points at the immediately previous session. Respect the `Scale:` tags (the file's Scale tags rules). **Pending seeds outrank new suggestions:** before proposing anything new, check for `Seeded:` lines (devices and twists both) whose payoff this session could land or advance. Paying off a planted seed is almost always better than planting another.

**Spotlight hooks:** shape **Option C** around a candidate from `/session` Phase 2 → Spotlight that fits the story state. If the trend says lean agnostic, bias all three hooks toward `party-centric`/`world` and skip the spotlight push this session.

## Step 4 — Present 3 hooks

Present exactly three options. Label their source so the DM knows where each came from. Keep each hook to 2–4 sentences — enough to understand the direction, not a full plan.

**Option B fallback:** if the free pool has no genuine fit for the active campaign (best semantic score below ~0.30 and no importance-flagged entity that matches tone), do not force a weak pool entity into Option B. Substitute a second historian thread or reference-catalog material and label it honestly (*from: historian/fallback — pool has no campaign fit*). Note the pool gap to the DM — it is meaningful signal.

Format:

> **Option A — [Short title]** *(from: historian/unresolved)*
> [Hook text]
>
> **Option B — [Short title]** *(from: data/free entity)*
> [Hook text]
>
> **Option C — [Short title]** *(from: campaign themes / meta preferences)*
> [Hook text]

Then ask: *"Which direction? You can also give me a different hook entirely."*

Wait for the DM's response before continuing.
