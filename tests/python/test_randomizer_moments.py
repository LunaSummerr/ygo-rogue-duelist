"""Randomized effects that could never happen, or did not do what they say (user, Dec 26: 10,000 randomized cards read and
played): the checks of effect_moments.py, what the deal refuses with them, and the wording fixes that came with them.
"""

import random
import re
import sys
from pathlib import Path
from types import SimpleNamespace

import effect_moments
import pytest
import randomizer as R

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/randomizer_audit"))
import cards as audit_cards  # noqa: E402

LUA = (
    (ROOT / "assets/data/randomizer/randomizer.lua")
    .read_text(encoding="utf8")
    .replace("\r", "")
)
BATCH_SIZE = 400
BATCH_SEED = 20261226


def parts(conds=(), costs=(), acts=(), limits=()):
    """The pieces of one effect, from block names or full pieces."""
    named = lambda items: [{"k": x} if isinstance(x, str) else x for x in items]
    return {
        "conds": named(conds),
        "costs": named(costs),
        "acts": named(acts),
        "limits": named(limits),
        "others": [],
    }


DAMAGE = {"k": "damage", "n": 500}
TRIBUTE_ONE = {
    "k": "tribute_sel",
    "n": 1,
    "side": "you",
    "zone": "mzone",
    "kind": "monster",
    "filter": "1 monster you control",
}
DESTROY_TARGET = {
    "k": "move_target",
    "side": "opp",
    "zone": "mzone",
    "kind": "monster",
    "n": 1,
    "to": "destroy",
    "filter": "1 monster your opponent controls",
}

NEVER = {
    "your phase on the opponent's turn": parts(["standby", "opp_turn"], acts=[DAMAGE]),
    "an opponent's attack on your turn": parts(
        ["opp_attack", "your_turn"], acts=[DAMAGE]
    ),
    "in the GY and in Attack Position": parts(
        ["battle_destroyed", "self_attack_position"], acts=[DAMAGE]
    ),
    "in the GY and it destroyed monsters": parts(
        ["battle_destroyed", {"k": "kills", "n": 1}], acts=[DAMAGE]
    ),
    "in the hand and not Summoned this turn": parts(
        ["not_summoned_this_turn"], ["discard_self_hand"], [DAMAGE]
    ),
    "Summoned and not Summoned this turn": parts(
        ["not_summoned_this_turn", "summoned_this_turn"], acts=[DAMAGE]
    ),
    "attacked in Defense, in Attack Position": parts(
        ["attacked_while_defense", "self_attack_position"], acts=[DAMAGE]
    ),
    "the same condition twice": parts(
        ["standby_empty_hand", "hand_empty"], acts=[DAMAGE]
    ),
    "over as soon as it starts": parts(["end_phase"], acts=["indes_battle_turn"]),
    "the End Phase in the End Phase": parts(
        ["end_phase"], acts=["neko_mane_end_phase"]
    ),
    "this Battle Phase in the Standby Phase": parts(
        ["standby"], acts=["gray_wing_extra_attack"]
    ),
    "counts what nothing destroyed": parts(
        ["battle_destroyed"], acts=["ss_hand_up_to_destroyed"]
    ),
    "the ATK of no target": parts(["sent_to_gy"], acts=["damage_target_atk_opp"]),
    "your field is empty, then a monster you control": parts(
        costs=["sanctity_banish"], acts=["machine_duplication"]
    ),
    "your hand is empty, then a card from it": parts(
        costs=["sanctity_banish"], acts=["shuffle_hand_draw_same"]
    ),
    "no cards in your hand, but it discards one": parts(
        ["hand_empty"], [{"k": "discard", "n": 1}], [DAMAGE]
    ),
    "the only monster, but it targets another": parts(
        ["opp_attacks_this_card", "only_your_monster"], acts=["dreamsprite_redirect"]
    ),
    "the last LP its condition allows": parts(
        [{"k": "lp_max", "n": 1000}], [{"k": "lp", "n": 1000}], [DAMAGE]
    ),
    "more LP to pay than its condition allows": parts(
        [{"k": "lp_max", "n": 1000}], [{"k": "lp", "n": 1500}], [DAMAGE]
    ),
    "this card is banished, then gains ATK": parts(
        ["battled"], acts=["banish_battle_participants", "self_atk_double"]
    ),
    "doubled until the End Phase, in the End Phase": parts(
        ["end_phase"], acts=["double_base_atk_then_destroy_end_phase"]
    ),
    "in the GY since last turn, but used on the field": parts(
        ["battle_destroyed_last_turn"], acts=[DAMAGE]
    ),
    "in the GY since last turn, but just destroyed": parts(
        ["battle_destroyed", "battle_destroyed_last_turn"], acts=["ss_self_gy"]
    ),
    "gains ATK on the field while it is banished": parts(
        costs=["bazoo_banish_gy"],
        acts=["bazoo_gain_atk", "ss_self_banished_dino_boost"],
    ),
    "your opponent's Normal Summon on your turn": parts(
        ["opp_normal_summon", "your_turn"], acts=[DAMAGE]
    ),
    "this card is Tributed, then its ATK is switched": parts(
        costs=["tribute_self"], acts=["self_swap_base_atk_def"]
    ),
    "this card is discarded and Tributed": parts(
        costs=["discard_self_hand", "tribute_self"], acts=[DAMAGE]
    ),
    "a Tribute overwrites the number banished": parts(
        costs=["skull_lair_banish", TRIBUTE_ONE], acts=["skull_lair_destroy"]
    ),
    "counts banished cards, but discards": parts(
        costs=["dragon_bead_discard"], acts=["skull_lair_destroy"]
    ),
    "counts a cost it does not have": parts(
        costs=["discard"], acts=["virus_cannon_mill"]
    ),
    "a condition its Lua ignores": parts(
        [{"k": "gy_monsters", "n": 2}], acts=["sacred_phoenix_nephthys"]
    ),
}


