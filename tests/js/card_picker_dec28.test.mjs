// The Card Picker offers every card that fits the search (user, 2026-12-28), not only the first 60 (choice-relics-ui.js).
import { beforeEach, expect, it, vi } from "vitest";

// The picker's module listens for clicks on the page as it loads.
vi.stubGlobal("document", { addEventListener() {} });
const { cardPick, cardPickMatches } =
  await import("../../android/web/src/relics/choice-relics-ui.js");

const TYPE_MONSTER = 1,
  TYPE_TRAP = 4;
const card = (id, name, type = TYPE_MONSTER, desc = "") => ({
  id,
  name,
  desc,
  data: { type },
});
const many = Array.from({ length: 300 }, (_, i) =>
  card(1000 + i, `Monster ${String(299 - i).padStart(3, "0")}`),
);
const content = {
  cards: [
    ...many,
    card(1, "Kuriboh"),
    card(2, "A Trap", TYPE_TRAP, "Send 1 Kuriboh to the GY."),
    card(190000050, "Ancient Treasure"),
    card(191000001, "A randomized card"),
  ],
};
const names = () => cardPickMatches(content).map((x) => x.name);

beforeEach(() => Object.assign(cardPick, { q: "", type: "all" }));

it("lists the whole card pool by name, without Ancient Treasure and randomized cards", () => {
  expect(names()).toHaveLength(302);
  expect(names().slice(0, 3)).toEqual(["A Trap", "Kuriboh", "Monster 000"]);
});
it("puts cards with the word in their name before cards with it in their text", () => {
  cardPick.q = "kuriboh";
  expect(names()).toEqual(["Kuriboh", "A Trap"]);
});
it("keeps to the chosen card type", () => {
  cardPick.type = "trap";
  expect(names()).toEqual(["A Trap"]);
});
