// Dec 26 (UI ideas 15.1 and 69.1): the key cards of a deck (src/deck/key-cards.js) on the Saved decks window.
import { describe, expect, it } from "vitest";
import { deckSlotsMarkup } from "../../android/web/src/deck/deck-slots.js";
import { keyCards } from "../../android/web/src/deck/key-cards.js";

const MONSTER = 0x21,
  SPELL = 2,
  TRAP = 4,
  FUSION = 0x41;
const WARRIOR = "1",
  DRAGON = "8192";
const MONSTER_REBORN = 83764718; // an Ultra card (one copy per deck)
const card = (id, type, attack = 0, race = "0") => ({
  id,
  data: { type, attack, race },
});
const CARDS = new Map(
  [
    card(1, MONSTER, 1700, WARRIOR),
    card(2, MONSTER, 1400, WARRIOR),
    card(3, MONSTER, 1000, WARRIOR),
    card(4, MONSTER, 2000, DRAGON),
    card(5, SPELL),
    card(6, TRAP),
    card(7, FUSION, 2600, WARRIOR),
    card(MONSTER_REBORN, SPELL),
  ].map((entry) => [entry.id, entry]),
);
const lookup = (id) => CARDS.get(id);

describe("keyCards", () => {
  it("puts the deck's own Type before a borrowed stronger monster, then an Ultra Spell", () => {
    const deck = [3, 3, 2, 1, 1, 4, 5, 6, MONSTER_REBORN];
    expect(keyCards(deck, lookup, 4)).toEqual([1, 2, 4, MONSTER_REBORN]);
  });
  it("shows each card once and fills up with what the deck has", () => {
    expect(keyCards([5, 5, 6], lookup, 4)).toEqual([5, 6]);
    expect(keyCards([1, 1, 2], lookup, 4)).toEqual([1, 2]);
    expect(keyCards([1, 5, 6], lookup, 4)).toEqual([1, 5, 6]);
  });
  it("skips cards this game does not know", () => {
    expect(keyCards([99, 1], lookup, 4)).toEqual([1]);
    expect(keyCards([], lookup, 4)).toEqual([]);
  });
});

describe("Saved decks window", () => {
  const pool = [1, 2, 4, 5, 7];
  const markup = (selected) =>
    deckSlotsMarkup({
      run: { deck_slots: [pool.map((id, index) => [index, id]), null, null] },
      pool,
      selected,
      lookup,
      image: (id) => `art/${id}`,
      action: (label, name, attrs) =>
        `<button data-do="${name}" ${attrs}>${label}</button>`,
    });
  it("shows each deck's best Main Deck cards and its counts", () => {
    const html = markup([0, 1]);
    expect([...html.matchAll(/art\/(\d+)/g)].map((m) => +m[1])).toEqual([
      1, 2, 4, 5,
    ]);
    expect(html).toContain("4 main");
    expect(html).toContain("1 Extra");
  });
  it("offers Load and Replace on another deck, and nothing on the deck in use", () => {
    expect(markup([0, 1])).toContain('data-do="deck-slot-load" data-slot="0"');
    expect(markup([0, 1])).toContain(">Replace<");
    const current = markup([0, 1, 2, 3, 4]);
    expect(current).toContain("Same as now");
    expect(current).not.toContain("deck-slot-load");
    expect(current).not.toContain(">Replace<");
  });
  it("offers to save the deck in an empty slot, unless there is nothing to save", () => {
    expect(markup([0]).match(/>Save deck</g)).toHaveLength(2);
    expect(markup([]).match(/disabled>Save deck</g)).toHaveLength(2);
  });
});
