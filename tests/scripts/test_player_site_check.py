"""player-site-check.py: a built player site with a hidden beat or DM plumbing fails."""

import importlib
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
check = importlib.import_module("player-site-check")


def _dist(tmp_path: Path, js: str) -> Path:
    (tmp_path / "assets").mkdir(exist_ok=True)
    (tmp_path / "index.html").write_text("<div id=app></div>", encoding="utf-8")
    (tmp_path / "assets" / "index.js").write_text(js, encoding="utf-8")
    return tmp_path


def _leaks(tmp_path: Path, js: str, *, hidden: set[str], shown: set[str]) -> list[str]:
    texts = check.build_texts(_dist(tmp_path, js))
    return [what for _, what in check.find_leaks(texts, hidden=hidden, shown=shown)]


def test_clean_build_has_no_leaks(tmp_path):
    js = 'const d={label:"S1 Arrival"};'
    assert _leaks(tmp_path, js, hidden={"The Duke's Plot"}, shown={"S1 Arrival"}) == []


def test_hidden_label_is_found_even_when_escaped(tmp_path):
    js = "const d={label:'The Duke\\'s Plot'};"
    leaks = _leaks(tmp_path, js, hidden={"The Duke's Plot"}, shown=set())
    assert leaks == ['hidden beat "The Duke\'s Plot"']


def test_hidden_label_inside_a_shown_label_is_not_a_leak(tmp_path):
    js = 'const d={label:"S10 Escape House"};'
    assert _leaks(tmp_path, js, hidden={"Escape House"}, shown={"S10 Escape House"}) == []


def test_hidden_label_outside_a_shown_label_still_leaks(tmp_path):
    js = 'const d={label:"S10 Escape House"};const e={label:"Escape House"};'
    leaks = _leaks(tmp_path, js, hidden={"Escape House"}, shown={"S10 Escape House"})
    assert leaks == ["hidden beat 'Escape House'"]


def test_dm_plumbing_is_found(tmp_path):
    assert _leaks(tmp_path, 'fetch("/__session?n=3")', hidden=set(), shown=set()) == ["/__session"]


def test_missing_build_is_an_error(tmp_path):
    with pytest.raises(SystemExit, match="no build"):
        check.build_texts(tmp_path)
