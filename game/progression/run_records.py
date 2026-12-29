"""New records of a completed run (user, 2026-12-25, UI idea 49.2): the end screen's "New records" fold-out.

The bests to beat come from profile['run_history'], where every finished run is already kept, so saves from before this
need no change. A record needs an earlier completed run to beat: a first win shows none.
"""

from game_types import Profile, Run

# Each record: its id (the client names and formats it), and whether the smaller value is the better one.
RECORDS = (("seconds", True), ("damage", False), ("relics", False))


def values(row) -> dict:
    """What a completed run (the run itself or its history row) reached; a value nobody counted is left out."""
    stats = row.get("stats") or {}
    reached = {
        # Endless Mode adds to active_seconds, so the time of the win itself is kept apart (observe).
        "seconds": row.get("completed_seconds") or row.get("active_seconds"),
        "damage": stats.get("damage_dealt"),
        "relics": len(row.get("artifacts") or []),
    }
    return {
        key: value
        for key, value in reached.items()
        if type(value) in (int, float) and value > 0
    }


def comparable(row, run: Run, length: int) -> bool:
    """Whether a history row is another completed run of the same kind (mode, number of duels) as `run`."""
    import run_timeline

    return (
        row.get("result") == "complete"
        and not row.get("easy")
        and not row.get("secret_challenge")
        and str(row.get("id", "")).split(":")[0] != run.get("history_id")
        and (row.get("mode") or "solo") == (run.get("history_mode") or "solo")
        and row.get("run_mode") == run.get("mode")
        and (row.get("length") or run_timeline.RUN_LENGTH) == length
    )


def observe(profile: Profile, run: Run) -> None:
    """Sets run['run_records'] ([{'id', 'value', 'before'}]) for a run that was just completed."""
    import run_timeline

    if run.get("active_seconds"):
        run.setdefault("completed_seconds", run["active_seconds"])
    length = run_timeline.length(run)
    earlier = [
        values(row)
        for row in profile.get("run_history", [])
        if comparable(row, run, length)
    ]
    reached = values(run)
    run["run_records"] = []
    for key, smaller_wins in RECORDS:
        known = [row[key] for row in earlier if key in row]
        if key not in reached or not known:
            continue
        before = min(known) if smaller_wins else max(known)
        better = reached[key] < before if smaller_wins else reached[key] > before
        if better:
            run["run_records"].append(
                {"id": key, "value": reached[key], "before": before}
            )
