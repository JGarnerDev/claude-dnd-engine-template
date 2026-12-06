#!/usr/bin/env python3
"""timeline-data.py -- extract the timeline data blob the home-page charts draw.
consumers: app/pages/home/campaign-data-plugin.ts (`npm --prefix app run app`)

Reads entity frontmatter (events, sessions, acts, chronicle beats) and prints,
on one line, the JSON shape app/components/charts/ consumes:
  { calendar:{epochLabel,months:[{name,days}]}, events:[...], spans:[...] }

Secret events are dropped entirely by default (player-safe); with --full they
are emitted carrying `secret: true` (only the DM viewpoint shows them). Every
beat with a known_by also carries `knownBy`, which drives the chart's "Known by"
viewpoint filter -- pick a character to scope the chart to what they know.

--players is stricter still, for the static player site (app/pages/players-site,
checked by scripts/player-site-check.py):
only what the party lived or learned. It keeps played sessions and historian/ events
the party knows (awareness widely-known or party, or a PC or "The Party" in
known_by or participants); it drops data/ events, scheduler/ spans, chronicle beats, every `source`
path and `keywords` (participants can name a hidden culprit) and draft campaigns,
and narrows `knownBy` to the party.

Usage: python scripts/timeline-data.py [--full | --players] [--root <repo root>]
"""

import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib.common import (  # noqa: E402
    ROOT,
    campaign_calendar_path,
    ci_eq,
    digits_int,
    get_calendar,
    get_frontmatter,
    split_date,
)

# The views the extractor serves: "dm" (--full), "safe" (default) and "players".
VIEWS = ("dm", "safe", "players")

# Awareness values the party is sure to know, for the players view.
PARTY_AWARENESS = ("widely-known", "party")
PARTY_NAME = "The Party"


def party_names(root: Path) -> set:
    """The names that count as the party in known_by: every PC file's name, plus
    "The Party". Lowercased, since known_by casing varies."""
    names = {PARTY_NAME.lower()}
    pcs = root / "historian" / "characters" / "pcs"
    if pcs.exists():
        names |= {f.stem.lower() for f in pcs.glob("*.md")}
    return names


def party_knows(fm, party: set) -> bool:
    """True when the party knows this event: it's common or party knowledge, or a
    party member is in its known_by or took part in it."""
    if any(ci_eq(fm.get("awareness"), a) for a in PARTY_AWARENESS):
        return True
    names = (fm.get("_list_known_by") or []) + (fm.get("_list_participants") or [])
    return any(str(v).lower() in party for v in names if v)


def is_secret(fm) -> bool:
    return ci_eq(fm.get("state"), "secret") or ci_eq(fm.get("awareness"), "secret")


def dedupe_ci(items: list) -> list:
    """Order-preserving case-insensitive dedup, keeping first-seen casing.
    Mirror of PowerShell Select-Object -Unique (which folds case)."""
    seen = set()
    out = []
    for it in items:
        key = it.lower()
        if key not in seen:
            seen.add(key)
            out.append(it)
    return out


def get_beat_sort(s: str) -> int:
    """Unclamped chronological sort key for the JSON array. (common.py's
    get_date_sort_key clamps day<=28 for date safety, which ties days 29-31.
    render.js re-sorts by true day index, so this is purely for a tidy JSON order.)"""
    p = split_date(s)
    y = int(p[0])
    m = int(p[1]) if len(p) >= 2 else 0
    d = int(p[2]) if len(p) >= 3 else 0
    return y * 10000 + m * 100 + d


def get_rel_source(full_path: Path, root: Path) -> str:
    """Path to a source .md, relative to the output dir (historian/timeline/).
    The click-to-open handler resolves it against the artifact's own URL."""
    rel = full_path.resolve().relative_to(root).as_posix()
    return f"../../{rel}"


def get_keywords(fm) -> list:
    """Related-entity names for search: union of relates_to + participants
    (already unwrapped from [[wikilinks]] and alias-stripped). Lets a beat be
    found by a name not in its label."""
    names = []
    for k in ("_list_relates_to", "_list_participants"):
        for v in fm.get(k, []) or []:
            if v:
                names.append(v)
    return dedupe_ci(names)


