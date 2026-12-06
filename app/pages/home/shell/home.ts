// The campaign home's data: what's next and what's still open for one world,
// from the campaign-home plugin (/__home, backed by scripts/campaign-home.py).

export interface SessionSummary {
  name: string;
  number: number | null;
  date: string;
  description: string;
  path: string;
}

export interface LastSession extends SessionSummary {
  recap: string;
  cliffhanger: string;
}

export interface PartyMember {
  name: string;
  player: string;
  raceClass: string;
  level: string;
  state: string;
  path: string;
}

export interface HomeData {
  world: string;
  next: SessionSummary[];
  last: LastSession | null;
  party: PartyMember[];
  prep: PrepGroup[]; // TODO.md's "Do soon" section
}

// One Do soon bullet: "- **71.** 🤝 **Ben + Tyler** (note) — **Headline:** text".
export interface PrepItem {
  number: string;
  kind: "do" | "together" | "claude" | "fyi" | "unclear" | "";
  who: string;
  people: string[];
  note: string; // the bracket after who: "parked with Redwater", "FYI"
  title: string; // the bold headline that opens the text; "" when the bullet has none
  text: string; // markdown, after the headline
}

export interface PrepGroup {
  title: string;
  items: PrepItem[];
}

// Parked and FYI items wait; the home hides them until asked.
export const isWaiting = (item: PrepItem): boolean =>
  item.kind === "fyi" || /\bparked\b/i.test(item.note);

// Who has the most open items first: the filter chips' order.
export function busiestPeople(items: PrepItem[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const i of items) for (const p of i.people) counts.set(p, (counts.get(p) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// "[[Shaw|the halfling]]'s `## x` **y**" -> "the halfling's x y": a one-line summary.
export const plainText = (md: string): string =>
  md
    .replace(
      /\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g,
      (_, name: string, label?: string) => label || name,
    )
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/(^|\s)#+\s+/g, "$1");

// Where an item's first clause ends, in order of preference: "x; y", "x — y", "x: y", "x. y".
const CLAUSE_ENDS = ["; ", " — ", ": ", ". "];

/**
 * An item's line, split into a short headline and the rest: the bullet's bold headline
 * when it has one, else its first clause. A first clause longer than `maxChars` is cut
 * at a word with "…" and the rest is dropped (the row opens to the whole text).
 */
export function headline(item: PrepItem, maxChars = 60): { head: string; rest: string } {
  const text = plainText(item.text).trim();
  if (item.title) return { head: item.title, rest: text };
  const ends = CLAUSE_ENDS.map((sep) => ({ at: text.indexOf(sep), sep })).filter((e) => e.at > 0);
  const first = ends.sort((a, b) => a.at - b.at)[0];
  const clause = first ? text.slice(0, first.at) : text;
  const rest = first ? text.slice(first.at + first.sep.length) : "";
  if (clause.length <= maxChars) return { head: capitalize(clause), rest };
  const cut = clause.slice(0, maxChars);
  const space = cut.lastIndexOf(" ");
  return { head: `${capitalize(cut.slice(0, space > 0 ? space : maxChars))}…`, rest: "" };
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// A stand-in campaign (world null) asks for every world.
export async function fetchHome(world: string | null, signal: AbortSignal): Promise<HomeData> {
  const res = await fetch(`/__home?world=${encodeURIComponent(world ?? "")}`, { signal });
  if (!res.ok) throw new Error(`Couldn't load the campaign home (${res.status})`);
  return (await res.json()) as HomeData;
}

// A long summary cut to its first sentences within `maxChars`, or at a word with "…"
// when even the first sentence is longer. The whole text lives on the session's page.
export function brief(text: string, maxChars = 280): string {
  const t = text.trim();
  if (t.length <= maxChars) return t;
  const head = t.slice(0, maxChars);
  const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (end > 0) return head.slice(0, end + 1);
  const space = head.lastIndexOf(" ");
  return `${head.slice(0, space > 0 ? space : maxChars)}…`;
}
