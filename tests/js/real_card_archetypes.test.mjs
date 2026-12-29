// Real cards of the game in a mod's archetypes, on top of their own (user, Dec 26; a mod's "The Wicked" with the game's
// The Wicked Worm Beast): cards/cards.json "change": {"<card ID>": {"archetypes": [names or set codes]}}.
import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  addedArchetypes,
  joinArchetypes,
  modArchetypes,
  patchCampaign,
  patchContent,
  patchEngineData,
} from "../../android/web/src/mods/mod-merge.js";
import { addedArchetypeLines } from "../../android/web/src/cards/card-inspection.js";
import { MobileDuel } from "../../android/web/src/engine/duel.js";
import { ROOT } from "./helpers/block_duel.mjs";
import { loadMaker } from "./helpers/maker_blocks.mjs";

const WORM_BEAST = 6285791; // The Wicked Worm Beast: "Worm" (0x3e)
const DREADROOT = 62180201; // The Wicked Dreadroot: no archetype
const FOUR = 900300001; // a made-up card in 4 archetypes already
const WORM = 0x3e;
const RED_EYES = 0x3b;
const WICKED = 0xa57;
const TIMEOUT = 60000;
const LOAD_TIMEOUT = 180000; // the Maker's modules and data, on a busy disk

const read = (file) =>
  fs.readFileSync(path.join(ROOT, file), "utf8").replace(/^\uFEFF/, "");
const json = (file) => JSON.parse(read(file));
const mod = (id, cards) => ({
  id,
  manifest: { id, name: id },
  trusted: true,
  files: new Map([
    ["cards/cards.json", new TextEncoder().encode(JSON.stringify(cards))],
  ]),
});
const wicked = (ids = [WORM_BEAST]) =>
  mod("wicked", {
    archetypes: [{ name: "The Wicked", code: "0xa57" }],
    change: Object.fromEntries(
      ids.map((id) => [id, { archetypes: ["The Wicked"] }]),
    ),
  });
const row = (id, setcodes, name = "Card " + id) => ({
  id,
  name,
  desc: "",
  type: "Effect Monster",
  data: { code: id, setcodes, type: 0x21 },
});

describe("a real card in a mod's archetype", () => {
  it("keeps its own set codes and gets the added one after them", () => {
    const data = {
      [WORM_BEAST]: { code: WORM_BEAST, setcodes: [WORM] },
      [DREADROOT]: { code: DREADROOT, setcodes: [] },
    };
    patchEngineData(data, [wicked()]);
    expect(data[WORM_BEAST].setcodes).toEqual([WORM, WICKED]);
    expect(data[DREADROOT].setcodes).toEqual([]);
  });

  it("is in it in every file the game reads, and only while the mod is on", () => {
    const files = () => ({
      "data/era-cards.json": JSON.stringify([row(WORM_BEAST, [WORM])]),
      "data/custom-cards.json": "[]",
      "data/archetypes.json": JSON.stringify({ archetypes: [] }),
    });
    const patched = patchCampaign(files(), [wicked()]);
    expect(JSON.parse(patched["data/era-cards.json"])[0].data.setcodes).toEqual(
      [WORM, WICKED],
    );
    // relics ("set:The Wicked") read the archetype's code by its name
    expect(JSON.parse(patched["data/archetypes.json"]).archetypes).toEqual([
      expect.objectContaining({ name: "The Wicked", setcode: WICKED }),
    ]);
    expect(patchCampaign(files(), [])).toMatchObject(files());
    const content = { cards: [row(WORM_BEAST, [WORM])], archetypes: [] };
    patchContent(content, [wicked()]);
    expect(content.cards[0].data.setcodes).toEqual([WORM, WICKED]);
    expect(content.cards[0].added_archetypes).toEqual(["The Wicked"]);
  });

  it("takes EDOPro archetypes by name or code, and says what is no archetype", () => {
    const problems = [];
    const added = addedArchetypes(
      [
        mod("m", {
          change: { 5: { archetypes: ["red-eyes", "0x4", "0x12345"] } },
        }),
      ],
      problems,
    );
    expect(added.get(5).map(({ code, name }) => [code, name])).toEqual([
      [RED_EYES, "Red-Eyes"],
      [4, "Amazoness"],
    ]);
    expect(problems).toHaveLength(1);
  });

  it("makes a new archetype from a name no card of the mod has", () => {
    const own = modArchetypes([
      mod("m", { change: { [WORM_BEAST]: { archetypes: ["Shadow Knight"] } } }),
    ]);
    expect(own.map(([, name]) => name)).toEqual(["Shadow Knight"]);
  });

  it("counts two mods on one card, up to 4 set codes, and names what is left out", () => {
    const other = mod("other", {
      change: { [WORM_BEAST]: { atk: 1500, archetypes: [RED_EYES] } },
    });
    const problems = [];
    const content = {
      cards: [row(WORM_BEAST, [WORM]), row(FOUR, [1, 2, 3, 5], "Crowded")],
    };
    patchContent(content, [wicked([WORM_BEAST, FOUR, 12345]), other], problems);
    expect(content.cards[0].data.setcodes).toEqual([WORM, WICKED, RED_EYES]);
    expect(content.cards[0].atk).toBe(1500);
    expect(content.cards[1].data.setcodes).toEqual([1, 2, 3, 5]);
    expect(content.cards[1].added_archetypes).toBeUndefined();
    expect(problems.join("\n")).toMatch(/"Crowded" is in 4 .*"The Wicked"/);
    expect(problems.join("\n")).toMatch(/card 12345 is not in the game/);
  });

  it("gives no place to an archetype the card is in already", () => {
    const hero = { code: 0x8 };
    expect(joinArchetypes([0x3008], [hero])).toEqual({
      codes: [0x3008],
      joined: [],
      left: [],
    });
  });

  it("is added to an EDOPro card the mod brings by its ID as well", () => {
    const data = { 777: { code: 777, setcodes: [WORM], type: 0x21, alias: 0 } };
    const add = { ...row(777, []), data: undefined, archetypes: ["Red-Eyes"] };
    patchEngineData(data, [mod("m", { add: [add] })]);
    expect(data[777].setcodes).toEqual([WORM, RED_EYES]);
  });

  it("says so under the card's text, in every language", () => {
    const line = addedArchetypeLines({
      added_archetypes: ["The Wicked", "Ice"],
    });
    expect(line).toContain(
      '(This card is always treated as a "The Wicked" card.)',
    );
    expect(line).toContain('as an "Ice" card');
    expect(addedArchetypeLines({ added_archetypes: ["<b>"] })).toContain(
      "&lt;b&gt;",
    );
    expect(addedArchetypeLines({})).toBe("");
    const folder = path.join(ROOT, "assets/data/i18n/ui");
    const languages = fs
      .readdirSync(folder)
      .filter((name) => /^[a-z]{2}(-tw)?\.json$/.test(name));
    expect(languages).toHaveLength(12);
    for (const name of languages)
      for (const article of ["a", "an"])
        expect(
          json(`assets/data/i18n/ui/${name}`)[
            `(This card is always treated as ${article} "{0}" card.)`
          ],
          name,
        ).toContain("{0}");
  });
});

