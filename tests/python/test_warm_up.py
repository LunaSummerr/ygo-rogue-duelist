"""The idle warm-up of a duel's finish (game/core/warm_up.py) and the finish's caches (perf, 2026-12-26).

The warm-up must only fill caches: the same seed gives the same shop with or without it, and it leaves the run and the
random number generator as they were.
"""

import copy
import json
import random

import campaign
import cursed_relics
import game_path
import mod_relic_blocks
import mobile_backend
import storage
import warm_up

SEED = 26


def command(action, value=None):
    return json.loads(
        mobile_backend.dispatch(json.dumps({"action": action, "value": value}))
    )


def start_duel(monkeypatch):
    """A new run of the first duelist, its first duel begun."""
    monkeypatch.setattr(mobile_backend, "run", None)
    monkeypatch.setattr(warm_up, "ready", False)
    random.seed(SEED)
    command("init")
    command("new", {"character": 0})
    command("choose", mobile_backend.run["routes"][0])
    command("auto")
    command("begin")


def warm_all():
    """Runs every warm-up slice, as python-core.js does between commands; returns how many ran."""
    step = 0
    while mobile_backend.warm(step) == warm_up.MORE:
        step += 1
    return step + 1


def finish_shop():
    command("finish", {"winner": 0, "lp": 8000, "reason": 0, "events": []})
    return mobile_backend.run["shop"]


def test_warm_waits_for_init(monkeypatch):
    monkeypatch.setattr(warm_up, "ready", False)
    assert mobile_backend.warm(0) == warm_up.LATER


def test_warm_changes_nothing_but_caches(monkeypatch):
    start_duel(monkeypatch)
    run = copy.deepcopy(mobile_backend.run)
    rng = random.getstate()
    slices = warm_all()
    assert slices > len(campaign.CARDS) // warm_up.CARDS_PER_SLICE
    assert mobile_backend.run == run
    assert random.getstate() == rng


def empty_saves(folder, monkeypatch):
    """Points the saves at a new empty folder (what the save_dir fixture does), so a second run starts like the first."""
    folder.mkdir()
    monkeypatch.setattr(storage, "ROOT", folder)
    monkeypatch.setattr(campaign, "SAVE", folder / "run.json")
    monkeypatch.setattr(storage, "_checked", {})
    monkeypatch.setattr(storage, "_written", {})


def test_same_shop_with_or_without_warm(tmp_path, monkeypatch):
    start_duel(monkeypatch)
    cold = finish_shop()
    empty_saves(tmp_path / "second", monkeypatch)
    start_duel(monkeypatch)
    warm_all()
    assert finish_shop() == cold


def test_card_codes_follow_the_pool(monkeypatch):
    monkeypatch.setattr(campaign, "BY_NAME", {"Kuriboh": {"id": 40640057}})
    assert mod_relic_blocks.card_codes() == {"Kuriboh": 40640057}
    monkeypatch.setattr(campaign, "BY_NAME", {"Sangan": {"id": 26202165}})
    assert mod_relic_blocks.card_codes() == {"Sangan": 26202165}


def test_approved_shadow_relics_read_again_after_a_change(tmp_path, monkeypatch):
    monkeypatch.setattr(game_path, "DATA", tmp_path)
    path = tmp_path / "cursed-relics.json"
    assert cursed_relics._approved_in(path) == ()
    path.write_text(json.dumps({"approved": ["cursed_a"]}), encoding="utf8")
    assert cursed_relics._approved_in(path) == ("cursed_a",)
    path.write_text(json.dumps({"approved": ["cursed_a", "cursed_b"]}), encoding="utf8")
    assert cursed_relics._approved_in(path) == ("cursed_a", "cursed_b")
