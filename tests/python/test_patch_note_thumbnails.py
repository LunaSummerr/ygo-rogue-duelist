"""Patch-note opponent pictures are shown at about 100 px, so the build links small copies (tools/patch_notes.py)."""

from PIL import Image

import patch_notes


def test_opponent_pictures_become_small_copies(tmp_path, monkeypatch):
    source = tmp_path / "opponents"
    source.mkdir()
    Image.new("RGB", (1024, 768)).save(source / "kaiba.png")
    monkeypatch.setattr(patch_notes, "OPPONENT_SOURCE", source)
    monkeypatch.setattr(patch_notes, "PUBLIC", tmp_path / "public")
    text = '<img src="assets/opponents/kaiba.png"><img src="assets/opponents/none.png">'
    result = patch_notes.with_opponent_thumbnails(text)
    assert result == (
        '<img src="assets/opponents-thumb/kaiba.png"><img src="assets/opponents/none.png">'
    )
    thumb = tmp_path / "public/assets/opponents-thumb/kaiba.png"
    with Image.open(thumb) as picture:
        assert max(picture.size) == patch_notes.OPPONENT_THUMB_PX
