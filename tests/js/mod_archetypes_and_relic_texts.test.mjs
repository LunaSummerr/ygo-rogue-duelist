// The Mod Maker's list of every custom archetype, its official set codes for EDOPro cards, and a mod's relic
// translations in the Maker and in the game (user and Makiki Maki on Discord, Dec 26).
import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { relicTranslations } from "../../android/web/src/mods/mod-merge.js";
import { ROOT } from "./helpers/block_duel.mjs";
import { loadMaker } from "./helpers/maker_blocks.mjs";

const LOAD_TIMEOUT = 180000; // the Maker's modules and data, on a busy disk
const GIVEN = 0xa57;
const RED_EYES = 0x3b;
const REAL_CARD = 777; // stands for an EDOPro card the game does not have
const json = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file)));

let maker, archetypes, list, translations;
beforeAll(async () => {
  maker = await loadMaker();
  archetypes = await import("../../mod-maker/archetypes.js");
  list = await import("../../mod-maker/archetype-list.js");
  translations = await import("../../mod-maker/translations.js");
}, LOAD_TIMEOUT);
const setCards = (file) =>
  (maker.store.project.files["cards/cards.json"] = file);

describe("the list of custom archetypes", () => {
  const rows = () => json("mod-maker/data/archetypes.json");

  it("has set codes, where they come from, counts, and the required mods'", () => {
    archetypes.setArchetypeRows([
      ...rows(),
      [0xa60, "Night Crew", 1, "Crew Mod", true],
    ]);
    setCards({
      archetypes: [{ name: "The Wicked", code: "0xa57" }, "Shadow Knight"],
      add: [
        {
          id: 201000001,
          name: "Shadow Knight Captain",
          type: "Effect Monster",
        },
        { id: 201000002, name: "Night Crew Cook", type: "Effect Monster" },
      ],
      change: { 6285791: { archetypes: ["The Wicked"] } },
    });
    const all = archetypes.customArchetypes();
    expect(
      all.map(({ name, mod, given, clash }) => [name, mod, given, clash]),
    ).toEqual([
      ["The Wicked", "", true, []],
      ["Shadow Knight", "", false, []],
      ["Night Crew", "Crew Mod", true, []],
    ]);
    const counts = list.archetypeCounts();
    expect(all.map(({ code }) => counts.get(code))).toEqual([1, 1, 1]);
  });

  it("marks two names on one set code, a required mod's too", () => {
    archetypes.setArchetypeRows([
      ...rows(),
      [GIVEN, "Night Crew", 1, "Crew Mod", true],
    ]);
    setCards({ archetypes: [{ name: "The Wicked", code: "0xa57" }] });
    expect(archetypes.customArchetypes().map(({ clash }) => clash)).toEqual([
      ["Night Crew"],
      ["The Wicked"],
    ]);
    // a required mod's code is not one of EDOPro's, which would be refused
    expect(archetypes.archetypeCodeProblem(GIVEN)).toBeFalsy();
    expect(archetypes.archetypeCodeProblem(RED_EYES)).toMatch(/EDOPro/);
    archetypes.setArchetypeRows(rows());
  });
});

describe("a real card without archetypes", () => {
  const edoCards = new Map([
    [REAL_CARD, { type: 0x21, alias: 0, setcodes: [RED_EYES] }],
  ]);
  it("gets its official ones and keeps the rest of its data", () => {
    const cards = [
      { id: REAL_CARD, name: "Old import" },
      { id: REAL_CARD, name: "Own data", data: { type: 0x11, setcodes: [] } },
      { id: REAL_CARD, name: "Has some", data: { setcodes: [4] } },
      { id: 201000001, name: "Made up" },
    ];
    expect(maker.edopro.giveOfficialArchetypes(cards, edoCards)).toBe(2);
    expect(cards.map(({ data }) => data)).toEqual([
      { type: 0x21, setcodes: [RED_EYES] },
      { type: 0x11, setcodes: [RED_EYES] },
      { setcodes: [4] },
      undefined,
    ]);
    // a second pass finds nothing left to do
    expect(maker.edopro.giveOfficialArchetypes(cards, edoCards)).toBe(0);
  });
});

describe("a relic's translations", () => {
  const FRENCH = ["Dîme de tempête", "Au début du duel : gagnez 1000 LP."];
  const artifacts = {
    storm_tithe: ["Storm Tithe", 80, "At the start of the Duel: Gain 1000 LP."],
  };
  const mods = [
    {
      files: new Map([
        [
          "i18n/fr.json",
          new TextEncoder().encode(
            JSON.stringify({
              relics: { storm_tithe: FRENCH, gone: ["X", "Y"] },
            }),
          ),
        ],
      ]),
    },
  ];

  it("follow a new key, and come back with Undo", () => {
    const { files } = maker.store.project;
    files["i18n/fr.json"] = { relics: { storm_tithe: FRENCH } };
    files["i18n/ar.json"] = { relics: { storm_tithe: ["ضريبة", ""] } };
    translations.moveTranslations("relics", "storm_tithe", "tithe");
    expect(files["i18n/fr.json"].relics).toEqual({ tithe: FRENCH });
    expect(files["i18n/ar.json"].relics).toEqual({ tithe: ["ضريبة", ""] });
    const undo = translations.dropTranslations("relics", "tithe");
    expect(files["i18n/fr.json"].relics).toEqual({});
    undo();
    expect(translations.savedTexts("relics", "tithe", "fr")).toEqual(FRENCH);
  });

  it("have a place for each of the game's 12 languages", () => {
    const languages = fs
      .readdirSync(path.join(ROOT, "assets/data/i18n/ui"))
      .filter((name) => /^[a-z]{2}(-tw)?\.json$/.test(name))
      .map((name) => name.replace(".json", ""));
    expect([...maker.store.LANGUAGES].sort()).toEqual(languages.sort());
  });

  it("are matched to the English texts by the relic's key", () => {
    expect(relicTranslations(mods, "fr", artifacts)).toEqual({
      "Storm Tithe": FRENCH[0],
      [artifacts.storm_tithe[2]]: FRENCH[1],
    });
    expect(relicTranslations(mods, "de", artifacts)).toEqual({});
  });

  it("are shown in the game, also after a change of language", async () => {
    globalThis.localStorage ??= { getItem: () => null, setItem() {} };
    globalThis.MutationObserver ??= class {
      observe() {}
      disconnect() {}
    };
    globalThis.document = {
      documentElement: { style: {}, dataset: {}, setAttribute() {} },
      querySelector: () => null,
      querySelectorAll: () => [],
      title: "",
    };
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ ui: {} }),
    });
    const i18n = await import("../../android/web/src/core/i18n.js");
    i18n.setModTexts((lang) => relicTranslations(mods, lang, artifacts));
    for (const [lang, name] of [
      ["fr", FRENCH[0]],
      ["de", "Storm Tithe"],
      ["fr", FRENCH[0]],
    ]) {
      await i18n.setLanguage(lang, { remember: false });
      expect(i18n.t("Storm Tithe")).toBe(name);
    }
  });
});
