"""The user's picks of 2026-12-27 from the randomizer relic ideas (D:/Codex Exports/Relic ideas/randomizer-relics-2026-12-27):

- #2 Reprint Order, reworked by the user: after each Duel you win, choose 1 randomized card in your card pool and its
  effect is printed again (the new effect is final). Offered only once the card pool holds a randomized card it can
  reprint. The window: reprint-order-window-2026-12-27 (approved mockup); choice-relics-ui.js and mobile.js draw it.
- Chimera Cards, the user's own relic: each pack you open holds 1 more randomized card made of the parts of the cards in
  that pack (card_remix.chimera).
- #10 Corrupted Ink (shadow relic): singles cost 30% less, and each card bought as a single or pulled from a booster pack
  may be a randomized card of the same card kind instead.

Hooks: content installs ROWS; approved_relics adds CURSED, CURSED_PARTS, price_factor and eligible; campaign_expansion
calls eligible, pack_opened (open_shop_pack, so X-Ray Glasses shows the same cards), single_bought and after_victory;
relics_dec9b's card choice asks for the Reprint Order card (reprint_choice, reprint). None of them has a duel script.
Randomized cards made outside a Random Pack are not shared with a Tag partner, so these are never offered in Tag.
"""

import random

from game_types import Rng, Run

REPRINT_ORDER = "reprint_order"
CHIMERA_CARDS = "chimera_cards"
CORRUPTED_INK = "cursed_corrupted_ink"

# key, name, price, rules text, illustration (card name), tag
ROWS = [
    (
        REPRINT_ORDER,
        "Reprint Order",
        90,
        "After each Duel you win: You can choose 1 randomized card in your card pool; its effect is printed again. It keeps its name, Level, Type, Attribute, ATK and DEF.",
        "Spell Reproduction",
        "other",
    ),
    (
        CHIMERA_CARDS,
        "Chimera Cards",
        90,
        "Each booster pack you open contains 1 additional randomized card, made from the parts of the cards in that pack: its name, art, Level, Type, Attribute, ATK, DEF and effects.",
        "Chimera the Flying Mythical Beast",
        "economy",
    ),
]
KEYS = frozenset(key for key, *_ in ROWS)
# Shadow relics (approved_relics.CURSED rows: number, key, name, text, illustration).
CURSED = [
    (
        93,
        "corrupted_ink",
        "Corrupted Ink",
        "Single-card prices are reduced by 30%. Each card you buy as a single or pull from a booster pack has a 1 in 3 chance to be replaced by a randomized card of the same card kind (Monster, Spell or Trap) and rarity.",
        "Fiend's Mirror",
    ),
]
CURSED_PARTS = {
    CORRUPTED_INK: (
        "Single-card prices are reduced by 30%.",
        "Each card you buy as a single or pull from a booster pack has a 1 in 3 chance to be replaced by a randomized card of the same card kind (Monster, Spell or Trap) and rarity.",
    ),
}
# Never in a Draft: they work on the shop, the packs and the card pool (draft_relics.NOT_IN_DUEL).
NOT_IN_DUEL = (REPRINT_ORDER, CHIMERA_CARDS, CORRUPTED_INK)

INK_PRICE = 0.7  # single-card price factor per copy of Corrupted Ink
INK_ODDS = 3  # 1 in INK_ODDS cards is replaced
RARE_TIER = 3  # singles of this price tier or above (single_prices.tier) are rare: their replacement has a rare block
PREMIUM_SLOT = (
    -1
)  # a booster's premium (rare) card is its last one (campaign_expansion.open_pack)
REPRINT_PICK = "reprint_pick"  # run key: the cards Reprint Order offers after a win ({'cards': [...]})
REPRINT_KIND = "reprint_order"  # the card choice's kind (relics_dec9b.pending_choice)


def install(artifact) -> None:
    """Register the relics of ROWS with the relic table (artifact is the relic builder it is given)."""
    for key, name, price, text, art, tag in ROWS:
        artifact(key, name, price, text, art, "dec27_" + key, 0, tag)


def effect(kind: str):
    """These relics have no duel script: '' for their kinds, None for any other."""
    if kind in ("dec27_" + key for key in KEYS) or kind == "approved_corrupted_ink":
        return ""
    return None