describe("in the duel engine", () => {
  const FILLER = 13039848; // Giant Soldier of Stone
  // How many monsters in the player's Deck are "The Wicked" and "Worm" monsters, by the engine's own Card.IsSetCard.
  async function counted(mods) {
    const content = json("android/web/public/content.json");
    const scripts = json("android/web/public/scripts.json");
    const duel = await new MobileDuel([
      ...content.cards,
      ...content.tokenCards,
    ]).init([
      patchEngineData(json("android/web/public/engine-data.json"), mods),
      scripts,
    ]);
    const lua = `do local e=Effect.GlobalEffect() e:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS) e:SetCode(EVENT_STARTUP)
e:SetOperation(function() local n=function(code) return Duel.GetMatchingGroupCount(function(c) return c:IsSetCard(code) end,0,LOCATION_DECK+LOCATION_HAND,0,nil) end
Duel.SetLP(0,1000+n(${WICKED})*100+n(${WORM})*10) end) Duel.RegisterEffect(e,0) end`;
    const deck = Array(37).fill(FILLER);
    duel.start(
      [...deck, WORM_BEAST, WORM_BEAST, WORM_BEAST],
      deck,
      8000,
      8000,
      5,
      12345,
      [],
      [],
      lua,
      0,
    );
    return duel.lp[0];
  }
  it(
    "IsSetCard sees the added code, and nothing without the mod",
    async () => {
      expect(await counted([wicked()])).toBe(1000 + 300 + 30);
      expect(await counted([])).toBe(1000 + 30);
    },
    TIMEOUT,
  );
});

describe("in the Mod Maker", () => {
  let maker, archetypes, list;
  beforeAll(async () => {
    maker = await loadMaker();
    archetypes = await import("../../mod-maker/archetypes.js");
    list = await import("../../mod-maker/archetype-list.js");
  }, LOAD_TIMEOUT);
  it(
    "puts cards in an archetype and out of it, the way the game reads them",
    async () => {
      const { game, store } = maker;
      archetypes.setArchetypeRows(json("mod-maker/data/archetypes.json"));
      archetypes.setGameSetcodes(game.cardSetcodes);
      const own = { id: 201000001, name: "Wicked Fan", type: "Effect Monster" };
      const file = {
        archetypes: [{ name: "The Wicked", code: "0xa57" }],
        add: [own],
        change: { [DREADROOT]: { atk: 4100 } },
      };
      store.project.files["cards/cards.json"] = file;
      for (const id of [WORM_BEAST, DREADROOT, own.id])
        expect(list.putIn("The Wicked", id)).toBe(true);
      expect(list.pickedCards("The Wicked")).toEqual([
        own.id,
        WORM_BEAST,
        DREADROOT,
      ]);
      const shown = archetypes.addedToCard(WORM_BEAST, file.change[WORM_BEAST]);
      expect(shown.official.map(({ name }) => name)).toEqual(["Worm"]);
      expect(shown.joined).toEqual([{ code: WICKED, name: "The Wicked" }]);
      const data = { [WORM_BEAST]: { setcodes: [WORM] } };
      patchEngineData(data, [mod("made", file)]);
      expect(data[WORM_BEAST].setcodes).toEqual(
        [...shown.official, ...shown.joined].map(({ code }) => code),
      );
      // a full card is refused
      archetypes.setGameSetcodes({ [FOUR]: [1, 2, 3, 5] });
      expect(list.putIn("The Wicked", FOUR)).toBe(false);
      expect(file.change[FOUR]).toBeUndefined();
      list.removeArchetype("The Wicked");
      expect(file).toEqual({
        add: [own],
        change: { [DREADROOT]: { atk: 4100 } },
      });
      expect(archetypes.ownArchetypes()).toEqual([]);
    },
    TIMEOUT,
  );
});
