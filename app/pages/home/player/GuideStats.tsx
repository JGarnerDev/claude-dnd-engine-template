// The PC's stats from the PC file, as two folds that start open: Abilities (the six
// scores as a radar chart, then proficiency bonus, AC, spell save DC and spell attack
// (one pair per casting ability) and the six saves in one compact block, proficient
// saves in the accent color) and Skills (a radar chart in sheet
// order, grouped by ability with a colored arc each; CON has no skills). Both use
// jeff-ui/charts RadarChart. A malformed PC file shows a warning in Abilities' place.
// Both charts use fixed scales (abilities 0–20, skills SKILL_MIN–SKILL_MAX), the same for
// every guide, so shapes compare across characters. Don't scale them per character (Jeff).

import { Column, Disclosure, Grid, Notice, Row, Stat, Text } from "jeff-ui";
import { RadarChart, type RadarGroup } from "jeff-ui/charts";
import {
  ABILITY_KEYS,
  SKILLS,
  type AbilityKey,
  type PcStats,
  type Spellcasting,
} from "./guide-file.js";

const SKILL_GROUPS: RadarGroup[] = [
  { key: "str", label: "STR", hue: "var(--ui-cat-8)" },
  { key: "dex", label: "DEX", hue: "var(--ui-cat-3)" },
  { key: "int", label: "INT", hue: "var(--ui-cat-1)" },
  { key: "wis", label: "WIS", hue: "var(--ui-cat-4)" },
  { key: "cha", label: "CHA", hue: "var(--ui-cat-7)" },
];

/** Skill modifiers below and above this sit at the chart's centre and rim. */
const SKILL_MIN = -2;
const SKILL_MAX = 12;

/** "+3", "+0", "-1", as a character sheet writes them. */
export function signed(n: number): string {
  return n >= 0 ? `+${n}` : String(n);
}

/** The ability modifier of a score: 15 → +2, 8 → -1. */
export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** A score with its modifier, as the sheet shows it: "15 (+2)". */
function scoreText(score: number): string {
  return `${score} (${signed(abilityModifier(score))})`;
}

/** The proficiency bonus at a character level: +2 at 1-4, +3 at 5-8 … +6 at 17-20. */
export function proficiencyBonus(level: number): number {
  return Math.ceil(level / 4) + 1;
}

function label(key: AbilityKey): string {
  return key.toUpperCase();
}

/** True when the save adds the proficiency bonus to the ability modifier. */
function isProficientSave({ save, score, prof }: { save: number; score: number; prof: number }) {
  return save - abilityModifier(score) >= prof;
}

/** A label on two lines, so a narrow grid column never wraps it mid-word or unevenly. */
function twoLines(first: string, second: string) {
  return (
    <>
      {first}
      <br />
      {second}
    </>
  );
}

/**
 * The spell save DC and spell attack Stats. One casting ability reads "Spell DC" and
 * "Spell atk"; two or more name the ability in each label ("CHA DC", "WIS atk").
 */
function SpellStats({ spellcasting }: { spellcasting: Spellcasting[] }) {
  const named = spellcasting.length > 1;
  return spellcasting.map((s) => {
    const name = named ? label(s.ability) : "Spell";
    const casting = `${label(s.ability)} spellcasting`;
    return [
      <Stat
        key={`${s.ability}-dc`}
        label={twoLines(name, "DC")}
        value={s.saveDc}
        title={`${casting}: spell save DC`}
      />,
      <Stat
        key={`${s.ability}-atk`}
        label={twoLines(name, "atk")}
        value={signed(s.attack)}
        title={`${casting}: spell attack`}
      />,
    ];
  });
}

function SaveBlock({ stats, level }: { stats: PcStats; level: number | null }) {
  const prof = level === null ? null : proficiencyBonus(level);
  return (
    <Column gap={2}>
      {/* Each stat takes an equal share of the width, centred in it, numbers on one line. */}
      <Row equal align="start" gap={1} wrap={false} className="pg-stat-row">
        {prof !== null && <Stat label="Prof" value={signed(prof)} />}
        <Stat label="AC" value={stats.ac} />
        <SpellStats spellcasting={stats.spellcasting} />
      </Row>
      <Column gap={1}>
        <Text size="xs" tone="muted">
          Saves{prof !== null && " (proficient in color)"}
        </Text>
        <Grid columns={ABILITY_KEYS.length} gap={1}>
          {ABILITY_KEYS.map((k) => {
            const proficient =
              prof !== null &&
              isProficientSave({ save: stats.saves[k], score: stats.abilities[k], prof });
            return (
              <Stat
                key={k}
                label={label(k)}
                value={signed(stats.saves[k])}
                tone={proficient ? "accent" : "muted"}
                title={proficient ? `${label(k)} save: proficient` : undefined}
              />
            );
          })}
        </Grid>
      </Column>
    </Column>
  );
}

/** The Abilities fold: score chart, then proficiency, AC, spellcasting and saves; or why it can't show. */
export function GuideAbilities({
  pc,
  level,
  stats,
  problem,
}: {
  pc: string;
  level: number | null;
  stats: PcStats | null;
  problem: string | null;
}) {
  if (problem !== null)
    return (
      <Notice tone="warn">
        {pc}'s stats can't be shown: {problem}.
      </Notice>
    );
  if (stats === null) return null;
  return (
    <Disclosure title="Abilities" open>
      <Column gap={3}>
        <RadarChart
          axes={ABILITY_KEYS.map((k) => ({ label: label(k), value: stats.abilities[k] }))}
          max={20}
          format={scoreText}
          label={`${pc}'s ability scores`}
        />
        <SaveBlock stats={stats} level={level} />
      </Column>
    </Disclosure>
  );
}

/** The Skills fold: the 18 skill modifiers, grouped by ability. */
export function GuideSkills({ pc, stats }: { pc: string; stats: PcStats | null }) {
  if (stats === null) return null;
  return (
    <Disclosure title="Skills" open>
      <RadarChart
        axes={SKILLS.map((s) => ({ label: s.label, value: stats.skills[s.key], group: s.ability }))}
        groups={SKILL_GROUPS}
        min={SKILL_MIN}
        max={SKILL_MAX}
        rings={SKILL_MAX - SKILL_MIN}
        format={signed}
        label={`${pc}'s skill modifiers`}
      />
    </Disclosure>
  );
}
