// Mod Maker custom card import (Pending input item 69, Dec 27): Synchro and Xyz Monsters are imported, and a Fusion
// Monster's materials and a Ritual Spell's monster are read from the cards' texts for the cards the game builds.
import { beforeAll, describe, expect, it } from "vitest";
import { loadMaker } from "./helpers/maker_blocks.mjs";

const TIMEOUT = 60000;
// Custom cards get IDs of the mod's own (201,000,000 and up): the game builds them, so they need materials.
const OWN_ID = 201000101;
let maker, summons;
beforeAll(async () => {
  maker = await loadMaker();
  summons = await import("../../mod-maker/import-summons.js");
}, TIMEOUT);

// A card lookup by exact name over a few known cards.
const KNOWN = [
  { id: 21844576, name: "Elemental HERO Avian", type: "Effect Monster" },
  { id: 58932615, name: "Elemental HERO Burstinatrix", type: "Effect Monster" },
  { id: 5405694, name: "Black Luster Soldier", type: "Ritual Monster" },
];
const findCard = (name) => KNOWN.find((card) => card.name === name) || null;

describe("Fusion Materials from the card's text", () => {
  it("reads named cards", () => {
    expect(
      summons.readMaterials(
        '"Elemental HERO Avian" + "Elemental HERO Burstinatrix"\nAn effect.',
        findCard,
      ),
    ).toEqual([
      { k: "code", v: 21844576 },
      { k: "code", v: 58932615 },
    ]);
  });
  it("reads counted kinds, Types, Attributes and archetypes", () => {
    expect(
      summons.readMaterials(
        '1 "Elemental HERO" monster + 1 FIRE monster + 2 Dragon monsters',
        findCard,
      ),
    ).toEqual([
      { k: "arch", v: "Elemental HERO" },
      { k: "attr", v: "FIRE" },
      { k: "race", v: "Dragon" },
      { k: "race", v: "Dragon" },
    ]);
    expect(
      summons.readMaterials("2 Level 4 or lower monsters", findCard),
    ).toEqual([{ k: "low" }, { k: "low" }]);
  });
  it("leaves a line it cannot read", () => {
    expect(
      summons.readMaterials(
        '"Nobody Knows Me" + "Elemental HERO Avian"',
        findCard,
      ),
    ).toBeNull();
    expect(
      summons.readMaterials("When this card is Summoned: draw 1.", findCard),
    ).toBeNull();
  });
});

describe("filling the imported cards", () => {
  it("gives built cards materials and a Ritual Spell its monster, and skips scripted ones", () => {
    const fusion = {
      id: OWN_ID,
      name: "Flame Wingman Copy",
      type: "Fusion Monster",
      desc: '"Elemental HERO Avian" + "Elemental HERO Burstinatrix"',
    };
    const scripted = { ...fusion, id: OWN_ID + 1 };
    const spell = {
      id: OWN_ID + 2,
      name: "Black Luster Ritual Copy",
      type: "Spell Card",
      race: "Ritual",
      desc: 'This card is used to Ritual Summon "Black Luster Soldier".',
    };
    const unknown = {
      id: OWN_ID + 3,
      name: "Mystery Ritual",
      type: "Spell Card",
      race: "Ritual",
      desc: "Ritual Summon a monster.",
    };
    const left = summons.fillSummons(
      [fusion, scripted, spell, unknown],
      (card) => card !== scripted,
      findCard,
    );
    expect(fusion.materials).toHaveLength(2);
    expect(scripted.materials).toBeUndefined();
    expect(spell.ritual_for).toBe(5405694);
    expect(left).toEqual([expect.stringContaining("Mystery Ritual")]);
  });
  it("finds the Ritual Monster that names its Spell", () => {
    const monster = {
      id: OWN_ID + 4,
      name: "Own Ritual Knight",
      type: "Ritual Monster",
      desc: 'You can Ritual Summon this card with "Knight Rite".',
    };
    const spell = {
      id: OWN_ID + 5,
      name: "Knight Rite",
      type: "Spell Card",
      race: "Ritual",
      desc: "Tribute monsters whose total Levels equal 8 or more.",
    };
    summons.fillSummons([monster, spell], () => true, findCard);
    expect(spell.ritual_for).toBe(OWN_ID + 4);
  });
});

describe("Synchro and Xyz types", () => {
  it("are Maker card types and EDOPro rows keep them", async () => {
    const { MONSTER_TYPES } = await import("../../mod-maker/schemas.js");
    expect(MONSTER_TYPES).toEqual(
      expect.arrayContaining([
        "Synchro Monster",
        "Synchro Tuner Monster",
        "Xyz Monster",
      ]),
    );
    const row = (type) => ({
      id: 1,
      name: "X",
      desc: "",
      type,
      race: 1,
      attribute: 1,
      level: 4,
      atk: 0,
      def: 0,
    });
    expect(maker.edopro.edoproCard(row(0x2021)).type).toBe("Synchro Monster");
    expect(maker.edopro.edoproCard(row(0x3021)).type).toBe(
      "Synchro Tuner Monster",
    );
    expect(maker.edopro.edoproCard(row(0x800021)).type).toBe("Xyz Monster");
  });
});
