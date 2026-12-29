"""Randomized cards dealt from given parts (relics_dec27, user 2026-12-27), with the randomizer's own deal
(randomizer._deal_card), so they pass every check a dealt card passes:

- Chimera Cards: a card made of the parts of the cards in one pack. Its Level, ATK, DEF and Type/Attribute come from the
  pack's monsters, its name and art from two more of the pack's cards, and its effects from the pack's own effect cards
  (data/randomizer-real-effects.json, written by tools/build_randomizer_templates.py); a pack with no known effect deals
  it a random one.
- Reprint Order: a new effect for a randomized card that keeps its name, frame, Level, Type, Attribute, ATK and DEF.

random_cards.py registers and saves what these return; nothing here touches a run.
"""

import json

import game_path
import randomizer as R
from game_types import Card, Rng

REAL_EFFECTS_PATH = game_path.DATA / "randomizer-real-effects.json"
CHIMERA_TRIES = (
    4  # deals tried with the pack's effects, then as many with a random effect
)
SECOND_EFFECT_CHANCE = (
    0.5  # a Chimera card takes an effect of a second card of the pack this often
)
MONSTER_SLOT = "m_main"  # Chimera monsters are Effect Monsters (or Normal Monsters when no effect fits)
REPRINT_TRIES = (
    30  # deals tried before Reprint Order gives up (the card then keeps its effect)
)

_real = None  # real card id (text) -> {s, f, t, e}, read on first use


def real_effects():
    """Each real card's own whole effects as deal pieces ({} when the file is missing or broken)."""
    global _real
    if _real is None:
        try:
            _real = json.loads(REAL_EFFECTS_PATH.read_text(encoding="utf8"))
        except (OSError, ValueError):
            _real = {}
    return _real


class _OneShell:
    """The run's Dealer, dealing one given shell with that shell's own stat line and Type/Attribute (the Dealer's
    shuffled stat lines and pairs are left alone)."""

    def __init__(self, dealer, shell) -> None:
        self._dealer = dealer
        self._shell = shell
        self.st = {}
        self.ra = []

    def shell(self, *_):
        return self._shell

    def __getattr__(self, name):
        return getattr(self._dealer, name)


def deal_shell(rng: Rng, next_id, used, shell, log=None):
    """The cards dealt from `shell` (shaped like randomizer.DECK's shells: s slot, f frame, t kind tags, an whole effects,
    sk outlines to fill, st [Level, ATK, DEF], ra [Type, Attribute]), or None when the deal refuses it.
    """
    out = R._deal_card(
        _OneShell(R._dealer(used, rng), shell), rng, next_id, used, log=log
    )
    return R._unknown_stats(out) if out else None


def has_rare_block(card: Card) -> bool:
    """True when one of the card's pieces is a "rare" or "very rare" block (randomizer.RARITY)."""
    effects = card.get("effects") or [card.get("parts") or {}]
    return any(
        R.RARITY.get(piece["k"]) in ("rare", "very rare")
        for effect in effects
        for category in R.CATEGORIES
        for piece in effect.get(category, [])
    )


# ---- Chimera Cards -----------------------------------------------------------------------------------------------------
# A donor is one card of the pack (random_cards.donor): id, kind ('monster', 'spell', 'trap'), sub, name, name_from,
# art_from, slot and effects (its own whole effects, [] when unknown) and, for monsters, level, atk, defense, race, attribute.


def _distinct(rng: Rng, cards, count):
    """`count` cards, all different while there are enough of them."""
    picks = rng.sample(cards, min(count, len(cards)))
    while len(picks) < count:
        picks.append(rng.choice(cards))
    return picks


def _effects(rng: Rng, donors, slot):
    """1 whole effect of one donor with `slot`, now and then 1 of another such donor; returns (effects, their donors)."""
    able = [d for d in donors if d["slot"] == slot and d["effects"]]
    if not able:
        return [], []
    first, *rest = _distinct(rng, able, 2)
    givers = [first]
    effects = [rng.choice(first["effects"])]
    if rest and rest[0] is not first and rng.random() < SECOND_EFFECT_CHANCE:
        givers.append(rest[0])
        effects.append(rng.choice(rest[0]["effects"]))
    return [json.loads(json.dumps(effect)) for effect in effects], givers


def _plan(rng: Rng, donors):
    """The kind and slot of the Chimera card, as one random card of the pack: a monster is an Effect Monster, a Spell or
    Trap keeps its own kind of Spell or Trap. Packs without a monster with a Level make a Spell or Trap.
    """
    monsters = [d for d in donors if d["kind"] == "monster" and d.get("level")]
    able = [d for d in donors if d["kind"] != "monster" or monsters]
    if not able:
        return None, None
    pick = rng.choice(able)
    if pick["kind"] == "monster":
        return "monster", MONSTER_SLOT
    return pick["kind"], pick["slot"] or R._SLOT_OF.get(
        (pick["kind"], pick.get("sub")), pick["kind"][0] + "_normal"
    )


