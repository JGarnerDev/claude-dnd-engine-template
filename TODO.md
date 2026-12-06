# TODO — Campaign Engine Setup

Progress tracker for getting this project ready to generate sessions and run campaigns. Ordered to match the recommended flow in `meta/new-campaign-setup.md`. Work top to bottom; `/session` assumes the meta files and a campaign doc already exist.

**How the world gets filled — the party seeds it.** This engine is built so the players, not just the DM, shape the world. The core loop is `/entity-questionnaire` (Section 3): the DM hands each player a questionnaire to design a region, faction, NPC, deity, etc.; players fill it as raw creative seeds; the DM ingests each one with a balance review. Run `.\scripts\contribution-balance.ps1` to keep contributions roughly even across the table. The more of the pool that comes from players, the more the first `/session` reflects *their* world. Solo DM-authoring works too — but the questionnaire flow is what makes this repo more than a notes folder.

---

## 1. Meta Configuration

*The campaign's creative contract. These ship as placeholders and need real content before generation is meaningful. The four campaign-specific files (worldbuilding, design-preferences, mysteries, party-relationships) are excluded from template sync — they hold this group's content, not engine structure. See `meta/new-campaign-setup.md` Step 1–2.*

- [ ] `meta/worldbuilding.md` — fill required sections: Tone, Core Themes, Setting Pillars, World Textures (key textures & economies), What to Avoid. **Read every `/session`** — thin or off-tone output if blank
- [ ] `meta/campaign-design-preferences.md` — group wishlist: Desired Major Events, Antagonist Archetypes, Mission Preferences, Session Preferences, Player Agency Principle. Each item gets a `Deployed: —` tracking line. Start sparse; fill during Session 0 and early play
- [ ] `meta/mysteries.md` — load-bearing unknowns the DM protects: Active Mysteries (each with a `Revealed: —` line), How to Add a Mystery, Principles. **Read every `/session`** so content never accidentally answers a live mystery
- [ ] `meta/party-relationships.md` — DM's read on bonds, tensions, shared history between PCs (relational texture, not canon). Free-form; start sparse, grow as play develops
- [ ] `meta/difficulty.md` — party profile, two-axis difficulty spectrum (attrition × lethality), DC ranges, Long Rest Rules. Drives all `/session` encounter math and the Rest Clock
- [ ] `meta/rewards.md` — gold ranges, magic item philosophy, leveling pace
- [ ] Create per-player files in `meta/players/` (copy `player-template.md` per player; add a `player/name` tag to `meta/tags.md`)

---

## 2. Maps & Geography

