"""Review Dec 25 (UI): card marks shared by every character start each new run (storage.saved_marks)."""

import storage

SETTINGS = {
    "characterSettings": {
        "0": {"marks": {"1": 1}, "perLoadout": True},
        "0@1": {"marks": {"2": 1}},
        "all": {"marks": {"9": -1, "bad": 1}},
    }
}


def saved(monkeypatch, shared):
    raw = dict(SETTINGS, sharedMarks=shared)
    monkeypatch.setattr(storage, "read", lambda path, default=None: raw)


def test_shared_marks_start_every_run(monkeypatch):
    saved(monkeypatch, True)
    assert storage.settings()["sharedMarks"] is True
    assert storage.saved_marks(0) == {"9": -1}
    assert storage.saved_marks(0, 1) == {"9": -1}
    assert storage.saved_marks(42) == {"9": -1}


def test_each_character_keeps_its_own_when_off(monkeypatch):
    saved(monkeypatch, False)
    assert storage.saved_marks(0) == {"1": 1}
    assert storage.saved_marks(0, 1) == {"2": 1}
    assert storage.saved_marks(42) == {}
