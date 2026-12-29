"""Fills the caches a duel's finish needs, in small slices while the Python worker is idle (perf, 2026-12-26).

The first finish of a session imports the modules it needs and scores the whole card pool for the shop restock
(relic_affinity card tags, shop_rewards category tests), which froze the finished duel for up to 2 s on slow phones
(perf pass, 2026-12-08). python-core.js calls mobile_backend.warm(step) between requests, one slice at a time, so a
command that arrives waits for at most one slice.

A slice only fills caches: it does not touch the run, the saves or the random number generator, so the game plays out
exactly as without it.
"""

import importlib
import random

# Cards scored per slice: about 30 ms in Pyodide on a slow phone, so a command never waits long for one.
CARDS_PER_SLICE = 150
# Modules the first finish imports on demand (duel rewards, coin feats, the shop, Duelist Ranks).
FINISH_MODULES = (
    "duel_rewards",
    "reward_slots",
    "character_progression",
    "payment",
    "mod_feats",
    "mod_shop_items",
    "sleeve_progress",
    "shop_rewards",
    "relic_affinity",
    "pure_chaos",
)
# What step() answers: more slices to do, all done, or not yet (mods and the run are not loaded: ask again later).
MORE, DONE, LATER = 1, 0, "later"

# Set by mobile_backend's "init": mods have changed the card pool by then, so the cached card tags are the right ones.
ready = False


def step(index: int, run=None):
    """Runs warm-up slice `index` and says whether another follows (MORE, DONE or LATER)."""
    if not ready:
        return LATER
    state = random.getstate()
    try:
        return MORE if _slice(index, run) else DONE
    finally:
        random.setstate(state)


def _slice(index: int, run) -> bool:
    """Slice 0 imports the finish's modules; the next ones score the card pool a block at a time. False when finished."""
    if index == 0:
        for name in FINISH_MODULES:
            importlib.import_module(name)
        import mod_relic_blocks

        mod_relic_blocks.card_codes()
        return True
    import campaign

    start = (index - 1) * CARDS_PER_SLICE
    cards = campaign.CARDS[start : start + CARDS_PER_SLICE]
    _score(cards, (run or {}).get("bias", ""))
    return start + CARDS_PER_SLICE < len(campaign.CARDS)


def _score(cards, bias: str) -> None:
    """What a shop restock asks of every card, so its answers are cached (relic_affinity, shop_rewards)."""
    import relic_affinity
    import shop_rewards

    for card in cards:
        relic_affinity.card_weight_tags(card)
        shop_rewards.removes_backrow(card)
        if bias:
            shop_rewards.matches(card, bias)