*Optional but recommended — a world map keeps travel, adjacency, and `/region` math consistent. Skip this whole section if running mapless (theater-of-the-mind or a module's own map). See `meta/new-campaign-setup.md` Step 3 and `maps/CLAUDE.md`.*

- [ ] Decide whether to provide a world map at all (if no, skip the rest)
- [ ] Place map layers in `maps/world/` — `world-names.png` (surface, required), optional `world-sky.png` (air features), optional `city-markers.png` (undetailed-city dots)
- [ ] Set world & grid scale in `maps/CLAUDE.md` → Grid Scale (distance/cell, cols × rows, equator/pole rows, pixel size) — update the hardcoded numbers in the map scripts if they differ from template defaults
- [ ] Copy `maps/world/index-template.md` → `index.md`; fill Status, Images, Biome Census, grid pixel size
- [ ] Copy `maps/world/city-registry-template.md` → `city-registry.md` (only if a markers layer exists)
- [ ] Run `python scripts\gen-tiles.py` to slice every layer into the nine tiles
- [ ] Read tiles to fill Tile Coverage and seed Known Region Positions in `index.md`

---

## 3. Data — Free Entity Pool (party-seeded)

*Campaign-specific world-building. These populate the free entity pool (`exists: false`) that `/session` draws hooks and NPCs from. **Prefer to seed each with `/entity-questionnaire`** so the content comes from the players — hand out questionnaires, ingest filled ones with a balance review, repeat. DM solo-authoring is fine for connective tissue. More volume = richer suggestions, but `/session` runs on a thin pool — build out as you go.*

### World Structure

- [ ] **Regions** — the area where the campaign takes place (`/entity-questionnaire --type location`)
- [ ] A **starting city** — home base or first major location
- [ ] **Factions** — powers that shape local politics and conflict (`/entity-questionnaire --type faction`)
- [ ] Key **wilderness areas** — roads, forests, or landmarks near the starting city
- [ ] **Dungeons** — available adventure sites within reach

### Characters & Hooks

- [ ] **Key NPCs** — at minimum: quest-giver, innkeeper, local authority, recurring contact (`/entity-questionnaire --type npc`)
- [ ] **Historical events** that shaped the current world state (`/entity-questionnaire --type event`)
- [ ] A handful of **rumors** — in-world hooks players can discover

### Shops & Services

- [ ] Populate the starting city with at minimum an inn, a mundane shop, and a magic shop (each chains to an NPC proprietor)

> **Balance check:** run `.\scripts\contribution-balance.ps1` periodically — every player should have seeds in the pool, not just the loudest one or the DM.

---

## 4. Historian — Party & PCs

*The authoritative record. The actual player characters being played live here (`exists: true`), not in the data pool — `/session` and `session-brief.ps1` read PCs from `historian/characters/pcs/`.*

- [ ] Create the **party entity** (`historian/characters/parties/{Party Name}.md`, per `meta/schemas/party.md`)
- [ ] Add detail to the party — formation story, reputation, goals
- [ ] Create a **PC entity per player character** in `historian/characters/pcs/` (per `meta/schemas/character-pc.md`) — must carry `level` and a `level_confirmed` stamp; encounter math leans on these and `/session` flags them when stale
- [ ] Prompt Claude with each player's backstory, letting it create new entities with DM approval (see `.claude/commands/pc-backstory.md`)
- [ ] Backfill additional entities invented at the table as they're confirmed

---

## 5. Scheduler — Story Layer

*The active story: campaign → act → mission → session (largest to smallest). See `scheduler/CLAUDE.md`.*

- [ ] Create the campaign doc at `scheduler/campaign/{name}.md` (per `meta/schemas/campaign.md`) — name, premise, central conflict, tone, end condition. Mark it `state: active`
- [ ] Add the campaign's runtime sections to that doc: a `## Current State (after Session N)` block, a `### Rest Clock (as of Session N)` block, and a `## Party` table — `/session` reads these for pacing and encounter math, and flags them when missing or stale (see `meta/difficulty.md` and the Stamp Pattern in `CLAUDE.md`)
- [ ] Create the **first act** once the campaign doc exists — a "chapter" of the whole campaign, with goals and leveling brackets
- [ ] Create the **first mission(s)** once the opening act is defined — a variable-sized story unit with mini-goals serving the act (or side quests)
- [ ] Draft the **first session plan** with `/session` once meta config and starting data are in place

---

## 6. Search Index & Validation

*Engine housekeeping that makes generation reliable.*

- [ ] Build the semantic index once entities exist: `py -3.10 scripts\index-entities.py` — `/session` callback and free-entity searches degrade silently without it; rebuild after bulk entity additions
- [ ] Run `.\scripts\validate.ps1` before first generation — clears dangling `[[links]]` and missing frontmatter (placeholder world names under construction are expected errors)
- [ ] Run `/session` to plan the opening session

---

## After Setup — The Play Loop

*Once the boxes above are checked and the first `/session` runs, the repo earns its keep through a repeating loop:*

- **`/session`** → plan the next game from campaign state, threads, and the seeded pool
- *play it at the table*
- **`/recap`** → canonize what happened; updates the historian, Rest Clock, and PC levels (drop rough notes in `recaps/inbox/` and it offers to ingest them)
- **between games** → keep seeding with `/entity-questionnaire`, surface loose ends with `/threads`, check for forgotten content with `/find`, and run `/todo` to see what needs attention

Run `/commands` any time for the full list. The world keeps growing from play — every canonized session feeds the next.

---

## Engine Maintenance (template upkeep)

*Not campaign setup: Jeff's housekeeping to keep this template in step with the engine. One line per item; notes in `tasks/`.*

**Next:** clear the stale files below (engine 0.134.0 synced 2026-12-06), then the jeff-ui check.

- [ ] Port the PowerShell→Python script migration here: [`tasks/py-migration-sync.md`](tasks/py-migration-sync.md)
- [ ] Check template users can install jeff-ui from GitHub Packages before syncing `app/**`: [`tasks/sync-jeff-ui.md`](tasks/sync-jeff-ui.md)

## Cleanup — Stale Files to Remove

*Files the engine no longer ships. Delete each once checked.*

- [ ] `.claude/commands/entity-ingest.md` — removed from sync
- [ ] `app/components/charts/_common/common.css` — removed from sync
- [ ] `app/components/charts/_common/components/controls.css` — removed from sync
- [ ] `app/components/charts/_common/components/controls.spec.ts` — removed from sync
- [ ] `app/components/charts/_common/components/controls.ts` — removed from sync
- [ ] `app/components/charts/_common/components/filterbar.css` — removed from sync
- [ ] `app/components/charts/_common/components/filterbar.spec.ts` — removed from sync
- [ ] `app/components/charts/_common/components/filterbar.ts` — removed from sync
- [ ] `app/components/charts/_common/components/savedviews.css` — removed from sync
- [ ] `app/components/charts/_common/components/savedviews.spec.ts` — removed from sync
- [ ] `app/components/charts/_common/components/savedviews.ts` — removed from sync
- [ ] `app/components/charts/_common/components/settingspanel.css` — removed from sync
- [ ] `app/components/charts/_common/components/settingspanel.spec.ts` — removed from sync
- [ ] `app/components/charts/_common/components/settingspanel.ts` — removed from sync
- [ ] `app/components/charts/_common/helpers/cluster.spec.ts` — removed from sync
- [ ] `app/components/charts/_common/helpers/cluster.ts` — removed from sync
- [ ] `app/components/charts/_common/helpers/weight.spec.ts` — removed from sync
- [ ] `app/components/charts/_common/helpers/weight.ts` — removed from sync
- [ ] `app/components/charts/swimlane/helpers/swimlane-layout.spec.ts` — removed from sync
- [ ] `app/components/charts/swimlane/helpers/swimlane-layout.ts` — removed from sync
- [ ] `app/components/charts/swimlane/helpers/tracks.spec.ts` — removed from sync
- [ ] `app/components/charts/swimlane/helpers/tracks.ts` — removed from sync
- [ ] `app/components/charts/swimlane/swimlane.css` — removed from sync
- [ ] `app/components/charts/swimlane/swimlane.spec.ts` — removed from sync
- [ ] `app/components/charts/swimlane/swimlane.ts` — removed from sync
- [ ] `app/components/charts/timeline/helpers/labels.spec.ts` — removed from sync
- [ ] `app/components/charts/timeline/helpers/labels.ts` — removed from sync
- [ ] `app/components/charts/timeline/helpers/lanes.spec.ts` — removed from sync
- [ ] `app/components/charts/timeline/helpers/lanes.ts` — removed from sync
- [ ] `app/components/charts/timeline/helpers/layout.spec.ts` — removed from sync
- [ ] `app/components/charts/timeline/helpers/layout.ts` — removed from sync
- [ ] `app/components/charts/timeline/timeline.css` — removed from sync
- [ ] `app/components/charts/timeline/timeline.spec.ts` — removed from sync
- [ ] `app/components/charts/timeline/timeline.ts` — removed from sync
- [ ] `app/globals.d.ts` — removed from sync
- [ ] `app/pages/demo/build-entry.ts` — removed from sync
- [ ] `app/pages/demo/dist/timeline.html` — removed from sync
- [ ] `app/pages/demo/harness.spec.ts` — removed from sync
- [ ] `app/pages/demo/index.html` — removed from sync
- [ ] `app/pages/demo/sample-data.ts` — removed from sync
- [ ] `app/pages/demo/timeline.html` — removed from sync
- [ ] `app/pages/home/main.ts` — removed from sync
- [ ] `app/pages/home/view.css` — removed from sync
- [ ] `app/pages/home/view.spec.ts` — removed from sync
- [ ] `app/pages/home/view.ts` — removed from sync
- [ ] `app/vite.config.js` — removed from sync
- [ ] `data/backgrounds/Acolyte.md` — removed from sync
- [ ] `data/backgrounds/Noble.md` — removed from sync
- [ ] `scripts/contribution-balance.ps1` — removed from sync
- [ ] `scripts/count-markers.ps1` — removed from sync
- [ ] `scripts/entity-graph.ps1` — removed from sync
- [ ] `scripts/free-entities.ps1` — removed from sync
- [ ] `scripts/inventory-brief.ps1` — removed from sync
- [ ] `scripts/location-entities.ps1` — removed from sync
- [ ] `scripts/map-common.ps1` — removed from sync
- [ ] `scripts/map-crop.ps1` — removed from sync
- [ ] `scripts/monster-lookup.ps1` — removed from sync
- [ ] `scripts/naming-status.ps1` — removed from sync
- [ ] `scripts/party-status.ps1` — removed from sync
- [ ] `scripts/pitch-brief.ps1` — removed from sync
- [ ] `scripts/region-brief.ps1` — removed from sync
- [ ] `scripts/region-scale.ps1` — removed from sync
- [ ] `scripts/region-world-context.ps1` — removed from sync
- [ ] `scripts/route-cities.ps1` — removed from sync
- [ ] `scripts/semantic-search.ps1` — removed from sync
- [ ] `scripts/session-brief.ps1` — removed from sync
- [ ] `scripts/session-state.ps1` — removed from sync
- [ ] `scripts/setup-hooks.ps1` — removed from sync
- [ ] `scripts/spotlight-balance.ps1` — removed from sync
- [ ] `scripts/threads-brief.ps1` — removed from sync
- [ ] `scripts/timeline-data.ps1` — removed from sync
- [ ] `scripts/timeline-gantt.ps1` — removed from sync
- [ ] `scripts/todo-brief.ps1` — removed from sync
- [ ] `scripts/validate.ps1` — removed from sync
