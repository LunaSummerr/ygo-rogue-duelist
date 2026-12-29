"""Discord and flag fixes of 2026-12-28: shadow relics back in Free Duel, no Fusion Spells picked for a deck without Fusion
Monsters, and randomized cards used from the hand that say they are discarded.
"""

import campaign as g
import campaign_expansion  # noqa: F401  (adds the run rules to campaign)
import draft_relics
import mod_hooks
import randomizer
import sandbox

POLYMERIZATION = 24094653
FUSION_SAGE = 26902560
FLAME_SWORDSMAN = 45231177
DISCARD = "discard_self_hand"


def test_free_duel_offers_shadow_relics_and_draft_does_not():
    free = sandbox.relics()
    keys = {relic["id"] if isinstance(relic, dict) else relic for relic in free}
    assert any(key.startswith("cursed_") for key in keys)
    assert not any(key.startswith("cursed_") for key in draft_relics.eligible())


def pool_run(extra):
    """A run whose pool is 45 monsters, two Fusion Spells and `extra`, with `extra` in the Deck."""
    run = g.new_run(0)
    monsters = [
        card["id"]
        for card in g.CARDS
        if g.normal_starter(card["id"]) and card["level"] <= 4
    ][:45]
    run["guaranteed"] = []
    run["pool"] = extra + [POLYMERIZATION, FUSION_SAGE] + monsters
    run["selected"] = list(range(len(extra)))
    return run


def order(run):
    chosen = run["selected"]
    options = [i for i in range(len(run["pool"])) if i not in chosen]
    return [run["pool"][i] for i in g.auto_order(run, chosen, options)]


def test_fusion_spells_come_last_without_a_fusion_monster():
    assert set(order(pool_run([]))[-2:]) == {POLYMERIZATION, FUSION_SAGE}
    assert order(pool_run([FLAME_SWORDSMAN]))[-1] not in (POLYMERIZATION, FUSION_SAGE)


def test_every_effect_used_by_discarding_the_card_needs_the_discard():
    from_hand = {
        key
        for key, act in randomizer.ACTS.items()
        if act.get("hand") and not randomizer.SUMMONS_SELF.search(act["text"])
    }
    assert from_hand
    for key in from_hand:
        assert DISCARD in randomizer.ACTS[key].get("needs", ()), key


def test_a_mod_fusion_can_ask_for_a_divine_material():
    materials = [{"k": "attr", "v": "DIVINE"}, {"k": "attr", "v": "DARK"}]
    card = {"type": "Fusion Monster", "materials": materials}
    spec = {"frame": "fusion"}
    assert mod_hooks.summon_spec(card, spec, g, randomizer) is None
    assert spec["materials"][0] == {
        "k": "attr",
        "v": mod_hooks.ATTRIBUTE_DIVINE,
        "text": "1 DIVINE monster",
    }
