"""Stall opponents appear less often: 0.3 times as likely as any other (user, 2026-12-28; 0.5 since 2026-12-15).
data/stall-opponents.json names each stall deck: the opponent and the tiers whose deck stalls. Every draw of opponents
goes through here: the opponent screen (campaign_expansion.routes), the next boss (boss_preview.ensure_opponent) and
Tag's fill-ups (tag_campaign). A draw with no stall deck among the choices uses rng.sample / rng.choice exactly as
before, so seeded runs without one are unchanged.

Tier 1 stall decks never play duel 2 (user, 2026-12-27: "just make it so that T1 stall decks can't appear on duel 2 at
all (but they can from duel 3 onwards)"): early_choices() drops them from that duel's draw.
"""

import json

import game_path
from game_types import Rng, Run

_DATA = json.loads((game_path.DATA / "stall-opponents.json").read_text(encoding="utf8"))
WEIGHT = float(_DATA.get("weight", 0.3))
SECOND_DUEL_ROUND = (
    1  # run["round"] counts from 0: round 0 is the opener, round 1 the second duel
)
FIRST_DECK_TIER = 1
STALL = {
    (int(row["opponent"]), int(tier)) for row in _DATA["decks"] for tier in row["tiers"]
}


def tier(run: Run):
    """The deck tier this run's duel plays: 0 for the tutorial opener, 1-3 by round, 4 in later loops."""
    import content

    rd = content.deck_round(run)
    if run.get("loop"):
        return 4
    return 0 if rd == 0 else min(3, rd // 3 + 1)


def early_choices(run: Run, choices):
    """The opponents this duel may draw: without the Tier 1 stall decks on duel 2, unless only stall decks are left."""
    choices = list(choices)
    if run.get("loop") or run.get("round") != SECOND_DUEL_ROUND:
        return choices
    if tier(run) != FIRST_DECK_TIER:
        return choices
    kept = [c for c in choices if (c, FIRST_DECK_TIER) not in STALL]
    return kept or choices


def weight(opponent, deck_tier):
    return WEIGHT if (opponent, deck_tier) in STALL else 1.0


def sample(rng: Rng, choices, k, deck_tier):
    """k different opponents from choices, each stall deck WEIGHT times as likely to be drawn."""
    choices = list(choices)
    k = min(k, len(choices))
    if not any((c, deck_tier) in STALL for c in choices):
        return rng.sample(choices, k)
    pool, out = choices[:], []
    while len(out) < k:
        weights = [weight(c, deck_tier) for c in pool]
        r = rng.random() * sum(weights)
        for i, w in enumerate(weights):
            r -= w
            if r < 0 or i == len(pool) - 1:
                out.append(pool.pop(i))
                break
    return out


def choice(rng: Rng, choices, deck_tier):
    choices = list(choices)
    if not choices or not any((c, deck_tier) in STALL for c in choices):
        return rng.choice(choices)
    return sample(rng, choices, 1, deck_tier)[0]
