"""The 150K poll's wish shadow relics (game/relics/relics_dec25.py): Spin to Win's reels and what Reel 3 does to the run.
The duel rules of the other three run in the real core in tests/js/relics_dec25.test.mjs.
"""

import random

import approved_relics as ar
import campaign as g
import campaign_expansion  # noqa: F401  (adds new_run and the run rules to campaign)
import challenge_levels
import draft_relics
import pytest
import relics_dec25 as spin
import storage
from content import CURSES

DECK_SIZE = 40


@pytest.fixture
def run(tmp_path, monkeypatch):
    monkeypatch.setattr(g, "RUNTIME", tmp_path / "runtime")
    (tmp_path / "runtime").mkdir()
    r = g.new_run(0)
    # A 40-card Deck of different Main Deck monsters, in the shop with an opponent chosen.
    monsters = [
        c["id"] for c in g.CARDS if c["data"]["type"] & 1 and not g.is_extra(c["id"])
    ]
    r["pool"] = monsters[:DECK_SIZE]
    r["selected"] = list(range(DECK_SIZE))
    r["stage"] = "shop"
    r["artifacts"].append(spin.SPIN)
    r["cursed_artifacts"] = [spin.SPIN]
    return r


def win(run, rng, reel3=None):
    """Play the next duel as a win, with Reel 3 fixed to `reel3` ((effect, value)) when given."""
    g.routes(run, rng)
    run["opponent"] = run["routes"][0]
    g.prepare_duel(run, rng)
    if reel3:
        original = spin.roll_spin

        def fixed(r, rr=random):
            original(r, rr)
            r["slot_spin"].update(effect=reel3[0], value=reel3[1])

        spin.roll_spin = fixed
    try:
        g.finish_duel(
            run,
            dict(
                protocol=1,
                id=run["duel"]["id"],
                winner=0,
                lp=run["lp"],
                events=[],
                reason=1,
            ),
            rng,
        )
    finally:
        if reel3:
            spin.roll_spin = original


def test_the_four_shadow_relics_are_offered():
    for key in spin.CURSED_KEYS:
        assert key in ar.CURSED_IDS
        assert key in __import__("cursed_relics").approved()
    assert [r[0] for r in spin.CURSED] == [80, 81, 82, 83]
    assert spin.SPIN in draft_relics.NOT_IN_DUEL


def test_reel_weights_add_up_and_pay_about_200_coins():
    for reel in (spin.REEL_COINS, spin.REEL_MULTIPLIER, spin.REEL_EFFECTS):
        assert sum(row[-1] for row in reel) == pytest.approx(100)
    rng = random.Random(4)
    total = 0
    for _ in range(20_000):
        r = {"artifacts": [spin.SPIN]}
        spin.roll_spin(r, rng)
        total += spin.spin_coins(r)
    assert 185 < total / 20_000 < 220


def test_slot_coins_replace_the_duel_feats(run):
    rng = random.Random(5)
    win(run, rng, ("bonus", 50))
    slot = run["slot_spin"]
    assert (
        run["last_rewards"]["Spin to Win"]
        == slot["coins"] * slot["multiplier"] * 3 // 2
    )
    assert "Victory" not in run["last_rewards"]
    assert run["last_reward_notes"]["Spin to Win"][0].endswith("+50%")


def test_without_the_relic_feats_pay_as_before(run):
    run["artifacts"].remove(spin.SPIN)
    win(run, random.Random(6))
    assert "Victory" in run["last_rewards"] and "slot_spin" not in run


def test_heal_and_hurt_change_run_lp(run):
    run["lp"] = 3000
    win(run, random.Random(7), ("heal", 1000))
    assert run["lp"] == 4000
    win(run, random.Random(8), ("hurt", 500))
    assert run["lp"] == 3500


def test_shop_prices_change_for_the_next_shop_only(run):
    rng = random.Random(9)
    win(run, rng, ("shop", 20))
    assert ar.price_mult(run) == pytest.approx(1.2)
    g.routes(run, rng)
    run["opponent"] = run["routes"][0]
    g.prepare_duel(run, rng)
    assert ar.price_mult(run) == pytest.approx(1)


def test_free_reroll_is_used_once(run):
    win(run, random.Random(10), ("reroll", 0))
    assert g.reroll_price(run) == 0
    run["gold"] = 1000
    g.reroll_shop(run, random.Random(11))
    assert g.reroll_price(run) > 0


def test_coins_lost_never_go_below_zero(run):
    run["gold"] = 0
    win(run, random.Random(12), ("lose_coins", 50))
    assert run["gold"] >= 0 and run["last_rewards"].get("Spin to Win loss", 0) <= 0


def test_lose_all_coins(run):
    run["gold"] = 1000
    win(run, random.Random(13), ("lose_all", 0))
    assert run["gold"] == 0 and run["stage"] == "shop"


def test_next_duel_starts_at_1_lp(run):
    rng = random.Random(19)
    win(run, rng, ("one_lp", spin.ONE_LP))
    g.routes(run, rng)
    run["opponent"] = run["routes"][0]
    g.prepare_duel(run, rng)
    assert run["duel"]["lp"] == spin.ONE_LP
    script = (g.RUNTIME / "puzzles/shadow-run.lua").read_text(encoding="utf8")
    assert f"Debug.SetPlayerInfo(0,{spin.ONE_LP}," in script


def test_staple_joins_the_card_pool(run):
    before = len(run["pool"])
    win(run, random.Random(20), ("staple", 0))
    card = run["slot_spin"]["card"]
    assert run["pool"][before:].count(card) >= 1
    assert g.BY_ID[card]["name"] in spin.STAPLES


def test_relic_gained_and_lost(run):
    win(run, random.Random(14), ("relic", 0))
    gained = run["slot_spin"]["relic"]
    assert gained in run["artifacts"]
    win(run, random.Random(15), ("lose_relic", 0))
    lost = run["slot_spin"].get("relic")
    assert lost and lost not in ar.CURSED_IDS
    assert spin.SPIN in run["artifacts"]


def test_card_copy_and_shiny(run):
    before = len(run["pool"])
    win(run, random.Random(16), ("copy", 0))
    assert run["slot_spin"]["card"] in run["pool"][before:]
    win(run, random.Random(17), ("shiny", 0))
    assert run["slot_spin"]["card"] in storage.profile()["shiny_cards"]


def test_next_duel_curse_on_the_player_and_hands(run):
    rng = random.Random(18)
    win(run, rng, ("curse", 0))
    key = run["slot_spin"]["curse"]
    assert key in CURSES
    g.routes(run, rng)
    run["opponent"] = run["routes"][0]
    g.prepare_duel(run, rng)
    assert key in run["duel_curses"]
    rows = challenge_levels.active_modifiers(run)
    assert any(row["kind"] == "curse" and row.get("key") == key for row in rows)
    win(run, rng, ("enemy_hand", 1))
    assert spin.opening_hands(run, 5, 5) == (5, 6)
