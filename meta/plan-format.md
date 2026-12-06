---
type: meta
tags: [guideline]
---

# Plan Format

How a session plan is written so the DM can run it cold at the table. Session plans are read cold at the table, so the voice of each bullet matters. `/session` Phase 6 writes plans to it and `/review` checks them against it. A plan with a fight also follows `meta/plan-combat.md`.

## Scene header

Each scene block opens with the **scene header**, the bullets the session runner shows at the top of the scene page so the DM can take in the scene at a glance while running it. Write them first, in this order, before the first `####` node:

- **Summary:** 1–2 plain sentences on what the scene is **for**: what it pays off, sets up or decides. The DM reads this cold mid-game, so state the point outright. Never put a crucial step, line or description here; the DM skims the header and will miss it. Those go in the nodes, descriptions as Say blocks
- **Where:** `[[wiki-link]]` plus one line on what the space looks and feels like. Keep long terrain and Roll20 rulings out of it and put them in their own setup bullet (e.g. `- **The ground:**`), which the runner folds under "Scene notes"
- **Cast:** everyone present, separated by ` · `, wikilinked when they have a file (`[[Wren Halloway]] · [[Mara Tull]] · Dunny Marsh`). Goals and voice notes stay in the NPC Quick-Reference and in the nodes
- **Enemies:** the combat labels with real names in parentheses, separated by ` · ` (`Archer Rider (Ilsa Hask) · Wolf (Cinder)`), or `none`. Each must match a stat block in `## Combatants`, either by its real name in the block's `###` title or by its `Label (party-facing):` line. The runner turns them into compact rows that expand to the stat block. An enemy who joins mid-fight ends its entry `arrives round N` (`Relief Captain (Garran Vey) arrives round 3`): the runner holds it greyed out until its round counter reaches N
- **DCs:** every roll the scene asks for, separated by ` · `, each as `<check> <DC> — <what it's for>` (`Arcana 13 — read the charm · DEX 13 save — half damage`), or `none`. If a DC sits in a node, it goes here too
- **Tactics:** combat scenes only. One line: how the enemies fight and when they break
- **Time:** the scene's rough length (`~30 min`)
- **Trigger:** what causes this scene to begin (party action, NPC move, time passing)

## NPCs present

Everyone the plan puts in front of the party gets a real name, walk-ons and named animals included, so anyone can be spoken to or talk to each other without the DM inventing a name at the table. The narration can still leave them unnamed until someone says it.

## Node bullets

Under the header and the node headings:

