// Pending input Dec 27, item 24: two mods adding the same card ID both load, and the card of the mod later in the load
// order wins ("Anime level god cards" + "Rogue Duelist Expanded" used to refuse the later mod).
import { describe, expect, it } from "vitest";
import { modCards } from "../../android/web/src/mods/mod-merge.js";

const SAME_ID = 900400001;
const OTHER_ID = 900400002;
const mod = (id, cards) => ({
  id,
  manifest: { id, name: id },
  trusted: true,
  files: new Map([
    ["cards/cards.json", new TextEncoder().encode(JSON.stringify(cards))],
  ]),
});
const card = (id, name, atk, packs) => ({
  id,
  name,
  desc: "",
  type: "Normal Monster",
  race: "Dragon",
  attribute: "LIGHT",
  level: 4,
  atk,
  defense: 0,
  packs,
});

describe("item 24: the same card from two mods", () => {
  const first = mod("anime-gods", {
    add: [
      card(SAME_ID, "God Card (anime)", 4000, ["gods"]),
      card(OTHER_ID, "Other", 100),
    ],
  });
  const second = mod("expanded", {
    add: [card(SAME_ID, "God Card (expanded)", 3000, ["expanded"])],
  });

  it("keeps one card, from the later mod, in the earlier one's place", () => {
    const problems = [];
    const { added } = modCards([first, second], problems);
    expect(problems).toEqual([]);
    expect(added.map(({ card }) => card.id)).toEqual([SAME_ID, OTHER_ID]);
    expect(added[0].card.name).toBe("God Card (expanded)");
    expect(added[0].card.atk).toBe(3000);
    expect(added[0].mod.id).toBe("expanded");
  });
  it("follows the load order", () => {
    const { added } = modCards([second, first]);
    expect(added.find(({ card }) => card.id === SAME_ID).card.name).toBe(
      "God Card (anime)",
    );
  });
  it("leaves the card in the packs both mods name", () => {
    const { added } = modCards([first, second]);
    expect(added[0].placement.packs).toEqual(["gods", "expanded"]);
  });
});