def _copies(run: Run, key: str) -> int:
    import approved_relics as ar

    return ar.copies(run, key)


def eligible(run: Run, key: str):
    """False when this file's relic `key` cannot be offered to the run, None for other keys. Never in Tag; Chimera Cards and
    Corrupted Ink need a run that buys cards (Corrupted Ink not the Randomizer loadout, whose cards are all randomized);
    Reprint Order needs a randomized card it can reprint in the card pool."""
    if key not in KEYS and key != CORRUPTED_INK:
        return None
    if run.get("history_mode") == "tag":
        return False
    import campaign_expansion
    import random_cards

    if key == REPRINT_ORDER:
        return bool(random_cards.reprint_choices(run))
    if not campaign_expansion.buys_cards(run):
        return False
    return not (key == CORRUPTED_INK and random_cards.has_pool(run))


def price_factor(run: Run) -> float:
    """Corrupted Ink's single-card discount (approved_relics.price)."""
    return INK_PRICE ** _copies(run, CORRUPTED_INK)


def _inked(run: Run, cid: int, rare: bool, rng: Rng):
    """Corrupted Ink: the card ids that take card `cid`'s place (itself, or 1 in INK_ODDS a randomized card)."""
    import random_cards

    if random_cards.is_random(cid) or rng.randrange(INK_ODDS):
        return [cid]
    return random_cards.like(run, cid, rare, rng) or [cid]


def pack_opened(run: Run, item, cards, rng: Rng = random):
    """The cards a bought shop pack gives with these relics: Corrupted Ink may replace each card (once per copy), then
    each copy of Chimera Cards adds 1 card made of the pack's parts."""
    import random_cards

    out = list(cards)
    for _ in range(_copies(run, CORRUPTED_INK)):
        last = len(out) + PREMIUM_SLOT
        out = sum((_inked(run, cid, i == last, rng) for i, cid in enumerate(out)), [])
    for _ in range(_copies(run, CHIMERA_CARDS)):
        out += random_cards.chimera_card(run, cards, rng)
    return out


def single_bought(run: Run, item, obtained, rng: Rng = random):
    """The cards a bought single gives under Corrupted Ink (each copy may replace it). Records the replacement in
    run['last_inked'] for the client: [{'id': the single, 'cards': what came instead}].
    """
    import single_prices

    run["last_inked"] = []
    if item.get("kind") != "single" or not _copies(run, CORRUPTED_INK):
        return obtained
    out = list(obtained)
    for _ in range(_copies(run, CORRUPTED_INK)):
        out = sum(
            (
                _inked(run, cid, single_prices.tier(cid) >= RARE_TIER, rng)
                for cid in out
            ),
            [],
        )
    if out != list(obtained):
        run["last_inked"] = [dict(id=item["id"], cards=out)]
    return out


def after_victory(run: Run) -> None:
    """Reprint Order: after a win, the randomized cards it may reprint wait for the player's choice (one choice per win,
    whatever the copies)."""
    import random_cards

    run.pop(REPRINT_PICK, None)
    if not _copies(run, REPRINT_ORDER) or run.get("history_mode") == "tag":
        return
    cards = random_cards.reprint_choices(run)
    if cards:
        run[REPRINT_PICK] = dict(cards=cards)


def reprint_choice(run: Run):
    """The waiting Reprint Order choice (relics_dec9b.pending_choice), or None."""
    cards = (run.get(REPRINT_PICK) or {}).get("cards")
    return dict(kind=REPRINT_KIND, cards=list(cards), left=1) if cards else None


def reprint(run: Run, card: int, rng: Rng = random):
    """The player's Reprint Order choice (relics_dec9b.choose): card 0 skips it. Returns {'id', 'old', 'new'} for the
    result window, or {'id', 'old': text, 'new': None} when no new effect could be printed.
    """
    import random_cards

    run.pop(REPRINT_PICK, None)
    if not card:
        return None
    texts = random_cards.reprint(run, card, rng)
    old = random_cards.text_of(card)
    return dict(
        id=card, old=texts[0] if texts else old, new=texts[1] if texts else None
    )
