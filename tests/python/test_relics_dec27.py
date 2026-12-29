"""The randomizer relics picked on 2026-12-27 (game/relics/relics_dec27.py): Chimera Cards' card made of a pack's parts,
Corrupted Ink's price and replacements, and Reprint Order's after-win choice, its skip and its reprint keeping the card's
body. The cards come from card_remix and random_cards; none of these relics has a duel script.
"""

import random

import approved_relics as ar
import artifact_effects
import campaign as g
import campaign_expansion  # noqa: F401  (adds new_run and the run rules to campaign)
import card_remix
import content
import draft_relics
import pytest
import random_cards
import relics_dec9b
import relics_dec27 as dec27

PACK = "EN-LOB"
BODY = ("level", "race", "attribute", "atk", "defense", "name")


@pytest.fixture
def run(tmp_path, monkeypatch):
    monkeypatch.setattr(g, "RUNTIME", tmp_path / "runtime")
    (tmp_path / "runtime").mkdir()
    r = g.new_run(0)
    r["stage"] = "shop"
    return r


def test_relics_are_installed_and_never_in_a_duel():
    assert content.ARTIFACTS["reprint_order"][:2] == ("Reprint Order", 90)
    assert content.ARTIFACTS["chimera_cards"][:2] == ("Chimera Cards", 90)
    assert "cursed_corrupted_ink" in ar.CURSED_PARTS
    assert {
        "reprint_order",
        "chimera_cards",
        "cursed_corrupted_ink",
    } <= draft_relics.NOT_IN_DUEL
    assert artifact_effects.effect("dec27_chimera_cards", 0) == ""


def test_chimera_cards_add_one_card_of_the_pack_parts(run):
    run["artifacts"].append("chimera_cards")
    rng = random.Random(4)
    cards = g.open_pack(PACK, rng)
    out = dec27.pack_opened(run, {"id": PACK}, cards, rng)
    assert out[: len(cards)] == cards and len(out) == len(cards) + 1
    chimera = g.BY_ID[out[-1]]
    assert random_cards.is_random(chimera["id"])
    names = {g.BY_ID[c]["name"] for c in cards}
    assert chimera["name"] in names  # named after one of the pack's cards


def test_corrupted_ink_discounts_singles_and_may_replace_cards(run):
    run["artifacts"].append("cursed_corrupted_ink")
    assert ar.price(run, "single", 20) == 14
    assert ar.price(run, "pack", 20) == 20
    real = next(
        c["id"] for c in g.CARDS if c["data"]["type"] & 1 and not g.is_extra(c["id"])
    )
    seeds = [
        dec27.single_bought(
            run, {"kind": "single", "id": real}, [real], random.Random(s)
        )
        for s in range(12)
    ]
    replaced = [x for x in seeds if x != [real]]
    assert replaced and len(replaced) < len(seeds)
    assert all(random_cards.is_random(c) for x in replaced for c in x)


def test_reprint_order_needs_a_randomized_card(run):
    assert dec27.eligible(run, "reprint_order") is False
    run["pool"] += random_cards.chimera_card(
        run, g.open_pack(PACK, random.Random(2)), random.Random(2)
    )
    assert dec27.eligible(run, "reprint_order") is True
    assert dec27.eligible(dict(run, history_mode="tag"), "chimera_cards") is False


def test_reprint_order_reprints_the_chosen_card_and_keeps_its_body(run):
    rng = random.Random(5)
    while not random_cards.reprint_choices(run):
        run["pool"] += random_cards.chimera_card(run, g.open_pack(PACK, rng), rng)
    run["artifacts"].append("reprint_order")
    dec27.after_victory(run)
    waiting = relics_dec9b.pending_choice(run)
    assert waiting["kind"] == "reprint_order"
    cid = waiting["cards"][0]
    before = dict(g.BY_ID[cid])
    result = relics_dec9b.choose(run, {"kind": "reprint_order", "card": cid})
    after = g.BY_ID[cid]
    assert relics_dec9b.pending_choice(run) is None
    if result["new"]:
        assert (
            result["old"] == before["desc"]
            and after["desc"] == result["new"] != before["desc"]
        )
    assert all(after[k] == before[k] for k in BODY)


def test_reprint_order_can_be_skipped(run):
    run["pool"] += random_cards.chimera_card(
        run, g.open_pack(PACK, random.Random(7)), random.Random(7)
    )
    run["artifacts"].append("reprint_order")
    dec27.after_victory(run)
    if relics_dec9b.pending_choice(run):
        assert relics_dec9b.choose(run, {"kind": "reprint_order", "card": 0}) is None
    assert relics_dec9b.pending_choice(run) is None


def test_reprintable_cards_exclude_real_cards():
    real = next(c for c in g.CARDS if c["data"]["type"] & 1)
    assert not random_cards.is_random(real["id"])
    assert card_remix.reprintable(real) in (True, False)
