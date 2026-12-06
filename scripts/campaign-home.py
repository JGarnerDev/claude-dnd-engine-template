#!/usr/bin/env python3
"""campaign-home.py -- what's next and what's still open for one world, as JSON for the
campaign home page (/<campaign>).
consumers: app/pages/home/campaign-home-plugin.ts
-- update it if usage, flags, or output shape change.

Usage: campaign-home.py [--world <campaign tag>] [--root <repo>]

Prints {world, next, last, party, prep}:
    next:  [{name, number, date, description, path}]   planned sessions in scheduler/sessions/,
                                                       soonest first
    last:  {name, number, date, description, recap, cliffhanger, path} | null
                                                       the latest played session in
                                                       historian/sessions/
    party: [{name, player, raceClass, level, state, path}]  PCs of the world, plus untagged ones
    prep:  [{title, items: [{number, kind, who, people, note, title, text}]}]
                                                       TODO.md's "Do soon" section: one group per
                                                       `###`, one item per top-level bullet.
                                                       kind is do/together/claude/fyi/unclear
                                                       (the 🙋🤝🤖⚪❓ marker), note the bracket
                                                       after who ("parked with Redwater"), text
                                                       the rest, its notes link dropped and links
                                                       into tasks/ reduced to their text

Sessions and PCs carry only the world's tag (`campaign:`), so two campaigns in one world
share a home. An empty --world means no filter.
"""

import argparse
import importlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib.common import (  # noqa: E402
    ROOT,
    ci_eq,
    entity_md_files,
    get_frontmatter_from_text,
    read_text_no_bom,
    try_int,
)

fm_string = importlib.import_module("session-cards").fm_string

_PREP_HEADING_RE = re.compile(r"^##\s+.*\bdo soon\b", re.I)
# A markdown link to a local file ([notes](tasks/x.md)): the app can't open it, so keep the text.
_LOCAL_LINK_RE = re.compile(r"\[([^\]]+)\]\((?!https?:|#)[^)]*\)")


def in_world(fm: dict, world: str, *, untagged_ok: bool) -> bool:
    tag = fm.get("campaign", "")
    if not world:
        return True
    if not tag:
        return untagged_ok
    return ci_eq(tag, world)


def _session(root: Path, f: Path, raw: str, fm: dict, *, date_key: str) -> dict:
    return {
        "name": fm.get("name", f.stem),
        "number": try_int(fm.get("session_number")),
        "date": fm.get(date_key, ""),
        "description": fm_string(raw, "description"),
        "path": f.relative_to(root).as_posix(),
    }


def next_sessions(root: Path, world: str) -> list:
    """Planned sessions of the world, soonest first."""
    out = []
    for folder in sorted((root / "scheduler" / "sessions").glob("*/")):
        f = next((p for p in sorted(folder.glob("*.md")) if not p.name.startswith("_")), None)
        if not f:
            continue
        raw = read_text_no_bom(f)
        fm = get_frontmatter_from_text(raw)
        if not ci_eq(fm.get("state"), "planned") or not in_world(fm, world, untagged_ok=True):
            continue
        out.append(_session(root, f, raw, fm, date_key="planned_date"))
    return sorted(out, key=lambda s: (s["date"] or "9999", s["number"] or 0))


def last_session(root: Path, world: str):
    """The highest-numbered played session of the world, with its recap and cliffhanger."""
    best = None
    for f in entity_md_files(root / "historian" / "sessions"):
        raw = read_text_no_bom(f)
        fm = get_frontmatter_from_text(raw)
        n = try_int(fm.get("session_number"))
        if n is None or not in_world(fm, world, untagged_ok=False):
            continue
        if best is None or n > best[0]:
            best = (n, f, raw, fm)
    if best is None:
        return None
    _, f, raw, fm = best
    return {
        **_session(root, f, raw, fm, date_key="played_date"),
        "recap": fm_string(raw, "recap"),
        "cliffhanger": fm_string(raw, "cliffhanger"),
    }


