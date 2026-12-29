"""Review Dec 25 (b): run rules fixed after the Dec 25 flags and Discord (the duel rules are in tests/js/flags_dec25b_bugs.test.mjs).
- 8: Set It Up picks a card of a deck that Copycat replaces every Duel; buying it as Copycat locked the game (Discord).
- 28: Espa Roba's Power Grid loadout opened two packs with no Batteryman card besides his own Draft pack (Discord).
"""

import approved_relics as ar
import campaign as g
import campaign_expansion  # noqa: F401  (adds new_run and the run rules to campaign)
import content
import pytest
import shop_rewards

COPYCAT = next(i for i, c in enumerate(content.CHARACTERS) if c.get("copycat"))


@pytest.fixture
def run():
    r = g.new_run(0)
    r["stage"] = "shop"
    return r


def test_set_it_up_is_not_offered_to_copycat(run):
    assert ar.eligible(run, "cursed_set_it_up")
    run["character"] = COPYCAT
    assert content.copies_deck(run)
    assert not ar.eligible(run, "cursed_set_it_up")


def test_power_grid_opens_a_pack_with_batteryman_cards():
    espa = next(i for i, c in enumerate(content.CHARACTERS) if c["name"] == "Espa Roba")
    loadout = content.CHARACTERS[espa]["alternate"]
    assert loadout["name"] == "Power Grid"
    batterymen = {
        g.BY_NAME[name]["id"]
        for name in ("Batteryman AA", "Batteryman C", "Batteryman D")
    }
    supporting = loadout["starting_packs"][2:]
    shop_packs = [shop_rewards.PACK_BY_ID[p] for p in supporting]
    assert any(batterymen & set(p["common"] + p["rare"]) for p in shop_packs)
    assert not any(p.get("draft_only") for p in shop_packs)
