// Every card's own "Chain sometimes" setting (user, 2026-12-27; BarriaKarl on Discord: some cards, such as Royal
// Oppression, still asked at phase changes). chain-moments.js reads the table that tools/chain_moments.mjs writes from the
// card scripts and assets/data/chain-moments.json; these tests check the table covers the game and the windows of
// well-known cards. The moments follow what players did in 12,415 recorded duels.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OcgHintTiming as Timing } from "../../android/web/vendor/package/dist/index.js";
import { CHAIN_RULES } from "../../android/web/src/generated/chain-moments.js";
import { GAME_MOMENT_NAMES } from "../../android/web/src/duel/chain-moments.js";
import { chainWindowAllowed } from "../../android/web/src/duel/duel-presentation.js";
import { patchContent } from "../../android/web/src/mods/mod-merge.js";
import { gameRules, moduleText } from "../../tools/chain_moments.mjs";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const content = JSON.parse(read("android/web/public/content.json"));
const scripts = JSON.parse(read("android/web/public/scripts.json"));
const byId = new Map(content.cards.map((card) => [card.id, card]));
const byName = new Map(content.cards.map((card) => [card.name, card]));

const TYPE_TRAP = 4;
const TYPE_QUICKPLAY = 0x10000;
const HAND = 0x02;
const MZONE = 0x04;
const SZONE = 0x08;
const FACE_UP = 1;
const FACE_DOWN = 10;
const ME = 0;
const OPPONENT = 1;
const DRAW = 1;
const STANDBY = 2;
const MAIN1 = 4;
const BATTLE = 8;
const MAIN2 = 256;
const END = 512;

// Phase changes and other windows where nothing happened: [name, phase, timing].
const QUIET = [
  ["draw phase", DRAW, Timing.DRAW_PHASE],
  ["normal draw", DRAW, Timing.DRAW | Timing.TOHAND],
  ["standby", STANDBY, Timing.STANDBY_PHASE],
  ["monster set", MAIN1, Timing.MSET],
  ["main 1 ends", MAIN1, Timing.MAIN_END],
  ["battle starts", BATTLE, Timing.BATTLE_START],
  ["battle step", BATTLE, Timing.BATTLE_PHASE],
  ["battle step ends", BATTLE, Timing.BATTLE_STEP_END],
  ["battle ends", BATTLE, Timing.BATTLE_END],
  ["main 2 ends", MAIN2, Timing.MAIN_END],
  ["end phase", END, Timing.END_PHASE],
];

// Does "Chain sometimes" ask about this card in this window?
function asks(name, window = {}) {
  const {
    timing = 0,
    turn = OPPONENT,
    phase = MAIN1,
    chain = [],
    location = SZONE,
    position = FACE_DOWN,
    mode = "sometimes",
    attackers = 1,
    cards = byId,
    legacy = false,
  } = window;
  const code = byName.get(name).id;
  return chainWindowAllowed(
    {
      player: ME,
      selects: [{ code, controller: ME, location, sequence: 0, position }],
      hint_timing: timing,
      hint_timing_other: 0,
    },
    mode,
    chain,
    {
      turnPlayer: turn,
      phase,
      attackers,
      legacy,
      card: (id) => cards.get(Number(id)),
      script: (id) => scripts[`c${id}.lua`],
    },
  );
}
// The quiet windows a card still asks in: "theirs: end phase".
const quietAsks = (name, options = {}) =>
  [ME, OPPONENT].flatMap((turn) =>
    QUIET.filter(([, phase, timing]) =>
      asks(name, { ...options, turn, phase, timing }),
    ).map(([moment]) => `${turn === ME ? "mine" : "theirs"}: ${moment}`),
  );
const link = (name, player, targets) => ({
  code: byName.get(name).id,
  player,
  targets,
});