def party(root: Path, world: str) -> list:
    out = []
    for f in sorted((root / "historian" / "characters" / "pcs").glob("*.md")):
        fm = get_frontmatter_from_text(read_text_no_bom(f))
        if not in_world(fm, world, untagged_ok=True):
            continue
        out.append(
            {
                "name": fm.get("name", f.stem),
                "player": fm.get("player", ""),
                "raceClass": " ".join(x for x in (fm.get("race", ""), fm.get("class", "")) if x),
                "level": fm.get("level", ""),
                "state": fm.get("state", ""),
                "path": f.relative_to(root).as_posix(),
            }
        )
    return out


# - **71.** 🤝 **Ben + Tyler** (parked with Redwater) — **Headline:** the text: [notes](tasks/x.md)
_ITEM_RE = re.compile(
    r"^- \*\*(?P<number>[^*]+?)\.?\*\*\s+(?P<mark>\S+)\s+\*\*(?P<who>[^*]+)\*\*"
    r"\s*(?:\((?P<note>[^)]*)\))?\s*[—-]+\s*(?P<text>.*)$"
)
# The bold headline (2-5 words) that opens an item's text: "**Shaw's letter:** the rest".
_TITLE_RE = re.compile(r"^\*\*(?P<title>[^*]+?)[:.]?\*\*[:.]?\s+(?P<rest>\S.*)$")
_NOTES_LINK_RE = re.compile(r":?\s*\[notes\]\([^)]*\)\.?\s*$")
_KINDS = {"🙋": "do", "🤝": "together", "🤖": "claude", "⚪": "fyi", "❓": "unclear"}
# Not people: "anyone", "the group".
_NOBODY = {"anyone", "the group"}


def people_of(who: str) -> list[str]:
    """ "Ben → Kellan, Paul, Miguel" -> ["Ben", "Kellan", "Paul", "Miguel"]."""
    names = (n.strip() for n in re.split(r"\s*(?:\+|→|,|and)\s*", who))
    return [n for n in names if n and n.lower() not in _NOBODY]


def prep_item(line: str) -> dict:
    """One Do soon bullet; a bullet not in the usual shape keeps all its text."""
    m = _ITEM_RE.match(line)
    if not m:
        text = line.removeprefix("- ")
        blank = {"number": "", "kind": "", "who": "", "people": [], "note": "", "title": ""}
        return {**blank, "text": text}
    text = _LOCAL_LINK_RE.sub(r"\1", _NOTES_LINK_RE.sub("", m["text"]).strip())
    t = _TITLE_RE.match(text)
    return {
        "number": m["number"].strip(),
        "kind": _KINDS.get(m["mark"].strip("\ufe0f"), ""),
        "who": m["who"].strip(),
        "people": people_of(m["who"]),
        "note": (m["note"] or "").strip(),
        "title": t["title"].strip() if t else "",
        "text": t["rest"] if t else text,
    }


def do_soon_lines(root: Path) -> list[str]:
    """The lines of TODO.md's "Do soon" section, up to the next `##` heading."""
    f = root / "TODO.md"
    if not f.exists():
        return []
    lines = read_text_no_bom(f).splitlines()
    start = next((i for i, line in enumerate(lines) if _PREP_HEADING_RE.match(line)), None)
    if start is None:
        return []
    out = []
    for line in lines[start + 1 :]:
        if line.startswith("## "):
            break
        out.append(line)
    return out


def prep(root: Path) -> list[dict]:
    """The Do soon items, grouped by their `###` heading (its part before " — ").
    Prose between the bullets is dropped: the home shows the items, TODO.md the rest."""
    groups: list[dict] = []
    for line in do_soon_lines(root):
        if line.startswith("### "):
            groups.append({"title": re.split(r"\s+—\s+", line[4:].strip())[0], "items": []})
        elif line.startswith("- "):
            if not groups:
                groups.append({"title": "", "items": []})
            groups[-1]["items"].append(prep_item(line))
    return [g for g in groups if g["items"]]


def home(root: Path, world: str) -> dict:
    return {
        "world": world,
        "next": next_sessions(root, world),
        "last": last_session(root, world),
        "party": party(root, world),
        "prep": prep(root),
    }


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--world", default="", help="campaign tag (strahd, homebrew); empty = all")
    ap.add_argument("--root", type=Path, default=ROOT)
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(home(args.root.resolve(), args.world.strip()), ensure_ascii=False))


if __name__ == "__main__":
    main()
