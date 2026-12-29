// Pending input Dec 27, item 51a: with Thousand-Hand Rite the Ritual Monsters wait in its Extra Deck, so the deck editor's
// Main Deck count (deck-minimum.js mainDeckCount, as campaign.main_deck_count) leaves them out.
import { describe, expect, it } from "vitest";
import { mainDeckCount } from "../../android/web/src/deck/deck-minimum.js";

const RITUAL_MONSTER = { data: { type: 0x81 } };
const NORMAL_MONSTER = { data: { type: 0x11 } };
const RITUAL_SPELL = { data: { type: 0x82 } };
const FUSION_MONSTER = { data: { type: 0x41 } };
const CARDS = {
  1: RITUAL_MONSTER,
  2: NORMAL_MONSTER,
  3: RITUAL_SPELL,
  4: FUSION_MONSTER,
};
const run = (artifacts) => ({
  artifacts,
  pool: [1, 1, 2, 3, 4],
  selected: [0, 1, 2, 3, 4],
});
const cardOf = (id) => CARDS[id];

describe("item 51a: Main Deck count with Thousand-Hand Rite", () => {
  it("counts Ritual Monsters as Main Deck cards without the relic", () => {
    expect(mainDeckCount(run([]), cardOf)).toBe(4);
  });
  it("leaves them out with it; Ritual Spells still count", () => {
    expect(mainDeckCount(run(["thousand_hand_rite"]), cardOf)).toBe(2);
  });
});
