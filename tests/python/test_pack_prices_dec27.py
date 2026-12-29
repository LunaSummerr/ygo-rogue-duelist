"""Dec 27 (user): weaker real sets (assets/data/pack-strength.json) cost a random 20-30 coins in the shop instead of 35,
rolled when the shop stocks them (pack_prices.py)."""

import random

import campaign as g
import campaign_expansion  # noqa: F401  (adds new_run, restock)
import content
import pack_prices

FULL_PRICE = 35


def _stock(pack_id, seed=0):
    return pack_prices.stock(content.PACK_BY_ID[pack_id], random.Random(seed))


def test_weak_sets_roll_20_to_30():
    weak = sorted(pack_prices._weak_packs())
    assert "EN-LOB" in weak and "JP-MA" not in weak
    prices = {_stock("EN-LOB", seed)["price"] for seed in range(40)}
    assert prices <= set(range(20, 31)) and len(prices) > 3
    assert _stock("EN-LOB")["base_price"] == _stock("EN-LOB")["price"]


def test_strong_sets_and_character_packs_keep_their_price():
    assert _stock("JP-MA") == {"price": FULL_PRICE}
    assert _stock(content.CHARACTERS[0]["pack"]) == {"price": FULL_PRICE}


def test_a_mod_pack_price_wins():
    assert pack_prices.stock({"id": "EN-LOB", "price": 50}, random.Random(0)) == {
        "price": 50
    }


def _weak_shop_packs(run):
    return [
        item
        for item in run["shop"]
        if item["kind"] == "pack" and pack_prices.weak(item["id"])
    ]


def test_restocked_weak_packs_are_cheaper_and_keep_their_roll():
    run = g.new_run(0)
    run["artifacts"] = []
    seen = []
    for seed in range(40):
        run["shop"] = []
        g.restock(run, random.Random(seed))
        seen += _weak_shop_packs(run)
    assert seen
    assert all(20 <= item["price"] <= 30 for item in seen)
    assert all(item["price"] == item["base_price"] for item in seen)
