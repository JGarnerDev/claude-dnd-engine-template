// A player guide file (meta/player-guides/<PC>.md) and what the page needs from it
// (pure). Shared by the dev-server plugin (Node) and the page.

import { splitSections, type GuideSection } from "./guide-sections.js";

/** One guide as the plugin hands it over: raw text plus the PC file's level. */
export interface GuideFile {
  file: string;
  text: string;
  /** `level` in historian/characters/pcs/<pc>.md; null if the file or field is missing (a companion has none). */
  pcLevel: number | null;
  /** Completed sessions whose `pcs_present` lists the PC, by `session_number`, ascending. */
  sessionsPlayed: number[];
  /** `abilities`, `skills`, `ac`, `saves` and `spellcasting` from the PC file, or a companion's creature file (see `pcStats`); null or left out when it has none. */
  stats?: PcStats | null;
  /** Why the stats couldn't be read, when they are there but malformed, ending with the file's path. */
  statsProblem?: string | null;
}

export const ABILITY_KEYS = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type AbilityKey = (typeof ABILITY_KEYS)[number];

/** The 18 skills in sheet order, grouped by ability (STR, DEX, INT, WIS, CHA). */
export const SKILLS = [
  { key: "athletics", label: "Athletics", ability: "str" },
  { key: "acrobatics", label: "Acrobatics", ability: "dex" },
  { key: "sleight_of_hand", label: "Sleight of Hand", ability: "dex" },
  { key: "stealth", label: "Stealth", ability: "dex" },
  { key: "arcana", label: "Arcana", ability: "int" },
  { key: "history", label: "History", ability: "int" },
  { key: "investigation", label: "Investigation", ability: "int" },
  { key: "nature", label: "Nature", ability: "int" },
  { key: "religion", label: "Religion", ability: "int" },
  { key: "animal_handling", label: "Animal Handling", ability: "wis" },
  { key: "insight", label: "Insight", ability: "wis" },
  { key: "medicine", label: "Medicine", ability: "wis" },
  { key: "perception", label: "Perception", ability: "wis" },
  { key: "survival", label: "Survival", ability: "wis" },
  { key: "deception", label: "Deception", ability: "cha" },
  { key: "intimidation", label: "Intimidation", ability: "cha" },
  { key: "performance", label: "Performance", ability: "cha" },
  { key: "persuasion", label: "Persuasion", ability: "cha" },
] as const satisfies readonly { key: string; label: string; ability: AbilityKey }[];
export type SkillKey = (typeof SKILLS)[number]["key"];

/** One way the PC casts spells: its ability, save DC and spell attack modifier. */
export interface Spellcasting {
  ability: AbilityKey;
  saveDc: number;
  attack: number;
}

/**
 * A PC's ability scores, skill modifiers, armor class, saves and spellcasting (empty for a
 * non-caster; one entry per casting ability, as Warlock CHA plus Magic Initiate WIS), from
 * its character sheet.
 */
export interface PcStats {
  abilities: Record<AbilityKey, number>;
  skills: Record<SkillKey, number>;
  ac: number;
  saves: Record<AbilityKey, number>;
  spellcasting: Spellcasting[];
}

export interface Guide {
  file: string;
  pc: string;
  player: string;
  /** The PC level the guide was written for. */
  level: number | null;
  pcLevel: number | null;
  /** Last session the guide was checked against. */
  confirmed: string;
  sessionsPlayed: number[];
  stats: PcStats | null;
  statsProblem: string | null;
  sections: GuideSection[];
}

const FRONTMATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/** A top-level scalar from the YAML frontmatter, unquoted; null when absent or empty. */
export function frontmatterValue(text: string, key: string): string | null {
  const block = FRONTMATTER.exec(text)?.[1] ?? "";
  for (const line of block.split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (kv?.[1] !== key) continue;
    const v = kv[2].trim().replace(/^"(.*)"$/, "$1");
    return v === "" ? null : v;
  }
  return null;
}

