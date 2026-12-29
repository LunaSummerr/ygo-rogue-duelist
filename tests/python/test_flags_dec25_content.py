"""Review Dec 25 (content): Wind Plume's own picture and Kisara's Tier 1 Fusion substitute."""

import json
from pathlib import Path

import campaign
import content

ROOT = Path(__file__).resolve().parents[2]


def _custom_art():
    return json.loads(
        (ROOT / "assets/data/relic-custom-art.json").read_text(encoding="utf8")
    )


def test_wind_plume_shows_a_card_no_other_relic_shows():
    # It showed the same Harpie's Feather Duster as Harpie Feather (OGMagikarps, Discord).
    assert "wing" not in _custom_art()
    art = content.ART_INFO["wing"]["art"]
    assert art == "Follow Wind"
    assert [key for key, info in content.ART_INFO.items() if info["art"] == art] == [
        "wing"
    ]
    crop = ROOT / f"assets/img/relics/{campaign.BY_NAME[art]['id']}.jpg"
    assert crop.is_file()


def test_kisara_tier_1_uses_the_light_fusion_substitute():
    # Her only Fusion Monster is Blue-Eyes Ultimate Dragon (LIGHT), which The Dark - Hex-Sealed Fusion cannot Special
    # Summon with its own effect (TricMagic, Discord).
    cards = (ROOT / "assets/data/decks/blue-eyes-kisara-tier-1.ydk").read_text().split()
    count = lambda name: cards.count(str(campaign.BY_NAME[name]["id"]))
    assert count("The Light - Hex-Sealed Fusion") == 3
    assert count("The Dark - Hex-Sealed Fusion") == 0
