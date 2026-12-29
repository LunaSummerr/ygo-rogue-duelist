"""Review Dec 25 (c), Discord reports after v0.2.68: Auto-Build (item 9) and archetype relics in Copycat's Randomizer
(item 11)."""

import random

import approved_relics
import archetype_relics
import campaign as g
import campaign_expansion  # noqa: F401  (adds new_run and the run rules to campaign)
import content
import random_cards

YUGI = 0
COPYCAT = next(i for i, c in enumerate(content.CHARACTERS) if c.get("copycat"))
RANDOMIZER = 1  # Copycat's second loadout
SCORPION_RELIC = "scorpion_emblem"


def ids(*cards):
    return [g.BY_NAME[name]["id"] for name in cards]


def starters(low, high, count):
    """`count` different Level 4 or lower monsters with ATK from low to high and a small DEF."""
    found = [
        c["id"]
        for c in g.CARDS
        if g.normal_starter(c["id"])
        and low <= c["atk"] <= high
        and c["defense"] <= c["atk"]
    ]
    return found[:count]


def run_with(pool):
    run = g.new_run(YUGI)
    run.update(pool=pool, guaranteed=[], selected=[])
    return run


def test_auto_build_takes_good_spells_over_weak_monsters():
    strong, weak = starters(1700, 1900, 10), starters(100, 500, 15)
    good = ids("Heavy Storm", "Mystical Space Typhoon", "Mirror Force", "Dark Hole")
    run = run_with(weak + strong + good)
    g.auto_deck(run)
    chosen = {run["pool"][i] for i in run["selected"]}
    assert set(good) | set(strong) <= chosen


def test_auto_build_still_plays_enough_starters():
    spells = [c["id"] for c in g.CARDS if not c["data"]["type"] & g.TYPE_MONSTER][:60]
    run = run_with(spells + starters(300, 1000, 20))
    g.auto_deck(run)
    held = sum(g.normal_starter(run["pool"][i]) for i in run["selected"])
    assert held >= g.STARTER_SHARE * approved_relics.minimum(run)


def test_scorpion_emblem_adds_a_card_in_the_randomizer():
    run = g.new_run(YUGI)
    run.update(character=COPYCAT, variant=RANDOMIZER)
    other = ids("Kuriboh")[0]  # no card of the pool carries a name the relic looks for
    run["random_cards"] = dict(bundles=[[other]], cards=[])
    assert random_cards.has_pool(run) and not content.copies_deck(run)
    obtained = g.acquire_relic(run, SCORPION_RELIC, random.Random(1))
    assert len(obtained) == 1
    assert archetype_relics.matches(SCORPION_RELIC, g.BY_ID[obtained[0]])


def test_scorpion_emblem_prefers_the_randomizer_card_of_that_name():
    run = g.new_run(YUGI)
    run.update(character=COPYCAT, variant=RANDOMIZER)
    named = next(
        c["id"] for c in g.CARDS if archetype_relics.matches(SCORPION_RELIC, c)
    )
    partner = ids("Kuriboh")[0]
    run["random_cards"] = dict(bundles=[[named, partner]], cards=[])
    # The whole bundle comes along, as when the shop sells the card.
    assert g.acquire_relic(run, SCORPION_RELIC, random.Random(1)) == [named, partner]
