"""Tag Duels toss one coin for the team (CaptDarkMatter on Discord, 2026-12-28): each seat's run used to keep its own toss,
so the host's and the partner's turn counters could be one apart for the whole duel."""

import campaign as g
import campaign_expansion  # noqa: F401  (adds new_run and the run rules to campaign)
import storage
from tag_campaign import TagCampaign

YUGI, KAIBA = 0, 1
SEEDS = range(12)
MIN_DECK = 20


def started_duel(seed):
    """A Tag run whose first duel is prepared."""
    profile = storage.profile()
    tag = TagCampaign([YUGI, KAIBA], [profile, profile], seed=seed)
    tag.routes()
    for seat, run in enumerate(tag.players):
        run["opponent"] = run["routes"][seat]
        while len(run["pool"]) < MIN_DECK:
            run["pool"] += list(run["pool"])
        g.auto_deck(run)
    tag.prepare()
    return tag


def test_both_partners_see_the_toss_the_duel_uses():
    tosses = set()
    for seed in SEEDS:
        tag = started_duel(seed)
        views = [tag.view(seat)["run"]["first_player"] for seat in (0, 1)]
        opponent_starts = "Coin toss: opponent starts" in tag.duel["passives"]
        assert views == [int(opponent_starts)] * 2, seed
        tosses.add(views[0])
    assert tosses == {0, 1}
