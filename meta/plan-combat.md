---
type: meta
tags: [guideline]
---

# Plan Combat

How a session plan writes its fights, on top of `meta/plan-format.md`. `/session` Phase 6 reads it when the plan has a fight; `/review` checks against it. Encounter sizing (tiers, XP bands, RTD and RTC) stays in `meta/difficulty.md`.

## Encounters

Every combat-capable enemy and NPC in the plan gets a **`Kit (player-facing):`** line: one italic sentence of the armour and weapons the party can see, matching the stat block (studded leather for AC 15, no armour for the light ACs) and written without the creature's name, so it is safe to say before an introduction. Monsters with no gear get what they wear instead (a collar, a brand), or nothing.

Each also gets a real name (`meta/plan-format.md` → NPCs present) and a **`Label (party-facing):`** line: the one-to-three-word name the party uses for it before they learn the real one. That name is the Roll20 token label and the `tokens.txt` role. A label names a job or what the party can see (*Drover*, *Tally-man*, *Roof Guard*), never a stat block (*Bandit Captain*) or a bare weapon (*Crossbow*). Labels are unique within an encounter. Number them only for true lookalikes (*Mastiff 1*, *Mastiff 2*). The Combatants at-a-glance list leads with the label: **Drover** — Varrick Tenn (human, Bandit Captain). Once the party learns a name, the DM renames the token at the table.

A recurring NPC whose historian file has a `## Stat block` gets that block copied into `## Combatants`, never the last plan's copy. Tune only what isn't under its **Shown at the table** list, and say what you tuned (`meta/npc-stats.md`).

## Cues the runner can check

A `When:` line or Watch item (`meta/plan-format.md` → Say when things happen) lights up on: a round (`round 3`), an enemy's HP (`Nella drops to half (24 HP)`, `Tithe at 47 HP`: the number in HP, near the name), an enemy going down (`Garran Vey drops`, `Tithe drops to 0`), or a head count (`the crew (everyone but Nella and Tithe) is down to two`: `crew`, `enemies` or `foes`, then `down to N`; names after "but" or "except" don't count, and an enemy who hasn't arrived yet isn't standing). Name the enemy the way its Enemies entry does: its real name, either half of it, or its label. Anything else stays for the DM to judge; join cues with "or".

## Fight markers

`- **Combat starts:** …` and `- **Combat ends:** …` on the beats where a fight begins and ends, and `- **Boss fight starts:**` / `- **Boss fight ends:**` for a boss inside it. The runner draws a rail down the steps between them and shows its fight bar (round counter, what's due now, HP chips) on those steps. Unmarked, the fight runs from the first combat beat to the last.

## Boss blocks

A boss's stat block carries `- **Legendary actions: N a round,** …` and one bold bullet per phase with its HP in the label (`- **Bloodied, at 47 HP or less: the second phase.**`). The runner gives the boss's chip N pips to spend and a meter with a tick at each phase, and names the phase once it's in it. Each phase that changes the scene (a read-aloud, a new behavior) is also its own beat, with a `When:` line at the same HP, so it lights up as a step; the block keeps the rules. The boss's first close appearance carries its entrance read-aloud (`meta/prose-style.md` → Boss introductions), with the title card cued on its last line.