- **Introduce** — on the node where a character first appears to the party (NPCs, walk-ons, combatants, named animals, and anyone last seen but never heard), an `- **Introduce:** <Name>, <role>` bullet near the top of the node, with three nested bullets: **Look:** (what the party sees, including the token's look for walk-ons), **Sound:** (how they talk or what you hear), **Impression:** (the gut read in one line, observable, never a secret). Combatants lead with their label: `Introduce: Drover (Varrick Tenn)`. Once per character, at first appearance only. The session runner shows these at the top of the open step, so the DM reads them at the moment of introduction instead of hunting the scene notes. A deliberate silhouette (a figure the plan keeps faceless) gets none
- **Tokens** — on any node where someone with a token arrives, leaves or moves to another map, a `- **Tokens:**` bullet at the top of that node: which map (the session layout or a standing location map such as the Lioness `outdoors`/`indoors`), who goes on and roughly where, and who comes off. Cover every token, walk-ons and companions included, and clear the board when a scene empties. The runner gathers them behind the scene's Tokens toggle, numbered by step
- **Private** — whenever a beat gives one player something the rest of the table shouldn't hear (a secret roll, a vision, a whisper, a passive check, a note slipped to one PC, a choice made in private), write the message the DM sends, ready to copy. Put a `- **Private (<PC>):** <when it fires, and the roll>` bullet where it happens in the node, with one nested bullet per outcome: `- **<roll band, choice or situation>:** <the message>`. Cover every outcome the beat allows: each roll band, each option, the miss. When the player rolls in secret, the first bullet is `**Ask:**`, the roll to request. Each message stands on its own, because the DM sends one and never stacks two. It speaks to the player as "you", gives only what their character perceives (no conclusions drawn for them), uses party-facing names only, and leaves out DM notes and mechanics the player doesn't need. DM guidance about the moment (what it means, what not to name) stays in the beat outside the block. The runner shows the block at the top of the open step, with a Copy button on each outcome
- **Beats** — under each node heading, what happens; branch points noted inline (e.g., *"if party refuses → …"*). Real choices start their bullet with `Choice (party):` or `Choice (<PC name>):` and give each option's cost (`meta/player-agency.md` → Mark choices in the plan)
- **Narration** — if `depth: narrated`, include a `> *"..."*` blockquote for the key moment of the scene; if `depth: notes`, omit
- **Transition** — one line on what triggers the move to the next scene or a likely detour

## Labels set the voice

The session runner shows each node as a prompt book, one block per bullet, tagged by its bold label: `Tokens:`, `Music:`, `Title card:` or `Set HP…:` is **Do** (the table or Roll20); a label with *read aloud*, *say* or *line(s)*, a bullet that opens on a quoted line, or a `>` quote is **Say**; `Time passes:` is **Time**; `When …:`, `If …:`, `Once …:` or `After …:` is **Watch**; `Choice (…):` is **Choice**; anything else is for the DM. So give each bullet a short label ending in a colon, and put spoken lines in `*"…"*`. Backticked beat ids (`` `S35_07A_ESCAPE` ``) and "Scene N" become links that open in the side panel.

## Rolls the DM makes get dice

The runner turns a roll into a button when its bonus or dice are written out: `CON save (+1)`, `Stealth +8`, `+4 to hit`, `2d4 piercing`, `a d6 per horse`. Write every roll the DM makes outside a stat block that way (an NPC's concentration save, a hidden Stealth, terrain damage, a heal), taking the bonus from the stat block, in a DM bullet: Say blocks never get buttons. A roll the players make needs only its DC (`Perception DC 13`), which stays plain. When the dice depend on something unsettled, give both (`1d4+4, or 2d4+4 on the 2024 rules`). `node scripts/roll-check.ts --session <NN>` lists what the runner will button and the rolls it can't.

## Party-facing text is a Say block

Anything the party hears goes in a Say, so the DM knows at a glance to read it out:

- **Description and narration** the party should hear (a place, a creature, a magic effect, what an NPC does) is a `- **Say:**` bullet followed by a `> *"…"*` quote, or a `- **Say:** *"…"*` line.
- **Every NPC–PC interaction and line of dialogue** is a Say: `- **Say (<NPC>):** *"…"*`, or `- **Say (<NPC>, to <PC>):**`. Never bury a line in a DM bullet.
- **DM bullets** carry only what the DM needs: rules, rolls, what stays hidden, why the beat is there.

## Say when time passes

At every jump in the in-world clock (the day turns, noon, evening, night, the next morning, a long rest, two weeks of downtime), open the beat with `- **Time passes:** <what the party notices, and the new time>`. The runner tags it **Time**, so the DM says out loud that the day has moved. A scene header's `- **Time:** ~20 min` is the scene's length, not a clock jump.

## Loot is a copyable list

When a beat hands over loot, put a `- **Loot (copy to the party):**` label, then an unindented fenced code block with a flat list: one line per item, coin as numbers, no DM notes. The runner shows it as one block the DM copies and sends. Anything hidden, gated by a roll, or needing a choice goes in a separate `- **Hidden or needs a roll:**` bullet below it, with its DC.

## Say when things happen

These let the runner's trackers light the notes:

- **When** — any beat that fires on a condition, not just the next move, opens with `- **When:** <the cue>`. The runner shows it on the step's row and marks it ready once it comes true. The cues it can check are fight cues: `meta/plan-combat.md` → Cues the runner can check
- **Watch items** (`- **If Nella drops to half (24 HP):** …`) light up the same way, one nested bullet per condition

## No provenance in scenes

Who decided a beat and when (`(<name>, 2026-10-07)`, `Engine, …; committed …`) goes in the Engine notes, not in scene prose. The runner strips any it finds, but a beat should read clean in the file too.

## Plants and payoffs

When a read-aloud or beat makes a point of something that should come back (a coil of new rope, a sealed letter, a name dropped once), put a `- **Plant (key):** …` bullet after it, and `- **Payoff (key):** …` on the beat where it comes back. A plant kept for a later session is `- **Plant (key, kept for Session N):** …`. Keys are lowercase words joined by hyphens. Markers go on bullets, never inside a read-aloud. `uv run scripts/plant-check.py --session <NN>` reports unpaid plants, payoffs with no plant, and payoffs that come first.
