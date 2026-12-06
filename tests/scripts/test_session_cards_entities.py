"""session-cards.py --entities: the app's entity index ({root, entities}), alone."""

import importlib
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
sc = importlib.import_module("session-cards")


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def run(monkeypatch, capsys, *argv: str) -> str:
    monkeypatch.setattr(sys, "argv", ["session-cards.py", *argv])
    sc.main()
    return capsys.readouterr().out


def test_entities_prints_root_and_named_entities(tmp_path, monkeypatch, capsys):
    write(
        tmp_path / "data/locations/Castle Ravenloft.md",
        '---\nname: "Castle Ravenloft"\ntype: location\ncampaign: strahd\naliases: ["The Castle"]\n---\nBody.\n',
    )
    write(tmp_path / "data/locations/No Name.md", "---\ntype: location\n---\n")
    out = json.loads(run(monkeypatch, capsys, "--entities", "--root", str(tmp_path)))
    assert out["root"] == tmp_path.resolve().as_posix()
    assert [(e["name"], e["type"], e["campaign"], e["aliases"]) for e in out["entities"]] == [
        ("Castle Ravenloft", "location", "strahd", ["The Castle"])
    ]


def test_entities_refuses_a_session(tmp_path, monkeypatch, capsys):
    with pytest.raises(SystemExit):
        run(monkeypatch, capsys, "--entities", "--session", "9", "--root", str(tmp_path))
    assert "--entities takes no --session" in capsys.readouterr().err