/** A top-level list from the YAML frontmatter (`key:` then `  - item` lines), unquoted. */
export function frontmatterList(text: string, key: string): string[] {
  const block = FRONTMATTER.exec(text)?.[1] ?? "";
  const items: string[] = [];
  let inList = false;
  for (const line of block.split(/\r?\n/)) {
    if (!inList) {
      inList = line.trimEnd() === `${key}:`;
      continue;
    }
    const item = /^\s+-\s+(.*)$/.exec(line);
    if (!item) break;
    items.push(item[1].trim().replace(/^"(.*)"$/, "$1"));
  }
  return items;
}

/**
 * A top-level block map from the YAML frontmatter (`key:` then indented `name: value`
 * lines), values unquoted; null when the key is absent. Throws on an indented line in
 * the block that isn't `name: value`, or a name listed twice.
 */
export function frontmatterMap(text: string, key: string): Map<string, string> | null {
  const block = FRONTMATTER.exec(text)?.[1] ?? "";
  const lines = block.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trimEnd() === `${key}:`);
  if (start < 0) return null;
  const map = new Map<string, string>();
  for (const line of lines.slice(start + 1)) {
    if (!/^\s/.test(line)) break;
    const kv = /^\s+([A-Za-z_][\w-]*):\s*(.*?)\s*$/.exec(line);
    if (!kv) throw new Error(`${key}: "${line.trim()}" is not "name: value"`);
    if (map.has(kv[1])) throw new Error(`${key}: ${kv[1]} is listed twice`);
    map.set(kv[1], kv[2].replace(/^"(.*)"$/, "$1"));
  }
  return map;
}

/** Exactly `keys`, each a whole number in min..max; throws naming every problem. */
function integersOf<K extends string>({
  field,
  map,
  keys,
  min,
  max,
}: {
  field: string;
  map: Map<string, string>;
  keys: readonly K[];
  min: number;
  max: number;
}): Record<K, number> {
  const problems: string[] = [];
  const missing = keys.filter((k) => !map.has(k));
  if (missing.length > 0) problems.push(`missing ${missing.join(", ")}`);
  const known: readonly string[] = keys;
  const extra = [...map.keys()].filter((k) => !known.includes(k));
  if (extra.length > 0) problems.push(`unknown ${extra.join(", ")}`);
  const out = {} as Record<K, number>;
  for (const k of keys) {
    const raw = map.get(k);
    if (raw === undefined) continue;
    const n = /^[+-]?\d+$/.test(raw) ? Number(raw) : NaN;
    if (Number.isNaN(n) || n < min || n > max)
      problems.push(`${k} is "${raw}", not ${min}..${max}`);
    else out[k] = n;
  }
  if (problems.length > 0) throw new Error(`${field}: ${problems.join("; ")}`);
  return out;
}

/** The four stat fields of a PC file; the guide needs all of them or none. */
const STAT_FIELDS = ["abilities", "skills", "ac", "saves"] as const;

/** A spell save DC is always 8 more than the spell attack modifier of the same ability. */
const DC_OVER_ATTACK = 8;

/**
 * The optional `spellcasting` block: ability → "DC 13, +5", as the sheet prints it. Throws
 * on an unknown ability, a value in another shape, or a DC that isn't attack + 8.
 */
export function spellcastingOf(map: Map<string, string> | null): Spellcasting[] {
  if (map === null) return [];
  const problems: string[] = [];
  const out: Spellcasting[] = [];
  if (map.size === 0) problems.push("is empty (leave it out for a non-caster)");
  const known: readonly string[] = ABILITY_KEYS;
  for (const [key, raw] of map) {
    const m = /^DC (\d{1,2}), ([+-]\d{1,2})$/.exec(raw);
    if (!known.includes(key)) problems.push(`unknown ${key}`);
    else if (!m) problems.push(`${key} is "${raw}", not "DC 13, +5"`);
    else if (Number(m[1]) - Number(m[2]) !== DC_OVER_ATTACK)
      problems.push(`${key} DC ${m[1]} isn't attack ${m[2]} + ${DC_OVER_ATTACK}`);
    else out.push({ ability: key as AbilityKey, saveDc: Number(m[1]), attack: Number(m[2]) });
  }
  if (problems.length > 0) throw new Error(`spellcasting: ${problems.join("; ")}`);
  return out;
}