describe("the table", () => {
  it("is up to date with the cards, scripts and hand-written groups", () => {
    const committed = read("android/web/src/generated/chain-moments.js");
    expect(committed.replace(/\r\n/g, "\n")).toBe(moduleText(gameRules()));
  });

  it("holds every Trap, Quick-Play Spell and quick or trigger effect", () => {
    const listed = new Set(CHAIN_RULES.flatMap(([, , ids]) => ids));
    const chainable = (card) => {
      const script = scripts[`c${card.id}.lua`] || "";
      const type = card.data.type;
      const played =
        type & (TYPE_TRAP | TYPE_QUICKPLAY) &&
        /TYPE_ACTIVATE|aux\.Add\w*Procedure/.test(script);
      return played || /SetType\([^)]*(?:QUICK_O|TRIGGER_O)/.test(script);
    };
    const missing = content.cards.filter(
      (card) => chainable(card) && !listed.has(card.id),
    );
    expect(missing.map((card) => card.name)).toEqual([]);
  });

  it("names only moments the game knows", () => {
    const used = CHAIN_RULES.flatMap(([activate, effect]) =>
      `${activate} ${effect}`.split(" "),
    ).filter(Boolean);
    const names = new Set(used.map((entry) => entry.split(":")[0]));
    expect([...names].filter((n) => !GAME_MOMENT_NAMES.includes(n))).toEqual(
      [],
    );
  });

  it("lists each card once", () => {
    const ids = CHAIN_RULES.flatMap(([, , list]) => list);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("quiet moments", () => {
  it.each([
    "Royal Oppression",
    "Call of the Haunted",
    "Jar of Greed",
    "Scapegoat",
    "Mystical Space Typhoon",
  ])("%s asks only in the opponent's End Phase", (name) => {
    expect(quietAsks(name)).toEqual(["theirs: end phase"]);
  });

  it.each([
    "Waboku",
    "Return from the Different Dimension",
    "Cybernetic Fusion Support",
    "Limiter Removal",
    "Rush Recklessly",
    "Enemy Controller",
  ])("%s does not ask at all", (name) => {
    expect(quietAsks(name)).toEqual([]);
  });

  it("asks for Taunt and Threatening Roar before the opponent can attack", () => {
    for (const name of ["Taunt", "Threatening Roar"]) {
      expect(quietAsks(name)).toEqual(["theirs: main 1 ends"]);
      expect(quietAsks(name, { attackers: 0 })).toEqual([]);
    }
  });

  it("asks for Ring of Destruction early in the opponent's turn", () => {
    expect(quietAsks("Ring of Destruction")).toEqual([
      "theirs: normal draw",
      "theirs: battle starts",
      "theirs: end phase",
    ]);
  });

  it("asks for Magical Hats at the start of the opponent's Battle Phase", () => {
    expect(quietAsks("Magical Hats")).toEqual(["theirs: battle starts"]);
  });

  it("asks for Meteorain at the start of your own Battle Phase", () => {
    expect(quietAsks("Meteorain")).toEqual(["mine: battle starts"]);
  });

  it("asks in the phase a card is made for", () => {
    expect(quietAsks("Super Rejuvenation", { location: HAND })).toEqual([
      "mine: end phase",
      "theirs: end phase",
    ]);
    expect(quietAsks("Thunder of Ruler")).toEqual(["theirs: standby"]);
    expect(quietAsks("Trap Dustshoot")).toEqual(["theirs: standby"]);
    expect(quietAsks("Tour of Doom")).toContain("theirs: standby");
  });
});

describe("the moments that matter", () => {
  it("asks for cards the engine lists only after their event", () => {
    for (const name of [
      "Mirror Force",
      "Torrential Tribute",
      "Bottomless Trap Hole",
      "Solemn Judgment",
      "The Selection",
      "Horn of Heaven",
      "Numinous Healer",
      "Drop Off",
      "Attack and Receive",
      "Appropriate",
      "Michizure",
      "Spell Shield Type-8",
      "Tragedy",
      "Shadow of Eyes",
    ])
      expect(asks(name), name).toBe(true);
  });

  it("asks for optional monster triggers", () => {
    for (const name of ["Pinch Hopper", "Hydrogeddon"])
      expect(asks(name, { location: MZONE, position: FACE_UP }), name).toBe(
        true,
      );
  });

  it("asks for Ring of Destruction at a Summon, an attack and a chain", () => {
    const ring = (window) => asks("Ring of Destruction", window);
    expect(ring({ timing: Timing.SUMMON })).toBe(true);
    expect(ring({ timing: Timing.ATTACK, phase: BATTLE })).toBe(true);
    expect(ring({ chain: [link("Pot of Greed", OPPONENT)] })).toBe(true);
  });

  it("asks for Waboku at the opponent's attack, not at yours", () => {
    const attack = { timing: Timing.ATTACK, phase: BATTLE };
    expect(asks("Waboku", attack)).toBe(true);
    expect(asks("Waboku", { ...attack, turn: ME })).toBe(false);
  });

  it("asks for Jar of Greed and Threatening Roar at the opponent's Summon", () => {
    for (const name of ["Jar of Greed", "Threatening Roar", "Waboku"])
      expect(asks(name, { timing: Timing.SUMMON }), name).toBe(true);
  });

  it("does not ask for defensive cards at your own attack", () => {
    const attack = { timing: Timing.ATTACK, phase: BATTLE, turn: ME };
    for (const name of ["Book of Moon", "Gravity Bind", "Enemy Controller"])
      expect(asks(name, attack), name).toBe(false);
    for (const name of ["Rush Recklessly", "Shrink", "Call of the Haunted"])
      expect(asks(name, attack), name).toBe(true);
  });

  it("asks for stat Traps in the Damage Step, not at the attack", () => {
    for (const name of ["Castle Walls", "Metalmorph"]) {
      const at = (timing) => asks(name, { timing, phase: BATTLE });
      expect(at(Timing.ATTACK), name).toBe(false);
      expect(at(Timing.DAMAGE_STEP), name).toBe(true);
    }
    expect(
      asks("Rush Recklessly", { timing: Timing.ATTACK, phase: BATTLE }),
    ).toBe(true);
  });

  it("asks for a Set Royal Oppression while a monster is being Summoned", () => {
    expect(asks("Royal Oppression", { timing: 0 })).toBe(true);
  });
});

describe("your own Main Phase", () => {
  const mine = { turn: ME, phase: MAIN1 };

  it("does not ask about a card you could click, after your own move", () => {
    const summoned = { ...mine, timing: Timing.SUMMON };
    const drew = { ...mine, chain: [link("Pot of Greed", ME)] };
    for (const name of ["Book of Moon", "Waboku", "Spellbinding Circle"])
      for (const window of [summoned, drew])
        expect(asks(name, window), name).toBe(false);
  });

  it("asks after your own Summon for the cards players use there", () => {
    const summoned = { ...mine, timing: Timing.SUMMON };
    for (const name of [
      "Magical Dimension",
      "Metalmorph",
      "Gift of The Mystical Elf",
      "Call of the Haunted",
      "Mystical Space Typhoon",
      "Rush Recklessly",
    ])
      expect(asks(name, summoned), name).toBe(true);
  });

  it("asks for the cards players chain to their own effects", () => {
    const drew = { ...mine, chain: [link("Pot of Greed", ME)] };
    for (const name of ["Emergency Provisions", "Poison of the Old Man"])
      expect(asks(name, drew), name).toBe(true);
    expect(asks("Mystical Space Typhoon", drew)).toBe(false);
  });

  it("asks when the opponent answers", () => {
    const chain = [link("Pot of Greed", ME), link("Magic Jammer", OPPONENT)];
    expect(asks("Book of Moon", { ...mine, chain })).toBe(true);
  });

  it("asks when your own effect would take the Set card", () => {
    const target = { controller: ME, location: SZONE, sequence: 0 };
    const typhoon = link("Mystical Space Typhoon", ME, [target]);
    expect(asks("Scapegoat", { ...mine, chain: [typhoon] })).toBe(true);
    const storm = link("Heavy Storm", ME);
    expect(asks("Scapegoat", { ...mine, chain: [storm] })).toBe(true);
  });

  it("still offers an ignition effect right after a Summon", () => {
    const monster = { ...mine, location: MZONE, position: FACE_UP };
    const summoned = { ...monster, timing: Timing.SUMMON };
    expect(asks("Cannon Soldier", summoned)).toBe(true);
  });

  it("offers it again once the monster's own trigger has resolved", () => {
    const monster = { ...mine, location: MZONE, position: FACE_UP };
    const resolved = { ...monster, timing: Timing.CHAIN_END };
    for (const name of ["Breaker the Magical Warrior", "Stealth Bird"]) {
      expect(asks(name, resolved), name).toBe(true);
      expect(asks(name, { ...resolved, turn: OPPONENT }), name).toBe(false);
    }
    expect(asks("Cannon Soldier", resolved)).toBe(false);
  });
});

describe("other modes and cards", () => {
  it("keeps Chain always and No chain as they were", () => {
    for (const card of content.cards.filter((c) => c.data.type & TYPE_TRAP)) {
      expect(asks(card.name, { phase: DRAW, mode: "always" })).toBe(true);
      expect(asks(card.name, { phase: DRAW, mode: "never" })).toBe(false);
    }
  });

  it("asks if any of several cards wants the moment", () => {
    const window = (names) =>
      chainWindowAllowed(
        {
          player: ME,
          selects: names.map((name) => ({
            code: byName.get(name).id,
            location: SZONE,
            position: FACE_DOWN,
          })),
          hint_timing: Timing.END_PHASE,
        },
        "sometimes",
        [],
        { turnPlayer: OPPONENT, phase: END, card: (id) => byId.get(id) },
      );
    expect(window(["Waboku", "Limiter Removal"])).toBe(false);
    expect(window(["Waboku", "Jar of Greed"])).toBe(true);
  });

  it("uses the wording rules for a card whose text a mod changed", () => {
    const { id } = byName.get("Waboku");
    const change = { desc: "During the End Phase: Draw 1 card." };
    const files = new Map([
      ["cards/cards.json", JSON.stringify({ change: { [id]: change } })],
    ]);
    const text = new TextEncoder();
    for (const [name, json] of files) files.set(name, text.encode(json));
    const mod = { id: "test", manifest: { id: "test", name: "Test" }, files };
    const patched = patchContent(
      { cards: [{ ...byName.get("Waboku") }], tokenCards: [] },
      [mod],
    );
    expect(patched.cards[0].desc).toBe(change.desc);
    const cards = new Map([[id, patched.cards[0]]]);
    expect(asks("Waboku", { phase: END, cards })).toBe(true);
    expect(asks("Waboku", { phase: END })).toBe(false);
  });
});

// Settings › Gameplay › Legacy Chain Sometimes (user, 2026-12-27): the rules as they were up to 0.2.69.
describe("Legacy Chain Sometimes", () => {
  const legacy = true;

  it("asks where only the old rules did", () => {
    const summoned = { turn: ME, phase: MAIN1, timing: Timing.SUMMON };
    expect(asks("Book of Moon", summoned)).toBe(false);
    expect(asks("Book of Moon", { ...summoned, legacy })).toBe(true);
    const standby = { phase: STANDBY, timing: Timing.STANDBY_PHASE };
    expect(asks("Ring of Destruction", standby)).toBe(false);
    expect(asks("Ring of Destruction", { ...standby, legacy })).toBe(true);
  });

  it("keeps the old rules for cards by name", () => {
    const own = { turn: ME, phase: MAIN1, timing: Timing.SUMMON };
    expect(asks("Metalmorph", { ...own, legacy })).toBe(false);
    const attack = { phase: BATTLE, timing: Timing.ATTACK, legacy };
    expect(asks("Fairy Box", attack)).toBe(true);
    expect(asks("Fairy Box", { ...attack, timing: Timing.DAMAGE_STEP })).toBe(
      false,
    );
    const end = { timing: Timing.MAIN_END, legacy };
    expect(asks("Threatening Roar", end)).toBe(true);
    expect(asks("Threatening Roar", { ...end, attackers: 0 })).toBe(false);
    expect(asks("A Feint Plan", { ...attack, turn: ME })).toBe(false);
    expect(asks("Numinous Healer", { legacy })).toBe(true);
  });

  it("changes nothing on Chain always and No chain", () => {
    expect(asks("Waboku", { mode: "always", legacy })).toBe(true);
    expect(asks("Waboku", { mode: "never", legacy })).toBe(false);
  });
});
