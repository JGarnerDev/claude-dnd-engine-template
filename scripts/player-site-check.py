"""Check a built player site for DM material before it is published.

# consumers: app/package.json (build:players), tasks/player-site.md -- update these if usage, flags, or output format change.

The player site (app/pages/players-site) is built from the extractor's players
view. This scans every text file of the build for:

- each beat the DM view has and the players view drops (secrets, drafts, events
  the party doesn't know, data/ events, chronicle beats, planned acts), by label;
- DM-only plumbing: the dev server's endpoints (/__session, /__entity, /__home),
  /@fs/ file URLs, the entity index, and scheduler/ paths.

Shown labels are cut out of the text first, so a hidden beat named like a shown
one ("Escape From Death House" inside "S10 Session 10 Escape From Death House")
doesn't hit. A hit prints the file and what was found, and the exit code is 1. A
label can still hit by coincidence (a common word); read the hit before publishing.

# Usage: uv run scripts/player-site-check.py [--dist <build dir>] [--root <repo root>]
"""

import argparse
import importlib
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
timeline = importlib.import_module("timeline-data")

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DIST = ROOT / "app" / "dist" / "player-site"

TEXT_SUFFIXES = (".html", ".js", ".css", ".json", ".txt", ".map", ".svg")

# Strings only DM pages carry.
DM_PLUMBING = ("/__session", "/__entity", "/__home", "/@fs/", "virtual:entity-index", "scheduler/")

# Labels shorter than this are too likely to match code by chance.
MIN_LABEL_CHARS = 5


def _labels(data: dict) -> set[str]:
    return {b["label"] for b in data["events"] + data["spans"] if b.get("label")}


def view_labels(root: Path) -> tuple[set[str], set[str]]:
    """(hidden, shown): labels the DM view has and the players view drops (long
    enough to search for), and labels the players view shows."""
    dm, _, _, _ = timeline.build_data(root, view="dm")
    players, _, _, _ = timeline.build_data(root, view="players")
    shown = _labels(players)
    hidden = {lab for lab in _labels(dm) - shown if len(lab) >= MIN_LABEL_CHARS}
    return hidden, shown


def build_texts(dist: Path) -> dict[Path, str]:
    """Every text file of the build, backslash escapes removed so a label escaped
    inside a JS string still matches."""
    if not (dist / "index.html").is_file():
        raise SystemExit(f"no build at {dist} (index.html missing); run the build first")
    return {
        f: f.read_text(encoding="utf-8", errors="replace").replace("\\", "")
        for f in sorted(dist.rglob("*"))
        if f.is_file() and f.suffix in TEXT_SUFFIXES
    }


def _without(text: str, shown: set[str]) -> str:
    """The text with every shown label cut out, longest first."""
    for lab in sorted(shown, key=len, reverse=True):
        text = text.replace(lab, "")
    return text


def find_leaks(
    texts: dict[Path, str], *, hidden: set[str], shown: set[str]
) -> list[tuple[Path, str]]:
    """(file, what) for every DM string found in the build outside a shown label."""
    needles = [(s, s) for s in DM_PLUMBING] + [(lab, f"hidden beat {lab!r}") for lab in hidden]
    leaks = []
    for f, text in texts.items():
        rest = _without(text, shown)
        leaks += [(f, what) for needle, what in needles if needle in rest]
    return leaks


def main() -> None:
    parser = argparse.ArgumentParser(description="Check the built player site for DM material.")
    parser.add_argument("--dist", default=str(DEFAULT_DIST), help="the built site")
    parser.add_argument("--root", default=str(ROOT), help="repo root")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    dist = Path(args.dist).resolve()
    texts = build_texts(dist)
    hidden, shown = view_labels(root)
    leaks = find_leaks(texts, hidden=hidden, shown=shown)
    for f, what in leaks:
        print(f"LEAK {f.relative_to(dist).as_posix()}: {what}")
    if leaks:
        print(f"{len(leaks)} leak(s) in {dist}; do not publish.")
        sys.exit(1)
    print(f"OK: {len(texts)} file(s) clean of {len(hidden)} hidden beat(s) and DM plumbing.")


if __name__ == "__main__":
    main()