def add_weight(obj: dict, fm) -> None:
    """importance -> render weight flags (major bolds + enlarges, minor dims)."""
    imp = fm.get("importance")
    if (
        ci_eq(imp, "major")
        or ci_eq(fm.get("state"), "ancient")
        or ci_eq(fm.get("state"), "legendary")
    ):
        obj["major"] = True
    elif ci_eq(imp, "minor"):
        obj["minor"] = True


def _unwrap_wikilink(s: str) -> str:
    return re.sub(r"\[\[|\]\]", "", s).strip()


def add_campaign(obj: dict, fm) -> None:
    """campaign tag -> beat (slug). Wikilink-wrapped values ([[Name]]) are unwrapped;
    agnostic beats (no campaign field) carry none, so the app's campaign selector
    shows them under every campaign."""
    c = fm.get("campaign")
    if c:
        obj["campaign"] = _unwrap_wikilink(c)


# Sub-day placement -> beat. `daypart` (dawn|morning|midday|afternoon|evening|
# night|late) and `order` (intra-day sequence int) spread coincident-day beats so
# they don't stack on one x; render's applySubDayOffsets (axis.ts) consumes them.
# Both optional; absent => beat sits at day start (current behavior).
def add_sub_day(obj: dict, fm) -> None:
    daypart = fm.get("daypart")
    if daypart and str(daypart).strip():
        obj["daypart"] = str(daypart).strip()
    order = fm.get("order")
    if order is not None and str(order).strip():
        try:
            obj["order"] = int(str(order).strip())
        except ValueError:
            pass


def calendar_json(cal):
    """A Calendar as the app's JSON shape, or None when it has no months (the app
    then falls back to its default; an empty months list would divide by zero)."""
    if not cal.months:
        return None
    return {
        "epochLabel": cal.year_suffix if cal.year_suffix else "",
        "months": [{"name": n, "days": d} for n, d in cal.months],
    }


def get_campaigns(root: Path, *, players: bool = False) -> list:
    """Known campaigns (type:campaign under scheduler/ + historian/), for the app's
    campaign selector. Each carries slug, display label, and whether it's active,
    plus its own calendar when meta/calendar-<slug>.md exists (else the app uses the
    shared top-level calendar). The app draws one ruler row per world in its own
    calendar, synced to the party's lived time. `players` drops draft campaigns,
    whose names the table hasn't heard yet."""
    out = []
    for sub in ("scheduler/campaign", "historian/campaign"):
        dir_path = root / sub
        if not dir_path.exists():
            continue
        for f in sorted(dir_path.rglob("*.md")):
            fm = get_frontmatter(f)
            if not ci_eq(fm.get("type"), "campaign"):
                continue
            if players and ci_eq(fm.get("state"), "draft"):
                continue
            slug = _unwrap_wikilink(fm["campaign"]) if fm.get("campaign") else ""
            active = ci_eq(str(fm.get("active", "")).strip(), "true") or ci_eq(
                fm.get("state"), "active"
            )
            entry = {"slug": slug, "label": fm.get("name"), "active": active}
            if slug and campaign_calendar_path(root, slug).exists():
                entry["calendar"] = calendar_json(get_calendar(root, slug))
            out.append(entry)
    return out


class _NameTypeCache:
    """Lazy name -> {type, subtype} map across the three graph layers, so the event
    auto-fan can tell a participant faction from an NPC. Built once and cached."""

    def __init__(self, root: Path):
        self.root = root
        self._map = None

    def get(self) -> dict:
        if self._map is not None:
            return self._map
        m = {}
        for layer in ("data", "historian", "scheduler"):
            dir_path = self.root / layer
            if not dir_path.exists():
                continue
            for f in sorted(dir_path.rglob("*.md")):
                fm = get_frontmatter(f)
                n, t = fm.get("name"), fm.get("type")
                if n and t and n not in m:
                    m[n] = {"type": t, "subtype": fm.get("subtype")}
        self._map = m
        return m


