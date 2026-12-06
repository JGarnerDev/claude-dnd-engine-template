#!/usr/bin/env python3
"""campaign-lists.py -- the campaign-wide lists behind the app's list pages
(/<campaign>/sessions, /mysteries, /reputation, /maps), as JSON for one world.
consumers: app/pages/home/campaign-lists-plugin.ts
-- update it if usage, flags, or output shape change.

Usage: campaign-lists.py [--world <campaign tag>] [--root <repo>]

Prints {world, sessions, mysteries, reputation, maps}:
    sessions:   [{name, number, date, state, description, cliffhanger, path, cards}]
                every session of the world, newest first: the played ones in
                historian/sessions/ (state "played") and the planned ones in
                scheduler/sessions/ (state "planned"). cards are the session folder's
                handout cards, [{path, title, url}] (lib/cards.py)
    mysteries:  {open: [{title, md}], answered: [{title, md}]} | null
                the mysteries tracker's `## Answers` and `## Answered`, one entry per
                `###`. null for a world without the `mysteries` feature
    reputation: the reputation slide's data as of the latest ledgered session
                (lib/reputation.py), or null when nothing is ledgered
    maps:       [{title, items: [{title, path, key}]}]
                the map images on disk under maps/ (none are committed:
                scripts/fetch-maps.py fetches them), grouped as world masters,
                locations and one group per battle-map folder. A `-vtt` render is
                paired with its `-key` render (key is its path, else ""). Session
                folders (session-N) follow their session's campaign. Only a world with
                the `maps` feature shows them; other worlds get []

Sessions carry the world's tag (`campaign:`). An empty --world means no filter.
Features (mysteries, reputation, maps) are switched on per world by `features:` on its
campaign file (lib/common.py tags_with_feature); an empty --world shows each one when any
world has it.
"""

import argparse
import importlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib.cards import cards  # noqa: E402
from lib.common import (  # noqa: E402
    ROOT,
    ci_eq,
    entity_md_files,
    get_frontmatter_from_text,
    read_text_no_bom,
    single_tag_with_feature,
    tags_with_feature,
    try_int,
)
from lib.reputation import load_ledger, reputation  # noqa: E402
from lib.stats import session_campaigns  # noqa: E402

home = importlib.import_module("campaign-home")
session_cards = importlib.import_module("session-cards")

IMAGE_EXTS = {".png", ".webp", ".jpg", ".jpeg", ".gif"}
_SESSION_DIR_RE = re.compile(r"^session-(\d+)$", re.I)
_RENDER_RE = re.compile(r"^(?P<base>.+)-(?P<kind>vtt|key)$", re.I)


def _has_feature(root: Path, world: str, feature: str) -> bool:
    """Whether `world` has `feature` on; with no world filter, whether any world has it."""
    tags = tags_with_feature(root, feature)
    return bool(tags) if not world else world.strip().lower() in tags


def _cards_of(root: Path, f: Path, base: Path) -> list:
    """The handout cards of a session kept in its own folder; [] for a flat session file."""
    return cards(f.parent) if f.parent != base else []


def played_sessions(root: Path, world: str) -> list:
    base = root / "historian" / "sessions"
    out = []
    for f in entity_md_files(base):
        raw = read_text_no_bom(f)
        fm = get_frontmatter_from_text(raw)
        if try_int(fm.get("session_number")) is None:
            continue
        if not home.in_world(fm, world, untagged_ok=False):
            continue
        out.append(
            {
                **home._session(root, f, raw, fm, date_key="played_date"),
                "state": "played",
                "cliffhanger": session_cards.fm_string(raw, "cliffhanger"),
                "cards": _cards_of(root, f, base),
            }
        )
    return out


def planned_sessions(root: Path, world: str) -> list:
    base = root / "scheduler" / "sessions"
    out = []
    for s in home.next_sessions(root, world):
        f = root / s["path"]
        out.append({**s, "state": "planned", "cliffhanger": "", "cards": _cards_of(root, f, base)})
    return out


