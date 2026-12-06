import importlib
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
cl = importlib.import_module("campaign-lists")


def _write(root: Path, rel: str, text: str | bytes) -> None:
    p = root / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(text, bytes):
        p.write_bytes(text)
    else:
        p.write_text(text, encoding="utf-8")


def _campaigns(root: Path) -> None:
    """A record-only strahd season and a homebrew world with every feature on."""
    strahd = "---\nname: Strahd\ncampaign: strahd\nengine_role: record-only\n---\n"
    home = (
        "---\nname: Home\ncampaign: homebrew\nfeatures: [sky, reputation, mysteries, maps]\n---\n"
    )
    _write(root, "scheduler/campaign/Strahd.md", strahd)
    _write(root, "scheduler/campaign/Home.md", home)


def _played(root: Path, n: int, world: str, *, folder: bool = True) -> None:
    name = f"Session {n}"
    rel = f"historian/sessions/{name}/{name}.md" if folder else f"historian/sessions/{name}.md"
    _write(
        root,
        rel,
        f'---\nname: "{name}"\ncampaign: {world}\nsession_number: {n}\nstate: completed\n'
        f'played_date: 2026-11-{n:02d}\ncliffhanger: "Door {n}"\n---\n',
    )


def _planned(root: Path, n: int, world: str) -> None:
    name = f"Session {n}"
    _write(
        root,
        f"scheduler/sessions/{name}/{name}.md",
        f'---\nname: "{name}"\ncampaign: {world}\nsession_number: {n}\nstate: planned\n'
        f"planned_date: 2026-12-{n:02d}\n---\n",
    )


def test_sessions_newest_first_planned_on_top(tmp_path):
    _played(tmp_path, 1, "strahd", folder=False)
    _played(tmp_path, 2, "homebrew")
    _played(tmp_path, 3, "homebrew")
    _planned(tmp_path, 4, "homebrew")
    rows = cl.sessions(tmp_path, "homebrew")
    assert [(s["number"], s["state"]) for s in rows] == [
        (4, "planned"),
        (3, "played"),
        (2, "played"),
    ]
    assert rows[1]["cliffhanger"] == "Door 3"
    assert [s["number"] for s in cl.sessions(tmp_path, "strahd")] == [1]
    assert len(cl.sessions(tmp_path, "")) == 4


def test_session_cards_come_from_its_folder(tmp_path):
    _played(tmp_path, 2, "homebrew")
    _write(
        tmp_path,
        "historian/sessions/Session 2/handouts/key.html",
        '<title>The Key</title><meta name="artifact-url" content="https://x/a">',
    )
    _played(tmp_path, 1, "homebrew", folder=False)
    by_n = {s["number"]: s for s in cl.sessions(tmp_path, "homebrew")}
    assert by_n[2]["cards"] == [
        {"path": "handouts/key.html", "title": "The Key", "url": "https://x/a"}
    ]
    assert by_n[1]["cards"] == []


def test_mysteries_open_and_answered_homebrew_only(tmp_path):
    _campaigns(tmp_path)
    _campaigns(tmp_path / "empty")
    _write(
        tmp_path,
        "scheduler/campaign/_mysteries.md",
        "# Mysteries\n\n## Answers\n\n### Who?\n\nThe fox.\n\n### Why?\n\nGold.\n\n"
        "## Answered\n\n### Where?\n\nAshford.\n",
    )
    m = cl.mysteries(tmp_path, "homebrew")
    assert m["open"] == [{"title": "Who?", "md": "The fox."}, {"title": "Why?", "md": "Gold."}]
    assert m["answered"] == [{"title": "Where?", "md": "Ashford."}]
    assert cl.mysteries(tmp_path, "strahd") is None
    assert cl.mysteries(tmp_path / "empty", "homebrew") == {"open": [], "answered": []}


def test_maps_pair_renders_and_follow_session_campaign(tmp_path):
    _campaigns(tmp_path)
    png = b"\x89PNG"
    _write(tmp_path, "maps/world/masters/world-names.webp", png)
    _write(tmp_path, "maps/battlemaps/ashford/ashford-vtt.png", png)
    _write(tmp_path, "maps/battlemaps/ashford/ashford-key.png", png)
    _write(tmp_path, "maps/battlemaps/ashford/ashford.txt", "layout")
    _write(tmp_path, "maps/battlemaps/session-2/cave-vtt.png", png)
    _write(tmp_path, "maps/battlemaps/session-1/crypt-vtt.png", png)
    _played(tmp_path, 1, "strahd")
    _played(tmp_path, 2, "homebrew")
    groups = {g["title"]: g["items"] for g in cl.maps(tmp_path, "homebrew")}
    assert groups["World"] == [
        {"title": "World names", "path": "maps/world/masters/world-names.webp", "key": ""}
    ]
    assert groups["Ashford battle maps"] == [
        {
            "title": "Ashford",
            "path": "maps/battlemaps/ashford/ashford-vtt.png",
            "key": "maps/battlemaps/ashford/ashford-key.png",
        }
    ]
    assert "Session 2 battle maps" in groups
    assert "Session 1 battle maps" not in groups
    assert cl.maps(tmp_path, "strahd") == []


def test_features_off_without_campaign_files(tmp_path):
    _write(
        tmp_path,
        "scheduler/campaign/_mysteries.md",
        "# Mysteries\n\n## Answers\n\n### Who?\n\nThe fox.\n",
    )
    _write(tmp_path, "maps/world/masters/world-names.webp", b"\x89PNG")
    assert cl.mysteries(tmp_path, "homebrew") is None
    assert cl.maps(tmp_path, "homebrew") == []


def test_reputation_none_without_ledger(tmp_path):
    assert cl.latest_reputation(tmp_path, "homebrew") is None
    assert cl.latest_reputation(tmp_path, "strahd") is None
