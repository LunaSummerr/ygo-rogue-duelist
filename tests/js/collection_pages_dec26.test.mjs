// Dec 26: the Collection's Cards, Packs and Relics pages (UI ideas 66.3, 67.3, 68.2): letters of the A-Z strip, the
// endless card list that draws only what is near, and the groups behind the jump buttons.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  letterOf,
  lettersOf,
  nameOrder,
} from "../../android/web/src/collection/letter-index.js";
import { letterBar } from "../../android/web/src/collection/letter-bar.js";
import { startCardList } from "../../android/web/src/collection/card-list.js";
import {
  PACK_KINDS,
  deckKind,
  groupedList,
  listGroups,
  packKind,
} from "../../android/web/src/collection/list-groups.js";
import { relicEffectGroup } from "../../android/web/src/relics/relic-collection.js";

const packs = JSON.parse(
  readFileSync(new URL("../../assets/data/packs.json", import.meta.url)),
);

describe("letters of the A-Z strip", () => {
  it("files English names under their first letter, digits and signs under #", () => {
    expect(letterOf("Dark Magician")).toBe("D");
    expect(letterOf("7 Colored Fish")).toBe("#");
    expect(letterOf("'Clown' Party")).toBe("#");
  });
  it("puts accented letters with their plain one", () => {
    expect(letterOf("Émissaire des Ténèbres", "fr")).toBe("E");
    expect(letterOf("İblis", "tr")).toBe("I");
    expect(letterOf("Ölkönig", "de")).toBe("O");
  });
  it.each([
    ["ガイア・ザ・フィアース・ナイト", "ja", "カ"],
    ["みつこぶラクーダ", "ja", "マ"],
    ["ヴォルカニック", "ja", "ア"],
    ["魔導戦士", "ja", "漢"],
    ["７", "ja", "#"],
    ["삼봉 낙타", "ko", "ㅅ"],
    ["까마귀", "ko", "ㄱ"],
    ["龙骑士", "zh", "L"],
    ["暗黑", "zh-tw", "A"],
    ["أفعى", "ar", "ا"],
    ["XYZ-Dragon Cannon", "ko", "A–Z"],
  ])("%s (%s) is under %s", (name, language, letter) => {
    expect(letterOf(name, language)).toBe(letter);
  });

  it("lists only letters with cards, in name order", () => {
    const cards = ["Zoa", "Blue-Eyes White Dragon", "7", "Big Koala"].map(
        (name, id) => ({ id, name }),
      ),
      order = nameOrder(cards);
    expect(lettersOf(cards, order)).toEqual(["#", "B", "Z"]);
    expect(lettersOf([cards[0]], order)).toEqual(["Z"]);
    expect(order.rank.get(3)).toBeLessThan(order.rank.get(1));
    expect(nameOrder(cards)).toBe(order);
  });
  it("shows no strip for a single letter", () => {
    expect(letterBar(["Z"])).toBe("");
    expect(letterBar(["A", "B"]).match(/data-letter=/g)).toHaveLength(2);
  });
});

// A list box as small as the module needs: tiles stand in rows of COLUMNS, and the observers answer when told to.
const COLUMNS = 4,
  ROW_HEIGHT = 100;
