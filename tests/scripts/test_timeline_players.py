"""The players view of timeline-data.py: only what the party lived or knows, with no
file paths or participant names, so the static player site never carries DM material."""

import importlib
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
td = importlib.import_module("timeline-data")


def _write(root: Path, rel: str, text: str) -> None:
    p = root / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8")


def _event(root: Path, name: str, *, layer: str = "historian", extra: str = "") -> None:
    _write(
        root,
        f"{layer}/events/{name}.md",
        f'---\nname: "{name}"\ntype: event\ncampaign: strahd\ntimeline_date: 0735-03-02\n'
        f'participants:\n  - "[[Hidden Culprit]]"\n{extra}---\n',
    )


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    _write(
        tmp_path,
        "meta/calendar.md",
        '---\nmonths:\n  - "First: 30"\n  - "Second: 30"\n  - "Third: 30"\n---\n',
    )
    _write(tmp_path, "historian/characters/pcs/Dip.md", '---\nname: "Dip"\n---\n')
    _write(
        tmp_path,
        "historian/sessions/Session 1/Session 1.md",
        '---\nname: "Arrival"\ntype: session\ncampaign: strahd\nsession_number: 1\n'
        "state: completed\nin_world_end_date: 0735-03-01\n"
        'participants:\n  - "[[Hidden Culprit]]"\n---\n',
    )
    _event(tmp_path, "Common Knowledge", extra="awareness: widely-known\n")
    _event(tmp_path, "Party Saw It", extra="awareness: party\n")
    _event(
        tmp_path,
        "Dip Heard",
        extra='awareness: local\nknown_by:\n  - "[[Dip]]"\n  - "[[Ismark]]"\n',
    )
    _event(tmp_path, "Far Away Rumour", extra="awareness: regional\n")
    _write(
        tmp_path,
        "historian/events/We Were There.md",
        '---\nname: "We Were There"\ntype: event\ncampaign: strahd\ntimeline_date: 0735-03-03\n'
        'awareness: regional\nparticipants:\n  - "[[Dip]] (fought)"\n---\n',
    )
    _event(tmp_path, "Secret We Joined", extra='awareness: secret\nknown_by:\n  - "[[Dip]]"\n')
    _event(tmp_path, "The Plot", extra="awareness: secret\n")
    _event(tmp_path, "Not Yet Canon", extra="awareness: party\nexists: false\n")
    _event(tmp_path, "Module Canon", layer="data", extra="awareness: widely-known\n")
    _write(
        tmp_path,
        "scheduler/acts/Act 9.md",
        '---\nname: "Act 9"\ntimeline_start: 0736-01-01\n---\n',
    )
    _write(
        tmp_path,
        "historian/acts/Act 1.md",
        '---\nname: "Act 1"\ntimeline_start: 0735-03-01\n---\n',
    )
    _write(
        tmp_path,
        "scheduler/campaign/Barovia.md",
        '---\nname: "Barovia"\ntype: campaign\ncampaign: strahd\nstate: on-hiatus\n---\n',
    )
    _write(
        tmp_path,
        "scheduler/campaign/Next Big Thing.md",
        '---\nname: "Next Big Thing"\ntype: campaign\ncampaign: homebrew\nstate: draft\n---\n',
    )
    return tmp_path


def _labels(data: dict) -> set:
    return {b["label"] for b in data["events"]}


def test_players_view_keeps_only_what_the_party_lived_or_knows(repo):
    data, _, _, _ = td.build_data(repo, view="players")
    assert _labels(data) == {
        "S1 Arrival",
        "Common Knowledge",
        "Party Saw It",
        "Dip Heard",
        "We Were There",
    }
    assert [s["label"] for s in data["spans"]] == ["Act 1"]


def test_players_view_carries_no_paths_keywords_or_npc_knowers(repo):
    data, _, _, _ = td.build_data(repo, view="players")
    text = json.dumps(data)
    assert "source" not in text
    assert "keywords" not in text
    assert "Hidden Culprit" not in text
    assert "Ismark" not in text
    dip = next(b for b in data["events"] if b["label"] == "Dip Heard")
    assert dip["knownBy"] == ["Dip"]


def test_players_view_hides_draft_campaigns(repo):
    players, _, _, _ = td.build_data(repo, view="players")
    dm, _, _, _ = td.build_data(repo, view="dm")
    assert [c["label"] for c in players["campaigns"]] == ["Barovia"]
    assert {c["label"] for c in dm["campaigns"]} == {"Barovia", "Next Big Thing"}


def test_dm_and_safe_views_are_unchanged(repo):
    safe, _, _, _ = td.build_data(repo, view="safe")
    dm, _, _, _ = td.build_data(repo, view="dm")
    assert "Far Away Rumour" in _labels(safe)
    assert "Module Canon" in _labels(safe)
    assert "The Plot" not in _labels(safe)
    assert {"The Plot", "Not Yet Canon"} <= _labels(dm)
    assert {s["label"] for s in dm["spans"]} == {"Act 1", "Act 9"}


def test_unknown_view_is_rejected(repo):
    with pytest.raises(ValueError, match="unknown view"):
        td.build_data(repo, view="everyone")
