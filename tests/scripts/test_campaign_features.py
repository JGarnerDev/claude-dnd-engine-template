import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from lib.common import away_title, single_tag_with_feature, tags_with_feature


def _campaign(root: Path, name: str, body: str) -> None:
    p = root / "scheduler" / "campaign" / f"{name}.md"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(f"---\nname: {name}\n{body}---\n", encoding="utf-8")


def test_features_union_over_every_file_sharing_a_tag(tmp_path):
    _campaign(tmp_path, "First", "campaign: homebrew\nfeatures: [sky]\n")
    _campaign(tmp_path, "Second", "campaign: homebrew\nfeatures: [mysteries]\n")
    _campaign(tmp_path, "Elsewhere", "campaign: strahd\nengine_role: record-only\n")
    _campaign(tmp_path, "_tracker", "campaign: other\nfeatures: [sky]\n")
    assert tags_with_feature(tmp_path, "sky") == {"homebrew"}
    assert tags_with_feature(tmp_path, "mysteries") == {"homebrew"}
    assert tags_with_feature(tmp_path, "maps") == set()


def test_unknown_feature_is_rejected(tmp_path):
    with pytest.raises(ValueError, match="unknown campaign feature"):
        tags_with_feature(tmp_path, "weather")


def test_reputation_keeps_one_ledger_so_one_tag(tmp_path):
    assert single_tag_with_feature(tmp_path, "reputation") is None
    _campaign(tmp_path, "Home", "campaign: homebrew\nfeatures: [reputation]\n")
    assert single_tag_with_feature(tmp_path, "reputation") == "homebrew"
    _campaign(tmp_path, "Away", "campaign: strahd\nfeatures: [reputation]\n")
    with pytest.raises(ValueError, match="one ledger"):
        single_tag_with_feature(tmp_path, "reputation")


def test_away_title_from_the_tags_campaign_file(tmp_path):
    _campaign(tmp_path, "Away", 'campaign: strahd\naway_title: "While you were in the mists…"\n')
    _campaign(tmp_path, "Home", "campaign: homebrew\n")
    assert away_title(tmp_path, "strahd") == "While you were in the mists…"
    assert away_title(tmp_path, "homebrew") is None
