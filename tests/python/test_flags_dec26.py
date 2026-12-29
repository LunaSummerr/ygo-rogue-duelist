"""Review Dec 26: Discord and itch reports after v0.2.68. Heavenly Court's last piece gives its card, Structured Approach is
not offered to decks that buy no cards, and a shiny card is still found when the whole Deck is shiny.
"""

import random

import campaign as g
import campaign_expansion
import content
import storage

YUGI = 0
COPYCAT = next(i for i, c in enumerate(content.CHARACTERS) if c.get("copycat"))
RANDOMIZER = 1  # Copycat's second loadout
SANCTUARY = "The Sanctuary in the Sky"


class LuckyRng(random.Random):
    """Every chance succeeds."""

    def random(self):
        return 0.0


def test_the_last_piece_of_a_fusion_gives_its_card():
    run = g.new_run(YUGI)
    sanctuary = g.BY_NAME[SANCTUARY]["id"]
    for piece in ("halo", "sanctuary_hymn"):
        given = g.acquire_relic(run, piece)
    assert given.count(sanctuary) == 1
    given = g.acquire_relic(run, "herald_of_heaven")
    assert "heavenly_court" in run["artifacts"]
    assert given.count(sanctuary) == 1


def test_structured_approach_needs_a_shop_that_sells_decks():
    run = g.new_run(YUGI)
    assert campaign_expansion.shop_relic_eligible(run, "structured_approach")
    run["character"] = COPYCAT
    assert not campaign_expansion.shop_relic_eligible(run, "structured_approach")
    run["variant"] = RANDOMIZER
    assert campaign_expansion.shop_relic_eligible(run, "structured_approach")


def test_a_fully_shiny_deck_turns_a_card_of_the_pool_shiny():
    profile = {"shiny_cards": [1, 2]}
    assert storage.roll_shiny(profile, [1, 2], [1, 2, 3], LuckyRng()) == 3
    assert profile["shiny_cards"] == [1, 2, 3]
    assert storage.roll_shiny(profile, [1, 2], [3], LuckyRng()) is None


def test_a_deck_card_comes_before_the_rest_of_the_pool():
    assert storage.roll_shiny({"shiny_cards": [1]}, [1, 2], [3], LuckyRng()) == 2
