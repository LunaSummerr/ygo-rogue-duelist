"""Mods made with older Mod Makers keep the effects they had: block ids stay, and a new setting left out means what the
block did before it existed.

The fixture holds what the example mods in docs/modding/examples generate (Lua and text) and a digest of the Lua of every
block that existed on Dec 26, 2026. After an intended change to one of them, write it again with
    python/python.exe tests/python/test_old_mod_blocks.py
"""

import hashlib
import json
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = Path(__file__).parent / "fixtures/old_mod_blocks.json"
EXAMPLES = ROOT / "docs/modding/examples"
DIGEST_LENGTH = 12
# What a block needs beside it to make a whole effect, and the moments a relic block is tried at.
FILLER = {"k": "draw", "n": 1}
RELIC_MOMENTS = ("standby", "always", "attack_declared")
CARD_SLOTS = (
    "s_normal",
    "m_main",
    "t_normal",
    "s_cont",
    "s_equip",
    "s_field",
    "t_cont",
    "s_quick",
    "t_counter",
)
SETTINGS = ("n", "side", "zone", "kind", "to")

if __name__ == "__main__":
    sys.path.insert(0, str(ROOT / "game"))
    import game_path

    game_path.install()

import mod_hooks  # noqa: E402
import mod_relic_blocks  # noqa: E402
import randomizer  # noqa: E402


def _digest(text):
    return hashlib.sha256(text.encode("utf8")).hexdigest()[:DIGEST_LENGTH]


def _read(path):
    return json.loads(path.read_text(encoding="utf-8-sig")) if path.exists() else {}


def example_cards(folder):
    """{card id: {script, desc}} of a mod's block cards, built as the game builds them when it starts."""
    out = {}
    for path in sorted((folder / "cards").glob("*.json")):
        for card in _read(path).get("add", []):
            if not card.get("effects"):
                continue
            spec = dict(
                name=card["name"],
                slot=mod_hooks.card_slot(card),
                frame=mod_hooks.card_frame(card),
                effects=[
                    {
                        "kind": effect.get("kind", "activated"),
                        **{k: effect.get(k, []) for k in mod_hooks.EFFECT_KEYS},
                    }
                    for effect in card["effects"]
                ],
            )
            assert not mod_hooks.block_problem(spec, randomizer)
            assert not mod_hooks.resolve_boards(spec, SimpleNamespace(BY_ID={}))
            out[str(card["id"])] = dict(
                script=randomizer._deal_script(spec),
                desc=mod_hooks.block_card_text(card, spec, randomizer),
            )
    return out


def example_relics(folder):
    """{relic or curse key: {lua, text}} of a mod's relics and curses made of blocks."""
    entries = [
        entry
        for name in ("relics.json", "curses.json")
        for entry in _read(folder / name).get("add", [])
        if entry.get("blocks")
    ]
    return {
        entry["key"]: dict(
            lua=mod_relic_blocks.lua(entry["blocks"]),
            text=mod_relic_blocks.text(entry["blocks"]),
        )
        for entry in entries
    }


def _card_block(category, key):
    """The script of a card whose only effect is this block, with its first settings."""
    spec = randomizer.CATEGORIES[category][key]
    piece = {"k": key}
    for setting in SETTINGS:
        value = spec.get(setting)
        if isinstance(value, (list, tuple)) and value:
            piece[setting] = value[0]
    effect = {name: [] for name in randomizer.CATEGORIES}
    effect.update(kind="activated", acts=[dict(FILLER)])
    effect[category] = [piece]
    slot = next((s for s in CARD_SLOTS if s in spec.get("fits", [])), CARD_SLOTS[0])
    return randomizer._deal_script(
        dict(name="Old", slot=slot, frame="", effects=[effect])
    )


def _relic_piece(part, key):
    """A relic block with the first value of each setting."""
    piece = {"k": key}
    for name, kind in mod_relic_blocks.CATALOGUE[part][key]["params"].items():
        if isinstance(kind, tuple):
            piece[name] = kind[1]
        elif kind == "card":
            piece[name] = "Dark Magician"
    return piece


def _relic_block(part, key):
    """The Lua of this block at each moment it fits; a refused pair counts as an empty one."""
    piece = _relic_piece(part, key)
    whens = (
        [piece]
        if part == "when"
        else [_relic_piece("when", moment) for moment in RELIC_MOMENTS]
    )
    made = []
    for when in whens:
        effect = {
            "when": when,
            "if": [piece] if part == "if" else [],
            "do": [piece] if part == "do" else [dict(FILLER)],
        }
        try:
            made.append(mod_relic_blocks.lua([effect]))
        except ValueError:
            made.append("")
    return "\n".join(made)


def digest_of(name):
    """The digest of one block, from its name in the fixture ("card/acts/draw", "relic/do/draw")."""
    system, part, key = name.split("/", 2)
    return _digest(
        _card_block(part, key) if system == "card" else _relic_block(part, key)
    )


def example_results():
    return {
        folder.name: dict(cards=example_cards(folder), relics=example_relics(folder))
        for folder in sorted(EXAMPLES.iterdir())
        if folder.is_dir()
    }


def test_example_mods_make_the_same_cards_and_relics():
    old = json.loads(FIXTURE.read_text(encoding="utf8"))["examples"]
    new = example_results()
    for name, made in old.items():
        assert new[name] == made, name


def test_blocks_of_older_mods_are_all_there_and_unchanged():
    old = json.loads(FIXTURE.read_text(encoding="utf8"))["blocks"]
    changed = [name for name, digest in old.items() if digest_of(name) != digest]
    assert not changed, f"blocks that no longer do what they did: {changed[:10]}"


def _write_fixture():
    """Keeps the list of blocks (new blocks are not old mods') unless there is no fixture yet."""
    if FIXTURE.exists():
        names = json.loads(FIXTURE.read_text(encoding="utf8"))["blocks"]
    else:
        names = [f"card/{c}/{k}" for c, t in randomizer.CATEGORIES.items() for k in t]
        names += [
            f"relic/{part}/{key}"
            for part, blocks in mod_relic_blocks.CATALOGUE.items()
            for key in blocks
            if key != "token"
        ]
    data = dict(
        examples={n: v for n, v in example_results().items() if any(v.values())},
        blocks={name: digest_of(name) for name in names},
    )
    FIXTURE.write_text(
        json.dumps(data, ensure_ascii=False, indent=1) + "\n",
        encoding="utf8",
        newline="\n",
    )


if __name__ == "__main__":
    _write_fixture()