@pytest.mark.parametrize("name", NEVER)
def test_effect_that_never_happens_is_refused(name):
    slot = "s_normal" if {"k": "sanctity_banish"} in NEVER[name]["costs"] else "m_main"
    assert R._text_problem(NEVER[name], slot) or R._phase_contradiction(
        NEVER[name], slot
    )


FINE = {
    "your phase on your turn": parts(["standby", "your_turn"], acts=[DAMAGE]),
    "destroyed, with an LP condition": parts(
        ["battle_destroyed", "lp_low"], acts=[DAMAGE]
    ),
    "a FLIP on the opponent's turn": parts(["flip", "opp_turn"], acts=[DAMAGE]),
    "draws after its hand is empty": parts(
        ["hand_empty"], acts=[{"k": "draw", "n": 2}]
    ),
    "your opponent's Normal Summon on their turn": parts(
        ["opp_normal_summon", "opp_turn"], acts=[DAMAGE]
    ),
    "comes back from the GY a turn after its battle": parts(
        ["standby", "battle_destroyed_last_turn"], acts=["ss_self_gy"]
    ),
    "less LP than its condition allows": parts(
        [{"k": "lp_max", "n": 1000}], [{"k": "lp", "n": 500}], [DAMAGE]
    ),
    "a target, then damage": parts(["summoned"], acts=[DESTROY_TARGET, DAMAGE]),
}


@pytest.mark.parametrize("name", FINE)
def test_effect_that_can_happen_stays(name):
    assert R._text_problem(FINE[name], "m_main") is None
    assert R._phase_contradiction(FINE[name], "m_main") is None


def test_every_real_effect_passes():
    for shell in R.DECK["shells"]:
        for effect in shell["an"]:
            pieces = {cat: effect.get(cat, []) for cat in R.CATEGORIES}
            event = R._event(pieces)
            assert not effect_moments.clash(
                R.CONDS[event].get("text", "") if event else "",
                R._state_texts(pieces, shell["s"]),
                *R._step_texts(pieces, shell["s"]),
            ), effect


def test_target_goes_first():
    assert R._target_first([DAMAGE, DESTROY_TARGET]) == [DESTROY_TARGET, DAMAGE]
    negate = [{"k": next(iter(R.COUNTER_ACTS))}, DESTROY_TARGET]
    assert R._target_first(negate) == negate


def test_actions_with_different_timings_have_none_in_common():
    acts = [{"k": "kazejin_zero_attacker"}, {"k": "negate_trap_activation_destroy"}]
    assert R._event_need(acts) == set()


def test_summoned_monster_limits_must_overlap():
    timing = "When your opponent Normal Summons 1 monster with {} or more ATK"
    banish = "banish the Summoned monster(s) with 1000 or less ATK"
    assert effect_moments.clash(timing.format(1500), [], "", banish)
    assert not effect_moments.clash(timing.format(1000), [], "", banish)


def test_a_phase_after_except_is_not_its_timing():
    timing = "during either player's turn, except during Main Phase 2 or the End Phase"
    action = "your monsters cannot be destroyed by battle this turn"
    assert effect_moments.clash(timing, [], "", action) is None
    assert effect_moments.clash("During the End Phase", [], "", action)


def test_whole_card_rule_is_never_one_step_of_an_effect():
    """Soul Exchange has no action in the Lua, only a whole effect: beside another action the card failed to load."""
    assert R._rule_as_a_step(parts(acts=[DESTROY_TARGET, "soul_exchange"]))
    assert not R._rule_as_a_step(parts(acts=["soul_exchange"]))
    assert not R._rule_as_a_step(parts(acts=[DESTROY_TARGET, DAMAGE]))


def test_atk_per_tribute_brings_its_tribute():
    """ "gains 1000 ATK for each monster Tributed" gained nothing without the cost that Tributes."""
    assert R.ACTS["self_atk_per_tributed"]["needs"] == ("tribute_sel_up_to",)
    alone = parts(acts=[{"k": "self_atk_per_tributed", "n": 1000}])
    assert R.problem(alone, "m_main")


