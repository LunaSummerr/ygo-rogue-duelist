"""The last wording pass over a randomized card's text (game/cards/randomizer.py, _tidy)."""

import pytest
import randomizer as R


@pytest.mark.parametrize(
    "text, tidied",
    [
        (
            "Change to Defense Position all face-up monsters on the field, draw 1 card, then gain 500 LP.",
            "Change all face-up monsters on the field to Defense Position, draw 1 card, then gain 500 LP.",
        ),
        (
            "Change to Attack Position all face-down monsters on the field, Special Summon 1 Token, then draw 1 card.",
            "Change all face-down monsters on the field to Attack Position, Special Summon 1 Token, then draw 1 card.",
        ),
    ],
)
def test_a_position_change_ends_before_the_next_action(text, tidied):
    assert R._tidy(text) == tidied


@pytest.mark.parametrize("types", ["Beast", "Beast, Dragon, and Fish"])
def test_a_doubled_owner_is_said_once(types):
    text = R._tidy(f"Your {types} monsters you control gain 200 ATK.")
    assert text == f"{types} monsters you control gain 200 ATK."


@pytest.mark.parametrize("pile", ["Deck", "GY"])
def test_a_pile_keeps_its_owner_before_an_action_on_monsters(pile):
    text = f"Add 1 Spell from your {pile} to your hand, then destroy all monsters you control."
    assert R._tidy(text) == text