def _body(rng: Rng, donors, kind, slot, effects):
    """The shell of a Chimera card: Level, ATK, DEF and the Type/Attribute pair from different monsters of the pack."""
    shell = dict(
        s=slot, f="effect" if kind == "monster" else "", t=[], an=effects, sk=[]
    )
    if kind == "monster":
        monsters = [d for d in donors if d["kind"] == "monster" and d.get("level")]
        level, atk, defense, pair = _distinct(rng, monsters, 4)
        shell["st"] = [level["level"], atk["atk"], defense["defense"]]
        shell["ra"] = [pair["race"], pair["attribute"]]
    return shell


def _name_and_art(rng: Rng, card: Card, donors, givers, log) -> None:
    """The Chimera card's name and art from two other cards of the pack of its kind than the ones that gave its effects
    (fewer when the pack has too few), never a win piece's name; the text is written again with the new name.
    """
    same = [d for d in donors if d["kind"] == card["kind"]] or donors
    taken = {d["id"] for d in givers}
    named = [d for d in same if d["name"] not in R.WIN_PIECE_NAMES]
    if not named:
        return
    name = rng.choice([d for d in named if d["id"] not in taken] or named)
    taken.add(name["id"])
    art = rng.choice(
        [d for d in same if d["id"] not in taken]
        or [d for d in same if d["id"] != name["id"]]
        or same
    )
    card.update(
        name=name["name"], name_from=name["name_from"], art_from=art["art_from"]
    )
    if not card.get("flavor"):
        card["desc"] = R._deal_text(card)
    card["strings"] = R._strings(card)
    log.append(
        f'Chimera Cards: named after "{name["name"]}", art of card {art["art_from"]}'
    )


def chimera(rng: Rng, next_id, used, donors):
    """A Chimera card (a list of cards, as make_card returns) made of the donors' parts, or None."""
    kind, slot = _plan(rng, donors)
    if kind is None:
        return None
    for attempt in range(2 * CHIMERA_TRIES):
        effects, givers = (
            _effects(rng, donors, slot) if attempt < CHIMERA_TRIES else ([], [])
        )
        log = [
            "Chimera Cards: "
            + ("the pack's own effects" if effects else "a random effect")
        ]
        out = deal_shell(
            rng, next_id, used, _body(rng, donors, kind, slot, effects), log
        )
        if out and out[0].get("kind") == kind:
            _name_and_art(rng, out[0], donors, givers, log)
            return out
        if out:
            R.forget(out, used)
    return None


# ---- Reprint Order -----------------------------------------------------------------------------------------------------
# The parts of a randomized card that make its effect: Reprint Order replaces these and nothing else.
EFFECT_KEYS = ("effects", "parts", "data_type", "type", "type_line")


def reprintable(card: Card) -> bool:
    """A randomized card whose effect Reprint Order can print again: an Effect Monster with printed ATK and DEF, or a Spell
    or Trap; never a Fusion or Ritual Monster, a Ritual Spell, a Normal Monster or a piece another card places.
    """
    if card.get("kind") == "monster":
        if card.get("slot") != MONSTER_SLOT or card.get("flavor"):
            return False
        if (card.get("atk") or 0) < 0 or (card.get("defense") or 0) < 0:
            return False
    elif card.get("slot") not in R._SUB_OF:
        return False
    keys = {
        piece["k"]
        for effect in card.get("effects") or [card.get("parts") or {}]
        for category in R.CATEGORIES
        for piece in effect.get(category, [])
    }
    return "set_piece" not in keys and "real_set_piece" not in keys


def _fits(new: Card, card: Card) -> bool:
    """A reprint keeps the card's frame, Level, Type, Attribute, ATK and DEF exactly, and says something new."""
    keep = (
        "kind",
        "slot",
        "frame",
        "level",
        "race",
        "attribute",
        "atk",
        "defense",
        "monster_kind",
    )
    return (
        len(new) == 1
        and all(new[0].get(key) == card.get(key) for key in keep)
        and new[0].get("desc") != card.get("desc")
    )


def reprint(rng: Rng, next_id, used, card: Card):
    """A new effect for `card`: {key: value} for EFFECT_KEYS, or None when no deal fits. The shell comes from a real card of
    the same slot and monster kind, with the card's own stat line and Type/Attribute."""
    tags = {card["monster_kind"]} if card.get("monster_kind") else set()
    shells = [
        sh
        for sh in (R.DECK or {}).get("shells", [])
        if sh["s"] == card["slot"] and set(sh["t"]) - {"flip"} == tags
    ]
    if not shells:
        return None
    for _ in range(REPRINT_TRIES):
        shell = dict(rng.choice(shells))
        if card.get("kind") == "monster":
            shell["st"] = [card["level"], card["atk"], card["defense"]]
            shell["ra"] = [card["race"], card["attribute"]]
        out = deal_shell(rng, next_id, used, shell, [])
        if not out:
            continue
        R.forget(
            out, used
        )  # the dealt card itself never exists: later cards must not name it
        trial = dict(out[0], name=card["name"]) if len(out) == 1 else None
        if trial and not trial.get("flavor"):
            trial["desc"] = R._deal_text(trial)
        if trial and _fits([trial], card):
            return {key: trial[key] for key in EFFECT_KEYS if key in trial}
    return None
