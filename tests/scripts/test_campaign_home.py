import importlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
ch = importlib.import_module("campaign-home")


def _write(root: Path, rel: str, text: str) -> None:
    p = root / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8")


def _played(root: Path, n: int, world: str, recap: str = "") -> None:
    name = f"Session {n}"
    _write(
        root,
        f"historian/sessions/{name}/{name}.md",
        f'---\nname: "{name}"\ncampaign: {world}\nsession_number: {n}\nstate: completed\n'
        f'played_date: 2026-11-{n:02d}\nrecap: "{recap}"\ncliffhanger: "Then # the door"\n---\n',
    )


def test_last_session_is_highest_of_world(tmp_path):
    _played(tmp_path, 3, "strahd")
    _played(tmp_path, 4, "homebrew", recap='They said \\"no\\" #twice')
    _played(tmp_path, 5, "strahd")
    last = ch.last_session(tmp_path, "homebrew")
    assert last["number"] == 4
    assert last["recap"] == 'They said "no" #twice'
    assert last["cliffhanger"] == "Then # the door"
    assert last["path"] == "historian/sessions/Session 4/Session 4.md"
    assert ch.last_session(tmp_path, "")["number"] == 5
    assert ch.last_session(tmp_path, "other") is None


def test_next_sessions_planned_only_soonest_first(tmp_path):
    for n, date, state, world in [
        (7, "2026-12-09", "planned", "homebrew"),
        (6, "2026-12-02", "planned", "homebrew"),
        (8, "2026-12-01", "draft", "homebrew"),
        (9, "2026-12-01", "planned", "strahd"),
    ]:
        name = f"Session {n}"
        _write(
            tmp_path,
            f"scheduler/sessions/{name}/{name}.md",
            f'---\nname: "{name}"\ncampaign: {world}\nsession_number: {n}\n'
            f"state: {state}\nplanned_date: {date}\n---\n",
        )
        _write(tmp_path, f"scheduler/sessions/{name}/_flow.md", "flow\n")
    assert [s["number"] for s in ch.next_sessions(tmp_path, "homebrew")] == [6, 7]
    assert ch.next_sessions(tmp_path, "homebrew")[0]["date"] == "2026-12-02"
    assert ch.next_sessions(tmp_path / "none", "homebrew") == []


def test_party_keeps_world_and_untagged(tmp_path):
    _write(tmp_path, "historian/characters/pcs/A.md", '---\nname: "A"\ncampaign: homebrew\n---\n')
    _write(tmp_path, "historian/characters/pcs/B.md", '---\nname: "B"\ncampaign: strahd\n---\n')
    _write(
        tmp_path,
        "historian/characters/pcs/C.md",
        '---\nname: "C"\nstate: away\nrace: Elf\nclass: Bard\nlevel: 3\n---\n',
    )
    got = ch.party(tmp_path, "homebrew")
    assert [p["name"] for p in got] == ["A", "C"]
    assert got[1] == {
        "name": "C",
        "player": "",
        "raceClass": "Elf Bard",
        "level": "3",
        "state": "away",
        "path": "historian/characters/pcs/C.md",
    }


def test_prep_groups_the_do_soon_items(tmp_path):
    _write(
        tmp_path,
        "TODO.md",
        "# TODO\n\n## Engine\n\n- x\n\n## 🔴 Do soon\n\nOrdered prose.\n\n"
        "### Ben's run — handed over 2026-11-25\n\nRead the handover first.\n\n"
        "- **71.** 🤝 **Ben + Tyler** — **Shaw's letter:** [[Shaw]]'s bridge, see [site](https://x.y): "
        "[notes](tasks/t.md)\n"
        "- **97.** 🙋 **Ben → Kellan, Paul** — ask [the three](tasks/p.md)\n\n"
        "### Rulings\n\n"
        "- **4b.** ⚪ **anyone** (FYI) — **Season vote**. the vote never happened\n"
        "- **5.** 🙋 **Jeff** — **all bold, no headline**\n"
        "- loose bullet\n\n"
        "### Empty\n\n"
        "## 🟡 Waiting\n\n- y\n",
    )
    assert ch.prep(tmp_path) == [
        {
            "title": "Ben's run",
            "items": [
                {
                    "number": "71",
                    "kind": "together",
                    "who": "Ben + Tyler",
                    "people": ["Ben", "Tyler"],
                    "note": "",
                    "title": "Shaw's letter",
                    "text": "[[Shaw]]'s bridge, see [site](https://x.y)",
                },
                {
                    "number": "97",
                    "kind": "do",
                    "who": "Ben → Kellan, Paul",
                    "people": ["Ben", "Kellan", "Paul"],
                    "note": "",
                    "title": "",
                    "text": "ask the three",
                },
            ],
        },
        {
            "title": "Rulings",
            "items": [
                {
                    "number": "4b",
                    "kind": "fyi",
                    "who": "anyone",
                    "people": [],
                    "note": "FYI",
                    "title": "Season vote",
                    "text": "the vote never happened",
                },
                {
                    "number": "5",
                    "kind": "do",
                    "who": "Jeff",
                    "people": ["Jeff"],
                    "note": "",
                    "title": "",
                    "text": "**all bold, no headline**",
                },
                {
                    "number": "",
                    "kind": "",
                    "who": "",
                    "people": [],
                    "note": "",
                    "title": "",
                    "text": "loose bullet",
                },
            ],
        },
    ]
    assert ch.prep(tmp_path / "none") == []


def test_main_prints_json(tmp_path, monkeypatch, capsys):
    _played(tmp_path, 1, "homebrew")
    monkeypatch.setattr(sys, "argv", ["x", "--world", "homebrew", "--root", str(tmp_path)])
    ch.main()
    out = json.loads(capsys.readouterr().out)
    assert out["world"] == "homebrew"
    assert out["last"]["number"] == 1
    assert out["next"] == [] and out["party"] == [] and out["prep"] == []
