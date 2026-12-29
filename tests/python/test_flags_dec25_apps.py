"""Review Dec 25 (apps), item A1: Tag players may change their deck before the final duel against each other."""

import random

import campaign as g
import campaign_expansion  # noqa: F401  (adds new_run and the run rules to campaign)
import content
import pytest
import storage
from tag_campaign import TagCampaign

YUGI, KAIBA = 0, 1
COPYCAT = next(i for i, c in enumerate(content.CHARACTERS) if c.get("copycat"))


def ended_run(characters=(YUGI, KAIBA)):
    """A Tag run whose campaign is won, with both players about to choose the final duel's rules."""
    profile = storage.profile()
    tag = TagCampaign(characters, [profile, profile], seed=4)
    tag.phase = "complete"
    tag.finale.update(status="choosing", mode_votes=[None, None])
    for run in tag.players:
        run["pool"] += list(run["pool"])
        run["selected"] = legal_deck(run)
    return tag


def legal_deck(run):
    g.auto_deck(run)
    assert g.validate(run) is None
    return run["selected"]


def send(tag, seat, action, value=None, *, decks=True):
    send.count += 1
    return tag.command(
        seat,
        dict(
            id=f"r{send.count}",
            revision=tag.revision,
            action=action,
            value=value,
            finaleDecks=decks,
        ),
    )


send.count = 0


def choose(tag, mode="none", **options):
    for seat in (0, 1):
        send(tag, seat, "finale-mode", mode, **options)


def test_both_players_change_their_deck_before_the_final_duel():
    tag = ended_run()
    choose(tag)
    assert (tag.phase, tag.finale["status"]) == ("complete", "decks")
    assert tag.view(1)["finale"]["ready"] == [False, False]

    run = tag.players[1]
    spare = next(
        i
        for i in range(len(run["pool"]))
        if i not in run["selected"]
        and not g.is_extra(run["pool"][i])
        and g.validate({**run, "selected": [*run["selected"], i]}) is None
    )
    deck = [*run["selected"], spare]
    send(tag, 1, "finale-ready", deck)
    assert tag.phase == "complete" and tag.finale["ready"] == [False, True]
    send(tag, 0, "finale-ready", tag.players[0]["selected"])
    assert tag.phase == "duel" and tag.duel["mode"] == "pvp"
    main = [run["pool"][i] for i in deck if not g.is_extra(run["pool"][i])]
    assert sorted(tag.duel["teams"][1][0]["main"]) == sorted(main)


def test_ready_can_be_cancelled_and_an_illegal_deck_is_refused():
    tag = ended_run()
    choose(tag)
    send(tag, 0, "finale-ready")
    send(tag, 0, "finale-unready")
    assert tag.finale["ready"] == [False, False]
    before = list(tag.players[0]["selected"])
    for bad in ([], [0, 0], [10**6], "deck"):
        with pytest.raises(ValueError):
            send(tag, 0, "finale-ready", bad)
    assert tag.players[0]["selected"] == before
    assert tag.finale["ready"] == [False, False]


def waiting_for_the_second_player():
    tag = ended_run()
    choose(tag)
    send(tag, 0, "finale-ready")
    return tag, list(tag.players[1]["selected"])


def test_time_up_starts_the_duel_with_the_late_players_deck():
    tag, last = waiting_for_the_second_player()
    for sent in (
        last,
        None,
        [0],
        "deck",
    ):  # the last legal deck replaces an illegal one
        trial = TagCampaign.restore(tag.checkpoint())
        send(trial, 1, "finale-time-up", sent)
        assert trial.phase == "duel", sent
        assert trial.players[1]["selected"] == last, sent


def test_time_up_builds_a_deck_when_none_is_legal():
    tag, _ = waiting_for_the_second_player()
    tag.players[1]["selected"] = [0]
    send(tag, 1, "finale-time-up", [0])
    assert tag.phase == "duel"
    assert g.validate(tag.players[1]) is None


def test_time_up_does_nothing_for_a_player_who_is_ready():
    tag, _ = waiting_for_the_second_player()
    send(tag, 0, "finale-time-up", [0])
    assert tag.phase == "complete" and tag.finale["ready"] == [True, False]


def test_the_deck_step_survives_a_drop_and_a_host_reload():
    tag = ended_run()
    choose(tag)
    send(tag, 1, "finale-ready")
    tag = TagCampaign.restore(tag.checkpoint())
    assert tag.finale["ready"] == [False, True]
    tag.paused = True
    with pytest.raises(ValueError, match="reconnect"):
        send(tag, 0, "finale-ready")
    tag.paused = False
    send(tag, 0, "finale-ready")
    assert tag.phase == "duel"


def test_the_step_follows_the_relic_draft():
    tag = ended_run()
    tag.shared["artifacts"] = [next(iter(content.ART_INFO))]
    tag.sync()
    choose(tag, "draft")
    assert tag.finale["status"] == "drafting"
    send(tag, 0, "finale-pick", 0)
    assert tag.finale["status"] == "decks"


def test_a_partner_on_an_older_game_goes_straight_to_the_duel():
    tag = ended_run()
    choose(tag, decks=False)
    assert tag.phase == "duel"


def test_a_player_with_a_fixed_deck_presses_ready_too():
    tag = ended_run()
    tag.players[1]["character"] = COPYCAT
    choose(tag)
    assert tag.finale["ready"] == [False, False]
    send(tag, 1, "finale-ready")
    send(tag, 1, "finale-unready")
    assert tag.finale["ready"] == [False, False]
    send(tag, 1, "finale-ready")
    send(tag, 0, "finale-ready")
    assert tag.phase == "duel"


def test_time_up_starts_the_duel_for_a_fixed_deck():
    tag = ended_run()
    tag.players[1]["character"] = COPYCAT
    choose(tag)
    send(tag, 0, "finale-ready")
    send(tag, 1, "finale-time-up")
    assert tag.phase == "duel"


def test_no_deck_step_outside_the_final_duel():
    tag = ended_run()
    with pytest.raises(ValueError, match="not available"):
        send(tag, 0, "finale-ready")
    assert tag.phase == "complete"