def get_lane_category(info) -> str:
    """Lane category for an auto-fanned participant: factions -> faction; characters
    split by subtype. Returns None for types that don't get their own lane."""
    if not info:
        return None
    if ci_eq(info["type"], "faction"):
        return "faction"
    if ci_eq(info["type"], "character"):
        sub = info.get("subtype")
        if ci_eq(sub, "npc"):
            return "npc"
        if ci_eq(sub, "antagonist"):
            return "antagonist"
        return "character"
    return None


def resolve_event_tracks(fm, name_types: _NameTypeCache) -> list:
    """Resolve the lane(s) a world event plots on (meta/events.md "Track conventions"):
    explicit track: wins; else auto-fan onto member lanes from participants/relates_to;
    else fall back to the campaign-prefixed world lane."""
    if fm.get("track"):
        return [fm["track"]]
    name_map = name_types.get()
    tracks = []
    for k in ("_list_participants", "_list_relates_to"):
        for name in fm.get(k, []) or []:
            if not name:
                continue
            cat = get_lane_category(name_map.get(name))
            if cat:
                tracks.append(f"{cat}:{name}")
    uniq = dedupe_ci(tracks)
    if uniq:
        return uniq
    campaign = fm.get("campaign") or ""
    return [f"world:{campaign}"] if campaign else ["world"]


def collect_event_beats(root: Path, *, view: str, name_types: _NameTypeCache, party: set) -> list:
    """World events: type:event with a timeline_date. `party` is used by the
    players view only (party_names)."""
    full = view == "dm"
    players = view == "players"
    out = []
    subs = ("historian/events",) if players else ("data/events", "historian/events")
    for sub in subs:
        dir_path = root / sub
        if not dir_path.exists():
            continue
        for f in sorted(dir_path.rglob("*.md")):
            fm = get_frontmatter(f)
            if not ci_eq(fm.get("type"), "event"):
                continue
            if not fm.get("timeline_date"):
                continue
            secret = is_secret(fm)
            if secret and not full:
                continue
            # Canon-pending (exists:false): out-of-world "not yet ratified". Dropped
            # from player-safe exports; under --full it rides as a `draft` beat.
            draft = ci_eq(str(fm.get("exists", "")).strip(), "false")
            if draft and not full:
                continue
            if players and not party_knows(fm, party):
                continue
            kb = [v for v in (fm.get("_list_known_by") or []) if v]
            if players:
                kb = [v for v in kb if str(v).lower() in party]
            kw = [] if players else get_keywords(fm)
            for track in resolve_event_tracks(fm, name_types):
                beat = {
                    "date": fm["timeline_date"],
                    "label": fm.get("name"),
                    "track": track,
                    "source": get_rel_source(f, root),
                }
                if secret:
                    beat["secret"] = True
                if draft:
                    beat["draft"] = True
                if kb:
                    beat["knownBy"] = list(kb)
                add_weight(beat, fm)
                add_campaign(beat, fm)
                add_sub_day(beat, fm)
                if kw:
                    beat["keywords"] = list(kw)
                out.append({"beat": beat, "sort": get_beat_sort(beat["date"])})
    return out


