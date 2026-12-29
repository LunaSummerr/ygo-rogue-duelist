"""Weaker booster packs (user, Dec 27; Dingosig on Discord, Dec 25: normal packs were never worth buying). Opens every
real set (EN-/JP- packs that are no duelist's character pack) many times with a fixed seed and counts the good cards
(price tier 3 or 4, assets/data/card-price-tiers.json) each one gives. A pack below the average of those sets is weak,
and the shop sells it for 20-30 coins instead of 35 (game/run/pack_prices.py).

Writes assets/data/pack-strength.json (what the game reads) and docs/balance/pack-strength.md (every set, to review).
Run again after changing a pack's cards, the pull rates or the price tiers:  python tools/pack_strength.py
"""

from __future__ import annotations

import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "game"))
import game_path  # noqa: E402

game_path.install()
import campaign as g  # noqa: E402
import content  # noqa: E402
import single_prices  # noqa: E402

OPENS_PER_PACK = 400
SEED = 20261227
GOOD_TIER = 3  # tier 3 (13-20 coins) and tier 4 (20-30) count as good cards
REAL_SET_PREFIXES = ("EN-", "JP-")


def real_sets() -> list[dict]:
    """The packs players call normal boosters: real sets, not a duelist's character pack, a custom or a Draft pack."""
    character_packs = {c.get("pack") for c in content.CHARACTERS}
    return [
        p
        for p in content.PACKS
        if p["id"].startswith(REAL_SET_PREFIXES) and p["id"] not in character_packs
    ]


def good_cards_per_pack(pack_id: str, rng: random.Random) -> float:
    good = 0
    for _ in range(OPENS_PER_PACK):
        good += sum(
            single_prices.tier(cid) >= GOOD_TIER for cid in g.open_pack(pack_id, rng)
        )
    return good / OPENS_PER_PACK


def main() -> None:
    rng = random.Random(SEED)
    strength = {
        p["id"]: round(good_cards_per_pack(p["id"], rng), 2) for p in real_sets()
    }
    average = round(sum(strength.values()) / len(strength), 2)
    weak = sorted(pid for pid, good in strength.items() if good < average)
    out = {
        "_note": "Written by tools/pack_strength.py (user, Dec 27). Good cards (price tier 3+) per pack; packs in "
        '"weak" cost 20-30 coins in the shop.',
        "average": average,
        "weak": weak,
        "good_cards": dict(sorted(strength.items())),
    }
    (ROOT / "assets/data/pack-strength.json").write_text(
        json.dumps(out, indent=1) + "\n", encoding="utf8"
    )
    names = {p["id"]: p["name"] for p in content.PACKS}
    lines = [
        "# Booster pack strength",
        "",
        "Written by `tools/pack_strength.py` (user, Dec 27). Good cards (price tier 3 or 4) per 9-card pack, "
        f"{OPENS_PER_PACK} opens each. Average {average}; a pack below it is weak and costs 20-30 coins instead of 35.",
        "",
        "| Pack | Good cards | Weak |",
        "|---|---|---|",
        *[
            f"| {names[pid]} ({pid}) | {good} | {'yes' if pid in weak else ''} |"
            for pid, good in sorted(strength.items(), key=lambda item: -item[1])
        ],
        "",
    ]
    (ROOT / "docs/balance/pack-strength.md").write_text(
        "\n".join(lines), encoding="utf8"
    )
    print(
        f"{len(weak)} of {len(strength)} real sets are weak (average {average} good cards per pack)"
    )


if __name__ == "__main__":
    main()
