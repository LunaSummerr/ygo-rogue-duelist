"""Tag boss pairs: when the opening roll of a boss pair draws Para or Dox, the other seat meets the other brother
(user, 2026-12-27). A reroll still replaces one boss on its own."""

import boss_preview
import campaign_expansion  # noqa: F401  (adds new_run and the run rules to campaign)
import storage
from tag_campaign import TAG_BOSS_BROTHERS, TagCampaign

YUGI, KAIBA = 0, 1
PARA, DOX = 209, 210


def new_tag(seed):
    """A Tag run at its first opponent screen, with both seats' boss plans rolled."""
    profile = storage.profile()
    tag = TagCampaign([YUGI, KAIBA], [profile, profile], seed=seed)
    tag.routes()
    return tag


STRETCH_START = {PARA: 3, DOX: 3}  # both brothers play Tier 2 decks


def fresh_pair(seed, forced):
    """A Tag run at the start of the stretch where `forced` can be the boss, with seat 0's opening roll forced to him."""
    tag = new_tag(seed)
    tag.shared["round"] = STRETCH_START[forced]
    for run in tag.players:
        run["round"] = STRETCH_START[forced]
        run.pop("next_boss", None)
    real = boss_preview.ensure_opponent
    calls = []

    def ensure(run, rng, choose, avoid=()):
        plan = real(run, rng, choose, avoid)
        if not calls and plan:
            plan["opponent"] = forced
        calls.append(run)
        return plan

    boss_preview.ensure_opponent = ensure
    try:
        tag.plan_bosses()
    finally:
        boss_preview.ensure_opponent = real
    return [boss_preview.planned(run) for run in tag.players]


def test_brothers_are_paired_on_the_opening_roll():
    for brother in (PARA, DOX):
        for seed in range(8):
            plans = fresh_pair(seed, brother)
            assert plans[0]["opponent"] == brother
            assert plans[1]["opponent"] == TAG_BOSS_BROTHERS[brother], (seed, plans)
            assert plans[1]["curses"] is not None and plans[1]["brother"]


def test_other_bosses_are_left_alone():
    for seed in range(20):
        tag = new_tag(seed)
        plans = [boss_preview.planned(run) for run in tag.players]
        opponents = {plan["opponent"] for plan in plans}
        if opponents & set(TAG_BOSS_BROTHERS):
            assert opponents == {PARA, DOX}
        assert plans[0]["opponent"] != plans[1]["opponent"]


def test_a_kept_plan_is_not_replaced():
    tag = new_tag(3)
    kept = boss_preview.planned(tag.players[1])["opponent"]
    if kept in TAG_BOSS_BROTHERS:
        return
    tag.players[0]["next_boss"]["opponent"] = PARA
    tag.pair_brother_bosses([False, False], set())
    assert boss_preview.planned(tag.players[1])["opponent"] == kept