def collect_session_beats(root: Path) -> tuple:
    """Party sessions: in_world_end_date, falling back to played/planned_date.
    Returns (beats, fallback_count).

    The real-world fallback is only for a repo with no in-world session dates at
    all (a fresh template). Once any campaign has one, mixing real-world dates in
    would stretch the axis from year ~700 to 2026 and crush every beat (the
    Campaign view spans every campaign at once). So a session missing
    in_world_end_date inherits the previous session's in-world date from its own
    campaign (by session_number); in a campaign with no in-world dates yet (a new
    season whose world has no calendar) it is placed one day after the previous
    in-world session of any campaign -- the party's last dated moment. Both are
    reported on stderr for backfill."""
    out = []
    fallback = 0
    dir_path = root / "historian" / "sessions"
    if not dir_path.exists():
        return out, fallback
    rows = []
    for f in sorted(dir_path.rglob("*.md")):
        fm = get_frontmatter(f)
        if ci_eq(fm.get("type"), "session"):
            rows.append((digits_int(fm.get("session_number"), default=0), f, fm))
    rows.sort(key=lambda r: r[0])
    in_world_campaigns = {
        _unwrap_wikilink(fm.get("campaign") or "")
        for _, _, fm in rows
        if fm.get("in_world_end_date")
    }
    cal = get_calendar(root) if in_world_campaigns else None
    last_in_world = {}  # campaign slug -> last seen in_world_end_date
    last_any = None  # last in-world date of any campaign (placed sessions included)
    carried = []
    placed = []
    for num, f, fm in rows:
        camp = _unwrap_wikilink(fm.get("campaign") or "")
        date = fm.get("in_world_end_date")
        if date:
            last_in_world[camp] = date
            last_any = date
        elif camp in in_world_campaigns:
            date = last_in_world.get(camp)
            if date:
                carried.append(f"S{num}" if num else fm.get("name"))
        elif in_world_campaigns:
            if last_any:
                date = _next_day(last_any, cal)
                last_any = date
                placed.append(f"S{num}" if num else fm.get("name"))
        else:
            date = fm.get("played_date") or fm.get("planned_date")
            if date:
                fallback += 1
        if not date:
            continue
        beat = {
            "date": date,
            "label": f"S{num} {fm.get('name')}" if num else fm.get("name"),
            "track": "party",
            "session": True,
            "source": get_rel_source(f, root),
        }
        if num:
            beat["sessionNumber"] = (
                num  # play order: the app syncs the worlds' calendars at each swap
            )
        add_weight(beat, fm)
        add_campaign(beat, fm)
        kw = get_keywords(fm)
        if kw:
            beat["keywords"] = list(kw)
        out.append({"beat": beat, "sort": get_beat_sort(date)})
    if carried:
        sys.stderr.write(
            f"timeline-data: no in_world_end_date on {', '.join(carried)} -- placed at the "
            f"previous session's in-world date. Backfill the field (written by /recap).\n"
        )
    if placed:
        sys.stderr.write(
            f"timeline-data: no in-world dates in the campaign of {', '.join(placed)} -- "
            f"placed one day after the previous dated session (a placeholder, not canon).\n"
        )
    return out, fallback


def _next_day(date: str, cal) -> str:
    """The calendar day after a YYYY-MM-DD date (rolls month/year on the campaign
    calendar). A year- or month-precision date is returned unchanged."""
    p = split_date(date)
    if len(p) < 3 or not cal or not cal.months:
        return date
    y, m, d = int(p[0]), int(p[1]), int(p[2]) + 1
    if d > cal.months[min(m, len(cal.months)) - 1][1]:
        d, m = 1, m + 1
        if m > len(cal.months):
            m, y = 1, y + 1
    return f"{y:04d}-{m:02d}-{d:02d}"


def collect_chronicle_beats(root: Path) -> list:
    """Chronicle beats: a `chronicle:` list of 'category | member | date | label | flags'
    embedded in an entity. Track = 'category:member'. Scoped to historian/scheduler."""
    out = []
    for layer in ("historian", "scheduler"):
        dir_path = root / layer
        if not dir_path.exists():
            continue
        for f in sorted(dir_path.rglob("*.md")):
            fm = get_frontmatter(f)
            rows = fm.get("_list_chronicle")
            if not rows:
                continue
            for row in rows:
                p = [c.strip() for c in row.split("|")]
                if len(p) < 4:
                    continue
                category, member, date, label = p[0], p[1], p[2], p[3]
                flags = p[4] if len(p) >= 5 else ""
                if not date:
                    continue
                beat = {
                    "date": date,
                    "label": label,
                    "track": f"{category}:{member}" if member else category,
                    "source": get_rel_source(f, root),
                }
                if re.search(r"\bmajor\b", flags, re.IGNORECASE):
                    beat["major"] = True
                elif re.search(r"\bminor\b", flags, re.IGNORECASE):
                    beat["minor"] = True
                # Sub-day placement rides in the flags field: `daypart=evening order=3`.
                m_dp = re.search(r"\bdaypart=(\w+)", flags, re.IGNORECASE)
                if m_dp:
                    beat["daypart"] = m_dp.group(1)
                m_or = re.search(r"\border=(\d+)", flags, re.IGNORECASE)
                if m_or:
                    beat["order"] = int(m_or.group(1))
                add_campaign(beat, fm)
                out.append({"beat": beat, "sort": get_beat_sort(date)})
    return out