/**
 * The PC file's `abilities`, `skills`, `ac` and `saves`, plus the optional `spellcasting`:
 * null when it has none of the four; throws when it has only some, or any is malformed
 * (the bounds of character.schema.yaml).
 */
export function pcStats(text: string): PcStats | null {
  const abilities = frontmatterMap(text, "abilities");
  const skills = frontmatterMap(text, "skills");
  const ac = frontmatterValue(text, "ac");
  const saves = frontmatterMap(text, "saves");
  const spellcasting = frontmatterMap(text, "spellcasting");
  const found = { abilities, skills, ac, saves };
  const missing = STAT_FIELDS.filter((f) => found[f] === null);
  if (missing.length === STAT_FIELDS.length && spellcasting === null) return null;
  if (abilities === null || skills === null || ac === null || saves === null)
    throw new Error(`missing ${missing.join(", ")} (needs all of ${STAT_FIELDS.join(", ")})`);
  return {
    abilities: integersOf({
      field: "abilities",
      map: abilities,
      keys: ABILITY_KEYS,
      min: 1,
      max: 30,
    }),
    skills: integersOf({
      field: "skills",
      map: skills,
      keys: SKILLS.map((s) => s.key),
      min: -5,
      max: 20,
    }),
    ac: integersOf({ field: "ac", map: new Map([["ac", ac]]), keys: ["ac"], min: 1, max: 40 }).ac,
    saves: integersOf({ field: "saves", map: saves, keys: ABILITY_KEYS, min: -5, max: 20 }),
    spellcasting: spellcastingOf(spellcasting),
  };
}

function toLevel(raw: string | null): number | null {
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
}

export function parseGuide(g: GuideFile): Guide {
  const body = g.text.replace(FRONTMATTER, "");
  // Text before the first `## ` is a note to whoever edits the file, not page content.
  const { sections } = splitSections(body);
  return {
    file: g.file,
    pc: frontmatterValue(g.text, "pc") ?? g.file.replace(/\.md$/, ""),
    player: frontmatterValue(g.text, "player") ?? "",
    level: toLevel(frontmatterValue(g.text, "level")),
    pcLevel: g.pcLevel,
    confirmed: frontmatterValue(g.text, "guide_confirmed") ?? "",
    sessionsPlayed: g.sessionsPlayed,
    stats: g.stats ?? null,
    statsProblem: g.statsProblem ?? null,
    sections,
  };
}

/** True when the PC has levelled past the level the guide was written for. */
export function isBehind(g: Pick<Guide, "level" | "pcLevel">): boolean {
  return g.level !== null && g.pcLevel !== null && g.pcLevel > g.level;
}

/** Sessions the PC played that the guide misses at or past this many count as stale. */
export const STALE_AFTER_SESSIONS = 2;

/** The sessions the PC played after `guide_confirmed`; all of them if it is unset. */
export function sessionsSince(g: Pick<Guide, "confirmed" | "sessionsPlayed">): number[] {
  const confirmed = toLevel(g.confirmed) ?? 0;
  return g.sessionsPlayed.filter((n) => n > confirmed);
}

/** True when the guide misses STALE_AFTER_SESSIONS or more sessions the PC played. */
export function isSessionsBehind(g: Pick<Guide, "confirmed" | "sessionsPlayed">): boolean {
  return sessionsSince(g).length >= STALE_AFTER_SESSIONS;
}
