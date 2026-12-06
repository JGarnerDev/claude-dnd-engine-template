// Minimal markdown -> HTML (pure). Covers what the campaign files use: headings,
// nested bullet/number lists, blockquotes, fenced code, paragraphs, **bold**,
// *italic*, `code`, and [[wikilinks]] — rendered as <a class="sr-wiki"
// data-entity="Name">, flagged `is-missing` when `known` rejects the name, so
// the page can open them in the side panel. Everything is HTML-escaped first.

export type Known = (name: string) => boolean;

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function inline(text: string, known: Known = () => true): string {
  const codes: string[] = [];
  let s = escapeHtml(text).replace(
    /`([^`]+)`/g,
    (_, c: string) => `\uE000${codes.push(c) - 1}\uE000`,
  );
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, name: string, alias?: string) => {
    const n = name.trim();
    const cls = known(n) ? "sr-wiki" : "sr-wiki is-missing";
    return `<a class="${cls}" data-entity="${n}">${alias ?? n}</a>`;
  });
  s = s
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, "$1<em>$2</em>");
  return s.replace(/\uE000(\d+)\uE000/g, (_, i: string) => `<code>${codes[Number(i)]}</code>`);
}

// Plain text for one-line previews: [[Name|alias]] -> alias, markup dropped.
export function plainText(s: string): string {
  return s
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, n: string, a?: string) => a ?? n)
    .replace(/\*\*|`/g, "");
}

const LIST_RE = /^(\s*)(?:[-*]|\d+\.)\s+(.*)$/;