def collect_spans(root: Path, *, view: str) -> list:
    """Acts/missions: span bars (timeline_start..timeline_end). render.js ignores
    `spans` until the M4 multi-track tree lands. The players view skips scheduler/
    (planned acts)."""
    full = view == "dm"
    out = []
    subs = ("historian/acts", "historian/missions")
    if view != "players":
        subs += ("scheduler/acts",)
    for sub in subs:
        dir_path = root / sub
        if not dir_path.exists():
            continue
        for f in sorted(dir_path.rglob("*.md")):
            fm = get_frontmatter(f)
            if not fm.get("timeline_start"):
                continue
            if is_secret(fm) and not full:
                continue
            span = {
                "start": fm["timeline_start"],
                "end": fm.get("timeline_end") or fm["timeline_start"],
                "label": fm.get("name"),
                "track": fm.get("track") or "party",
                "source": get_rel_source(f, root),
            }
            add_campaign(span, fm)
            out.append(span)
    return out


def player_safe(beat: dict) -> dict:
    """A beat or span stripped for the players view: no file path, no keywords."""
    return {k: v for k, v in beat.items() if k not in ("source", "keywords")}


def build_data(root: Path, *, view: str) -> tuple:
    """Assemble the data blob for one of VIEWS. Returns (data_dict, event_count,
    span_count, fallback_count)."""
    if view not in VIEWS:
        raise ValueError(f"unknown view {view!r}; expected one of {', '.join(VIEWS)}")
    players = view == "players"
    name_types = _NameTypeCache(root)
    session_beats, fallback = collect_session_beats(root)
    event_rows = (
        collect_event_beats(root, view=view, name_types=name_types, party=party_names(root))
        + session_beats
        + ([] if players else collect_chronicle_beats(root))
    )
    event_rows.sort(key=lambda r: r["sort"])
    events = [r["beat"] for r in event_rows]
    spans = collect_spans(root, view=view)
    if players:
        events = [player_safe(b) for b in events]
        spans = [player_safe(s) for s in spans]

    # Null when there's no usable calendar -- render.js then uses DEFAULT_CALENDAR.
    # An empty months array would break its day-index math (divide by zero).
    cal_json = None
    if (root / "meta" / "calendar.md").exists() or (
        root / "meta" / "calendar-template.md"
    ).exists():
        cal_json = calendar_json(get_calendar(root))

    data = {
        "calendar": cal_json,
        "campaigns": get_campaigns(root, players=players),
        "events": events,
        "spans": spans,
    }
    return data, len(events), len(spans), fallback


def main() -> None:
    parser = argparse.ArgumentParser(description="Print the timeline data blob as JSON.")
    view = parser.add_mutually_exclusive_group()
    view.add_argument(
        "--full", action="store_true", help="include secret + canon-pending beats (DM viewpoint)"
    )
    view.add_argument(
        "--players",
        action="store_true",
        help="only what the party lived or knows, no file paths (the static player site)",
    )
    parser.add_argument("--root", default=str(ROOT), help="repo root")
    args = parser.parse_args()

    chosen = "dm" if args.full else "players" if args.players else "safe"
    data, _, _, _ = build_data(Path(args.root).resolve(), view=chosen)
    print(json.dumps(data, separators=(",", ":"), ensure_ascii=False))


if __name__ == "__main__":
    main()