describe("endless card list", () => {
  let observers;
  beforeEach(() => {
    observers = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(run, options) {
          Object.assign(this, { run, options, watched: new Set() });
          observers.push(this);
        }
        observe(target) {
          this.watched.add(target);
        }
        unobserve(target) {
          this.watched.delete(target);
        }
        disconnect() {
          this.watched.clear();
        }
      },
    );
    vi.stubGlobal("getComputedStyle", () => ({
      gridTemplateColumns: Array(COLUMNS).fill("90px").join(" "),
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  function list(count, options = {}) {
    const children = [];
    const parse = (html) =>
      html
        .split("|")
        .filter(Boolean)
        .map((name) => ({
          name,
          dataset: {},
          get offsetTop() {
            return Math.floor(children.indexOf(this) / COLUMNS) * ROW_HEIGHT;
          },
          remove() {
            children.splice(children.indexOf(this), 1);
          },
        }));
    const grid = {
      children,
      offsetTop: 0,
      insertAdjacentHTML: (where, html) =>
        where === "beforeend"
          ? children.push(...parse(html))
          : children.unshift(...parse(html)),
      set innerHTML(html) {
        children.splice(0, children.length, ...parse(html));
      },
    };
    const ends = ["start", "end"].map((listEnd) => ({ dataset: { listEnd } }));
    const box = {
      isConnected: true,
      scrollTop: 0,
      get scrollHeight() {
        return Math.ceil(children.length / COLUMNS) * ROW_HEIGHT;
      },
      querySelector: () => grid,
      querySelectorAll: () => ends,
    };
    const run = startCardList(box, {
      count,
      tile: (index) => `card ${index}|`,
      ...options,
    });
    const endObserver = observers.find((one) => one.watched.has(ends[0]));
    return {
      box,
      run,
      names: () => children.map((child) => child.name),
      firstOnShow: () =>
        children.find((child) => child.offsetTop >= box.scrollTop).name,
      reach: (listEnd) =>
        endObserver.run([
          {
            isIntersecting: true,
            target: ends.find((end) => end.dataset.listEnd === listEnd),
          },
        ]),
    };
  }

  it("starts with one part of the list and adds the next at its end", () => {
    const page = list(2000);
    const drawn = page.names().length;
    expect(drawn).toBeLessThan(100);
    page.reach("end");
    expect(page.names().length).toBeGreaterThan(drawn);
    expect(page.names()).toEqual(
      page.names().map((_, index) => `card ${index}`),
    );
    page.reach("start");
    expect(page.names()[0]).toBe("card 0");
  });
  it("draws a short list whole and nothing for an empty one", () => {
    const page = list(7);
    page.reach("end");
    expect(page.names()).toHaveLength(7);
    expect(list(0).names()).toHaveLength(0);
  });
  it("jumps to a letter without drawing what lies before it", () => {
    const letters = [];
    const page = list(2000, {
      letterAt: (index) => (index < 1001 ? "A" : "B"),
      onLetter: (letter) => letters.push(letter),
    });
    page.run.showLetter("B");
    expect(page.names().length).toBeLessThan(200);
    // Card 1001 shares its row with card 1000: whole rows stay whole.
    expect(page.firstOnShow()).toBe("card 1000");
    expect(letters.at(-1)).toBe("B");
  });
  it("keeps the cards on show in place when earlier ones are added", () => {
    const page = list(2000);
    page.run.showEnd();
    const seen = page.firstOnShow();
    page.reach("start");
    expect(page.firstOnShow()).toBe(seen);
  });
  it("never keeps the whole list drawn, however far it is scrolled", () => {
    const page = list(2000);
    let most = 0;
    for (let step = 0; step < 60; step++) {
      page.box.scrollTop = page.box.scrollHeight - 2 * ROW_HEIGHT;
      const seen = page.firstOnShow();
      page.reach("end");
      expect(page.firstOnShow()).toBe(seen);
      most = Math.max(most, page.names().length);
    }
    expect(page.names().at(-1)).toBe("card 1999");
    expect(most).toBeLessThan(700);
    for (let step = 0; step < 60; step++) page.reach("start");
    expect(page.names()[0]).toBe("card 0");
    expect(page.names().length).toBeLessThan(700);
  });
  it("comes back to the same spot when it is drawn again", () => {
    const page = list(2000);
    page.run.showEnd();
    const place = page.run.place();
    const again = list(2000, { place });
    expect(again.names()).toEqual(page.names());
    expect(again.box.scrollTop).toBe(place.scrollTop);
  });
});

describe("pack kinds", () => {
  it("every pack of the game has one of the game's own kinds", () => {
    const kinds = new Set(packs.map(packKind));
    expect([...kinds].sort()).toEqual(
      [
        "English sets",
        "Japanese sets",
        "Custom packs",
        "Character packs",
        "Video game packs",
      ].sort(),
    );
    for (const kind of kinds) expect(PACK_KINDS).toContain(kind);
  });
  it("keeps the game's custom packs and the duelists' packs apart", () => {
    const kindOf = (id) => packKind(packs.find((pack) => pack.id === id));
    expect(kindOf("CUSTOM-STINKERS")).toBe("Custom packs");
    expect(kindOf("DRAFT-YAMI-YUGI")).toBe("Character packs");
  });
  it("gives packs from mods their own heading, whatever region they name", () => {
    expect(packKind({ id: "MY-PACK", region: "EN" })).toBe("Packs from mods");
    expect(packKind({ id: "MY-PACK-2" })).toBe("Packs from mods");
  });
  it("tells Starter and Structure Decks apart", () => {
    expect(deckKind({ name: "Structure Deck: Zombie Madness" })).toBe(
      "Structure Decks",
    );
    expect(deckKind({ name: "EX Starter Box: Yugi" })).toBe("Starter Decks");
  });
  it("draws headings in the page's order, with a jump button for each", () => {
    const groups = listGroups(
      [
        { id: 1, group: "Custom packs" },
        { id: 2, group: "English sets" },
        { id: 3, group: "Custom packs" },
      ],
      PACK_KINDS,
    );
    expect(groups.map(({ name, rows }) => [name, rows.length])).toEqual([
      ["English sets", 1],
      ["Custom packs", 2],
    ]);
    const html = groupedList(groups, ({ id }) => `<b>${id}</b>`, "Kinds", "");
    expect(html.match(/data-jump="[^"]+"/g)).toEqual([
      'data-jump="English sets"',
      'data-jump="Custom packs"',
    ]);
    expect(html).toContain(
      'data-jump-target="Custom packs">Custom packs</h3><b>1</b><b>3</b>',
    );
    expect(groupedList([], () => "", "Kinds", "nothing")).toContain("nothing");
  });
});

describe("relic groups", () => {
  it.each([
    [
      "Once per Duel, you can Fusion Summon a monster from your Extra Deck.",
      "Fusion",
    ],
    ["Each time you Ritual Summon, draw 1 card.", "Draw / search"],
    ["Once per turn: Special Summon 1 monster from your GY.", "Summoning"],
    ["Your Main Deck can contain up to 500 cards.", "Deck"],
    ["Cards that would be sent to the GY are banished instead.", "Graveyard"],
    [
      "Your monsters in your hand, Deck, GY, and on the field become DARK.",
      "Other",
    ],
    ["Your opponent cannot take control of monsters you control.", "Other"],
    ["Monsters you control gain 200 ATK.", "ATK Increase"],
  ])("%s -> %s", (text, group) => {
    expect(relicEffectGroup("any", text)).toBe(group);
  });
});
