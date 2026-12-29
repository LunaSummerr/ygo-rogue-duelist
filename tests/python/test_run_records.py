"""New records of a completed run (game/progression/run_records.py, UI idea 49.2)."""

import random

import campaign as g
import campaign_expansion  # noqa: F401  (adds new_run and the run rules to campaign)
import pytest
import run_records
import storage

DECK_SIZE = 40


def finished(**changes):
    """A history row of an earlier completed run."""
    row = {
        "id": "earlier:0",
        "result": "complete",
        "mode": "solo",
        "length": 9,
        "active_seconds": 5460,
        "stats": {"damage_dealt": 64900},
        "artifacts": ["dragon"] * 12,
    }
    row.update(changes)
    return row


def won(**changes):
    run = {
        "stage": "complete",
        "active_seconds": 4440,
        "stats": {"damage_dealt": 71350},
        "artifacts": ["dragon"] * 14,
    }
    run.update(changes)
    return run


def records(history, run):
    run_records.observe({"run_history": history}, run)
    return {x["id"]: (x["value"], x["before"]) for x in run["run_records"]}


def test_better_values_are_records_with_the_best_before():
    history = [finished(), finished(id="b:0", active_seconds=9000, artifacts=[])]
    assert records(history, won()) == {
        "seconds": (4440, 5460),
        "damage": (71350, 64900),
        "relics": (14, 12),
    }


def test_equal_or_worse_values_are_no_records():
    run = won(
        active_seconds=5460, stats={"damage_dealt": 64900}, artifacts=["dragon"] * 3
    )
    assert records([finished()], run) == {}


def test_a_first_win_has_nothing_to_beat():
    assert records([], won()) == {}
    assert records([finished(result="lost")], won()) == {}


@pytest.mark.parametrize(
    "other",
    [
        {"easy": True},
        {"secret_challenge": "x"},
        {"run_mode": "mod-mode"},
        {"mode": "tag"},
        {"length": 5},
    ],
)
def test_only_runs_of_the_same_kind_count(other):
    assert records([finished(**other)], won()) == {}


def test_old_rows_without_a_time_leave_only_the_time_out():
    row = finished()
    del row["active_seconds"], row["length"]
    assert set(records([row], won())) == {"damage", "relics"}


def test_the_runs_own_earlier_loop_is_not_beaten_and_the_win_keeps_its_time():
    run = won(history_id="mine")
    assert records([finished(id="mine:0")], run) == {}
    assert run["completed_seconds"] == 4440
    # Endless Mode goes on counting; the time of the win stays.
    run["active_seconds"] = 20000
    assert records([finished()], run)["seconds"] == (4440, 5460)


def test_the_last_duel_counts_and_the_history_keeps_the_win_time(tmp_path, monkeypatch):
    monkeypatch.setattr(g, "RUNTIME", tmp_path / "runtime")
    (tmp_path / "runtime").mkdir()
    storage.write(
        storage.ROOT / "profile.json",
        {**storage.profile(), "run_history": [finished()]},
    )
    rng = random.Random(1)
    run = g.new_run(0)
    monsters = [
        c["id"] for c in g.CARDS if c["data"]["type"] & 1 and not g.is_extra(c["id"])
    ]
    run["pool"] = monsters[:DECK_SIZE]
    run["selected"] = list(range(DECK_SIZE))
    run.update(stage="shop", round=8, active_seconds=600)
    run["stats"] = {"damage_dealt": 64000}
    g.routes(run, rng)
    run["opponent"] = run["routes"][0]
    g.prepare_duel(run, rng)
    result = {
        "protocol": 1,
        "id": run["duel"]["id"],
        "winner": 0,
        "lp": run["lp"],
        "events": [{"kind": "damage", "amount": 8000}],
        "reason": 1,
    }
    g.finish_duel(run, result, rng)
    assert run["stage"] == "complete"
    found = {x["id"]: (x["value"], x["before"]) for x in run["run_records"]}
    assert found == {"seconds": (600, 5460), "damage": (72000, 64900)}
    storage.archive_run(run)
    assert storage.profile()["run_history"][-1]["completed_seconds"] == 600