def test_extra_deck_summon_names_a_fusion_monster():
    """ "Special Summon 1 'Acid Crawler' from your Extra Deck" named a Normal Monster, never in the Extra Deck."""

    def dealer(*frames):
        cards = [
            {"id": i, "name": f"Card {i}", "kind": "monster", "frame": frame}
            for i, frame in enumerate(frames, 1)
        ]
        return SimpleNamespace(made=cards, rng=random.Random(BATCH_SEED))

    piece = next(
        piece
        for piece in R.DECK["bags"]["activated|acts"]
        if piece["k"] == "ss_extra_sel"
    )
    named = dict(piece)
    assert R._swap_names(dealer("normal", "fusion", "effect"), named, 0)
    assert named["codes"] == [2]
    assert not R._swap_names(dealer("normal", "effect"), dict(piece), 0)


def test_damage_step_condition_is_not_dealt():
    """Its text says "is changing during the Damage Step"; its Lua allows almost any time."""
    pieces = [
        piece
        for shell in R.DECK["shells"]
        for effect in shell["an"]
        for piece in effect.get("conds", [])
    ] + R.DECK["bags"]["activated|conds|state"]
    assert "metalmorph_damage_step" not in {piece["k"] for piece in pieces}


def test_lists_of_pieces_keeping_a_number_match_the_lua():
    keeps, reads = r"\be:SetLabel(?:Object)?\(", r"\be:GetLabel(?:Object)?\("
    blocks = {}
    for table in ("Cost", "Act"):
        inline = re.search(rf"^R\.{table}=\{{\n(.*?)^\}}", LUA, re.M | re.S)
        blocks[table] = dict(
            re.findall(r"^\t(\w+)=(.*?)(?=^\t\w|\Z)", inline[1], re.M | re.S)
            if inline
            else ()
        )
        blocks[table].update(
            re.findall(rf"^R\.{table}\.(\w+)=(.*?)(?=^\S|\Z)", LUA, re.M | re.S)
        )

    def keys(table, pattern):
        return {key for key, body in blocks[table].items() if re.search(pattern, body)}

    assert keys("Cost", keeps) == R.COSTS_KEEPING_A_NUMBER
    assert keys("Act", keeps) == R.ACTS_KEEPING_A_NUMBER
    assert keys("Act", reads) - keys("Act", keeps) == R.ACTS_READING_THE_NUMBER


def test_flip_token_effect_says_flip():
    effect = {
        "kind": "activated",
        "whole": True,
        **parts(
            ["flip"],
            acts=[
                {"k": "token_ss", "filter": '"Poisonous Snake Token"'},
                {"k": "token_battle_destroyed_burn", "n": 500},
            ],
        ),
    }
    text = R._one_effect_text(effect, {"slot": "m_main", "name": "X"})
    assert text.startswith("FLIP: Special Summon 1")


def _lua_body(kind, key):
    """The last definition of R.<kind>.<key> in randomizer.lua, or None."""
    found = list(re.finditer(rf"\nR\.{kind}\.{key}=", LUA))
    if not found:
        return None
    start = found[-1].end()
    return LUA[start : LUA.find("\nR.", start)]


def test_condition_lists_match_the_lua():
    """RULES_READING_STATES and AURAS_IGNORING_STATES say what the Lua does (reg's fifth argument is the condition)."""
    for key in {**R.ACTS, **R.AURAS}:
        rule = _lua_body("Rule", key)
        if rule is not None:
            head = re.match(r"\{[^\n]*?reg=function\(([^)]*)\)", rule)
            names = [name.strip() for name in head.group(1).split(",")] if head else []
            reads = len(names) > 4 and re.search(rf"\b{names[4]}\b", rule[head.end() :])
            assert bool(reads) == (key in effect_moments.RULES_READING_STATES), key
            continue
        aura = _lua_body("Aura", key)
        own = aura and "RegisterEffect(" in aura and not re.search(r"\be:SetCode", aura)
        assert bool(own) == (key in effect_moments.AURAS_IGNORING_STATES), key


def test_count_limits_use_the_original_code():
    """GetCode returns two codes on a card also treated as a named one; SetCountLimit takes the second for a flag."""
    assert not re.search(r"SetCountLimit\([^\n]*GetCode\(\)\)", LUA)


def test_dealt_cards_have_no_impossible_effect():
    for card in audit_cards.batch(BATCH_SIZE, BATCH_SEED):
        for effect in card.get("effects") or []:
            if effect.get("whole") or effect.get("kind") == "rule":
                continue
            pieces = {cat: effect.get(cat, []) for cat in R.CATEGORIES}
            if pieces["acts"]:
                assert not R._unclear_target(pieces["acts"], card["slot"]), card["desc"]
                assert not R._missing_earlier_action(pieces["acts"], card["slot"])
