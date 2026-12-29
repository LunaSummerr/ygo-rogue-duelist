"""Booster prices before discounts (user, Dec 27; Dingosig on Discord, Dec 25: normal packs were never worth buying).
A weaker real set (assets/data/pack-strength.json, written by tools/pack_strength.py) costs a random 20-30 coins
instead of 35, rolled when the shop stocks it, as singles are (single_prices.py). The roll is kept on the shop item
("base_price"), so relics that change prices later in the same shop start from it. A mod pack with its own "price"
keeps it (mod_shop.pack_price)."""

import json

import game_path
import mod_shop
from game_types import Rng

WEAK_PACK_PRICE = (20, 30)  # lowest and highest coins, inclusive

_WEAK = None


def _weak_packs() -> frozenset:
    global _WEAK
    if _WEAK is None:
        try:
            data = json.loads(
                (game_path.DATA / "pack-strength.json").read_text(encoding="utf8")
            )
            _WEAK = frozenset(data.get("weak") or ())
        except (OSError, ValueError):
            _WEAK = frozenset()
    return _WEAK


def weak(pack_id) -> bool:
    return pack_id in _weak_packs()


def rolls_price(pack) -> bool:
    """True when the shop rolls this pack's price (a weak set without a price of its own)."""
    return bool(pack) and "price" not in pack and weak(pack.get("id"))


def stock(pack, rng: Rng) -> dict:
    """The price fields of a shop item for `pack` (a packs.json entry, or None) as the shop stocks it: "price" before
    discounts, and "base_price" too when it was rolled."""
    if not rolls_price(pack):
        return {"price": mod_shop.pack_price(pack)}
    price = rng.randint(*WEAK_PACK_PRICE)
    return {"price": price, "base_price": price}