def sessions(root: Path, world: str) -> list:
    """Every session of the world, newest first: planned ones, then played ones by number."""
    rows = planned_sessions(root, world) + played_sessions(root, world)
    return sorted(rows, key=lambda s: (s["state"] == "planned", s["number"] or 0), reverse=True)


def mysteries(root: Path, world: str):
    if not _has_feature(root, world, "mysteries"):
        return None
    f = root / session_cards.MYSTERIES_FILE
    if not f.exists():
        return {"open": [], "answered": []}
    parts = dict(
        (t.lower(), md) for t, md in session_cards.split_headings(read_text_no_bom(f), 2) if t
    )

    def entries(md: str) -> list:
        return [{"title": t, "md": b} for t, b in session_cards.split_headings(md, 3) if t]

    return {
        "open": entries(parts.get("answers", "")),
        "answered": entries(parts.get("answered", "")),
    }


def latest_reputation(root: Path, world: str):
    """The reputation as of the latest session in the reputation world with deeds ledgered."""
    if not _has_feature(root, world, "reputation"):
        return None
    tag = single_tag_with_feature(root, "reputation")
    campaigns = session_campaigns(root)
    ledgered = [s for s in load_ledger(root) if campaigns.get(s, tag) == tag]
    return reputation(root, max(ledgered)) if ledgered else None


def _images(folder: Path) -> list:
    if not folder.is_dir():
        return []
    return sorted(
        (p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in IMAGE_EXTS),
        key=lambda p: p.name.lower(),
    )


def _title(stem: str) -> str:
    return stem.replace("-", " ").replace("_", " ").strip().capitalize()


def map_items(root: Path, folder: Path) -> list:
    """The folder's images, a `-vtt` render paired with its `-key` render."""
    files = _images(folder)
    by_stem = {p.stem.lower(): p for p in files}
    out = []
    for p in files:
        m = _RENDER_RE.match(p.stem)
        if m and m["kind"].lower() == "key" and f"{m['base']}-vtt".lower() in by_stem:
            continue  # shown with its vtt render
        key = by_stem.get(f"{m['base']}-key".lower()) if m and m["kind"].lower() == "vtt" else None
        out.append(
            {
                "title": _title(m["base"] if m else p.stem),
                "path": p.relative_to(root).as_posix(),
                "key": key.relative_to(root).as_posix() if key else "",
            }
        )
    return out


def maps(root: Path, world: str) -> list:
    if not _has_feature(root, world, "maps"):
        return []
    base = root / "maps"
    groups = [
        ("World", base / "world" / "masters"),
        ("Locations", base / "locations"),
    ]
    campaigns = session_campaigns(root)
    battle = base / "battlemaps"
    folders = (
        sorted((d for d in battle.iterdir() if d.is_dir()), key=lambda d: d.name.lower())
        if battle.is_dir()
        else []
    )
    for d in folders:
        m = _SESSION_DIR_RE.match(d.name)
        if m:
            tag = campaigns.get(int(m[1]), "")
            if world and tag and not ci_eq(tag, world):
                continue
            groups.append((f"Session {int(m[1])} battle maps", d))
        else:
            groups.append((f"{_title(d.name).title()} battle maps", d))
    out = [{"title": t, "items": map_items(root, d)} for t, d in groups]
    return [g for g in out if g["items"]]


def lists(root: Path, world: str) -> dict:
    return {
        "world": world,
        "sessions": sessions(root, world),
        "mysteries": mysteries(root, world),
        "reputation": latest_reputation(root, world),
        "maps": maps(root, world),
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--world", default="", help="campaign tag; empty for every world")
    ap.add_argument("--root", default=str(ROOT), help="repo root")
    args = ap.parse_args()
    root = Path(args.root).resolve()
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(lists(root, args.world.strip().lower()), ensure_ascii=False))


if __name__ == "__main__":
    main()