export function renderMarkdown(md: string, known: Known = () => true): string {
  const lines = md.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.trimStart().startsWith("```")) {
      const body: string[] = [];
      for (i++; i < lines.length && !lines[i].trimStart().startsWith("```"); i++)
        body.push(lines[i]);
      i++;
      out.push(`<pre>${escapeHtml(body.join("\n"))}</pre>`);
    } else if (/^#{1,6}\s/.test(line.trimStart())) {
      const level = Math.min(6, line.trimStart().indexOf(" ") + 2);
      out.push(`<h${level}>${inline(line.replace(/^\s*#+\s*/, ""), known)}</h${level}>`);
      i++;
    } else if (line.trimStart().startsWith(">")) {
      // Indented quotes too: read-aloud text often sits under a list item.
      const body: string[] = [];
      for (; i < lines.length && lines[i].trimStart().startsWith(">"); i++)
        body.push(lines[i].replace(/^\s*>\s?/, ""));
      out.push(`<blockquote>${renderMarkdown(body.join("\n"), known)}</blockquote>`);
    } else if (LIST_RE.test(line)) {
      const items: Array<{ depth: number; text: string }> = [];
      for (; i < lines.length; i++) {
        const m = LIST_RE.exec(lines[i]);
        if (m) items.push({ depth: m[1].length, text: m[2] });
        else if (lines[i].trim() && /^\s+/.test(lines[i]) && items.length)
          items[items.length - 1].text += " " + lines[i].trim();
        else break;
      }
      out.push(renderList(items, known));
    } else {
      // Always take the first line, so a line no branch claims can't stall the loop.
      const body: string[] = [line.trim()];
      for (
        i++;
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,6}\s|>|```)/.test(lines[i].trimStart()) &&
        !LIST_RE.test(lines[i]);
        i++
      )
        body.push(lines[i].trim());
      out.push(`<p>${inline(body.join(" "), known)}</p>`);
    }
  }
  return out.join("\n");
}

function renderList(items: Array<{ depth: number; text: string }>, known: Known): string {
  let html = "";
  const stack: number[] = [];
  for (const it of items) {
    if (!stack.length || it.depth > stack[stack.length - 1]) {
      html += "<ul>";
      stack.push(it.depth);
    } else {
      while (stack.length > 1 && it.depth < stack[stack.length - 1]) {
        html += "</li></ul>";
        stack.pop();
      }
      html += "</li>";
    }
    html += `<li>${inline(it.text, known)}`;
  }
  return html + "</li></ul>".repeat(stack.length);
}

// Splits scene prose into titled groups for collapsible display. A group starts
// at a `####`+ heading, a bold label paragraph (`**Beats:**`, `**Roster — six
// bodies:**`, `**Beats** — each PC...`), or a top-level `- **Transition:**`
// bullet. Text before the first label becomes "Setup" (trigger, location, NPCs).
// Text after a label on the same line stays as the group's opening line.
export function splitSections(md: string): Array<{ title: string; md: string }> {
  const lines = md.replace(/\r/g, "").split("\n");
  const groups: Array<{ title: string; lines: string[] }> = [{ title: "Setup", lines: [] }];
  let fenced = false;
  lines.forEach((line, i) => {
    if (line.trimStart().startsWith("```")) fenced = !fenced;
    const paraStart = !fenced && (i === 0 || !lines[i - 1].trim());
    let m: RegExpExecArray | null = null;
    let title = "";
    let rest = "";
    if (!fenced && (m = /^#{4,6}\s+(.*)$/.exec(line))) {
      title = m[1];
    } else if (paraStart && (m = /^\*\*([^*]+?)(?::\*\*\s*|\*\*\s+—\s+)(.*)$/.exec(line))) {
      [, title, rest] = m;
    } else if (!fenced && (m = /^[-*]\s+\*\*(Transition):\*\*\s*(.*)$/.exec(line))) {
      [, title, rest] = m;
    }
    if (title)
      groups.push({
        title: title.trim(),
        lines: rest ? [rest.charAt(0).toUpperCase() + rest.slice(1)] : [],
      });
    else groups[groups.length - 1].lines.push(line);
  });
  return groups.map((g) => ({ title: g.title, md: g.lines.join("\n").trim() })).filter((g) => g.md);
}

// Splits scene prose at `#### S1_ID` node headings (anything after the id is
// ignored — the flow chart owns the title). Text before the first one is the
// scene's setup (trigger, location, NPCs). An empty `nodes` map means the plan
// isn't filed by node; the caller falls back to splitSections.
const NODE_HEAD_RE = /^####\s+([A-Z][A-Z0-9]*_[A-Z0-9_]+)\b/;

export function splitNodeSections(md: string): { setup: string; nodes: Map<string, string> } {
  const buckets: Array<{ id: string; lines: string[] }> = [{ id: "", lines: [] }];
  let fenced = false;
  for (const line of md.replace(/\r/g, "").split("\n")) {
    if (line.trimStart().startsWith("```")) fenced = !fenced;
    const m = fenced ? null : NODE_HEAD_RE.exec(line);
    if (m) buckets.push({ id: m[1], lines: [] });
    else buckets[buckets.length - 1].lines.push(line);
  }
  const nodes = new Map<string, string>();
  for (const b of buckets.slice(1)) {
    nodes.set(b.id, [nodes.get(b.id), b.lines.join("\n").trim()].filter(Boolean).join("\n\n"));
  }
  return { setup: buckets[0].lines.join("\n").trim(), nodes };
}

// The one-line titles the plan gives its node headings ("#### S1_ASK — Mara asks"),
// by id. Flow labels wrap for diagram width, so these read better as step names.
export function nodeHeadings(md: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of md
    .replace(/\r/g, "")
    .matchAll(/^####\s+([A-Z][A-Z0-9]*_[A-Z0-9_]+)\s+[—–-]\s+(.+)$/gm)) {
    if (!out.has(m[1])) out.set(m[1], m[2].trim());
  }
  return out;
}

// Table-time callouts filed in a node's prose (`meta/plan-format.md`), lifted onto the
// card so the DM never has to open the scene notes for them:
//   - **Introduce:** Mara Tull        -> one intro per character, at first appearance;
//     - **Look:** … / **Sound:** … / **Impression:** …   (its nested bullets)
//   - **Tokens:** who goes on which map, who comes off
//   - **Private (Dip):** what triggers it  -> a message for one player, sent privately;
//     - **Under 15:** … / **20+:** …        (one nested bullet per outcome, each a
//                                            whole message the DM copies and sends)
// A callout is the top-level bullet plus every indented line under it.
const CALLOUT_RE = /^[-*]\s+\*\*(Introduce|Tokens|Private)(?:\s*\(([^)]+)\))?:?\*\*:?\s*(.*)$/;
const OUTCOME_RE = /^[-*]\s+(?:\*\*(.+?):?\*\*:?\s*)?(.*)$/;

export interface PrivateNote {
  to: string; // "Dip", or "Dip, Luci"
  when: string; // the trigger, DM-facing
  outcomes: Array<{ label: string; text: string }>; // text: player-facing, ready to send
}

export interface Callouts {
  intros: Array<{ name: string; md: string }>;
  tokens: string[];
  privates: PrivateNote[];
}

// A private message as the player should get it: links become their names, and
// emphasis and code marks go, so it pastes clean into a whisper or a DM.
export function copyText(md: string): string {
  return plainText(md)
    .replace(/\*/g, "")
    .replace(/(^|\W)_(\S(?:.*?\S)?)_(?=\W|$)/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
}

// Nested bullets under a Private callout: each top-level one is an outcome, and its
// wrapped lines join it. A single message is one bullet (`- **Send:** …`).
function outcomes(body: string[]): PrivateNote["outcomes"] {
  if (!body.length) return [];
  const indent = Math.min(...body.map((l) => l.match(/^\s*/)![0].length));
  const out: PrivateNote["outcomes"] = [];
  for (const raw of body) {
    const l = raw.slice(indent);
    const m = LIST_RE.test(l) && !/^\s/.test(l) ? OUTCOME_RE.exec(l) : null;
    if (m) out.push({ label: (m[1] ?? "").trim(), text: m[2].trim() });
    else if (out.length) out[out.length - 1].text += " " + l.trim();
  }
  return out.map((o) => ({ label: o.label, text: copyText(o.text) }));
}

// The node's prose with its callouts taken out — the runner shows those on their own.
export function stripCallouts(md: string): string {
  const lines = md.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!CALLOUT_RE.test(lines[i])) {
      out.push(lines[i]);
      continue;
    }
    while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) i++;
  }
  return out.join("\n");
}

export function extractCallouts(md: string): Callouts {
  const out: Callouts = { intros: [], tokens: [], privates: [] };
  const lines = md.replace(/\r/g, "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const m = CALLOUT_RE.exec(lines[i]);
    if (!m) continue;
    const head = [m[3].trim()];
    const body: string[] = [];
    // Wrapped continuation of the head line, then the nested bullets.
    while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) {
      const next = lines[++i];
      if (body.length || LIST_RE.test(next)) body.push(next);
      else head.push(next.trim());
    }
    if (m[1] === "Tokens") out.tokens.push([...head, ...body.map((l) => l.trim())].join(" "));
    else if (m[1] === "Private")
      out.privates.push({
        to: (m[2] ?? "").trim(),
        when: head.join(" "),
        outcomes: outcomes(body),
      });
    else {
      const indent = Math.min(...body.map((l) => l.match(/^\s*/)![0].length));
      out.intros.push({ name: head.join(" "), md: body.map((l) => l.slice(indent)).join("\n") });
    }
  }
  return out;
}
