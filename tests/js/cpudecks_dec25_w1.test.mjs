// cpu-decks forum review Dec 25, round 2 (group w1: Bob McGuire, Cyber Commander and Johnny Gale in Tier 1): Mask of Restrict
// held while our own deck needs Tributes, the Level Up! line no longer Tributes a monster as strong as the LV it reaches,
// Share the Pain keeps a Black Dragon's Chick that can bring out the Red-Eyes in hand, and Armed Dragon LV5 sends the
// weakest monster that reaches (its Armed Dragon LV7 last) and Ultimate Obedient Fiend counts as an attacker only when it
// can attack (our only card, empty hand). Hand-built boards ask the CPU policy directly, both seats,
// each rule with a negative and a control case. Code carries "cpu-decks forum review Dec 25 (w1".
//   runtime/ai/node.exe node_modules/vitest/vitest.mjs run tests/js/cpudecks_dec25_w1.test.mjs
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MobileDuel, M, L } from "../../android/web/src/engine/duel.js";
import { smartContext } from "../../android/web/src/ai/smart_policy.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );
const meta = json("android/web/public/content.json"),
  data = json("android/web/public/engine-data.json");
const allCards = [...meta.cards, ...(meta.tokenCards || [])];
const id = (n) => {
  const c = allCards.find((c) => c.name === n);
  if (!c) throw Error("no card " + n);
  return c.id;
};
const DEF_UP = 4,
  DOWN = 8,
  UP = 5;

function board(
  seat,
  {
    turn = 5,
    phase = 4,
    lp = [8000, 8000],
    player = seat,
    relics = [[], []],
    stats = [[], []],
    decks = [12, 12],
  } = {},
) {
  const e = new MobileDuel(allCards);
  Object.assign(e, {
    data,
    lp: [...lp],
    turn,
    player,
    phase,
    events: [],
    visuals: [],
    peak: { turns: 0 },
    pendingSummons: [],
    activeChain: [],
    battleProtected: [false, false],
    tributeSets: new Set(),
    releasedForSet: [0, 0],
    cancelledAttacks: new Map(),
    piercingTurn: {},
    piercingCards: new Map(),
    feedbackStats: new Map(),
    misprintedHands: [new Set(), new Set()],
    misprintedHandStats: [new Map(), new Map()],
    attackLocks: new Map(),
    attacksThisTurn: new Map(),
    aiModifiers: { activeRelics: relics, statRelics: stats, firstPlayer: 0 },
  });
  const zones = [{}, {}];
  e.query = (s, l) => {
    const z = zones[s][l] || [];
    return l === L.MZONE || l === L.SZONE
      ? Array.from(
          { length: l === L.MZONE ? 5 : 6 },
          (_, i) => z.find((c) => c.sequence === i) || null,
        )
      : z;
  };
  const put = (
    name,
    side,
    loc,
    {
      position = loc === L.MZONE ? 1 : loc === L.SZONE ? 10 : 0,
      sequence,
      ...more
    } = {},
  ) => {
    const list = zones[side][loc] || (zones[side][loc] = []);
    const code = id(name),
      d = data[code] || {};
    const c = {
      code,
      controller: side,
      owner: side,
      location: loc,
      sequence: sequence ?? list.length,
      position,
      attack: d.attack,
      defense: d.defense,
      level: d.level,
      attribute: d.attribute,
      race: d.race,
      status: 0,
      ...more,
    };
    list.push(c);
    return c;
  };
  for (const s of [0, 1])
    for (let i = 0; i < decks[s]; i++) put("Kuriboh", s, L.DECK);
  return {
    e,
    put,
    me: seat,
    foe: 1 - seat,
    ctx: (prompt) => smartContext(e, seat, L, prompt),
  };
}
const idle = (seat, more = {}) => ({
  type: M.SELECT_IDLECMD,
  player: seat,
  summons: [],
  monster_sets: [],
  activates: [],
  spell_sets: [],
  special_summons: [],
  pos_changes: [],
  to_bp: true,
  to_ep: true,
  ...more,
});
const chainP = (seat, cards) => ({
  type: M.SELECT_CHAIN,
  player: seat,
  selects: cards,
});

for (const seat of [0, 1]) {
  describe(`cpu-decks Dec 25 w1 (seat ${seat})`, () => {
    it("Mask of Restrict waits while our own deck needs Tributes", () => {
      const make = (ownCards) => {
        const b = board(seat, { player: 1 - seat, phase: 1 }),
          { put, me, foe } = b;
        const mask = put("Mask of Restrict", me, L.SZONE, {
          sequence: 0,
          position: DOWN,
        });
        put("Witty Phantom", me, L.MZONE, { sequence: 0 });
        put("Vorse Raider", foe, L.MZONE, { sequence: 0 });
        for (const [cardName, where] of ownCards) put(cardName, me, where);
        return b.ctx(chainP(me, [mask])).activation(mask, true);
      };
      // A Ritual Spell in hand: Mask would stop our own Ritual Summon.
      expect(make([["Black Magic Ritual", L.HAND]])).toBeLessThan(0);
      // Five cards in the Deck that need a Tribute of ours (Rituals, Level 5+ monsters).
      expect(
        make([
          ["Black Illusion Ritual", L.DECK],
          ["Relinquished", L.DECK],
          ["B. Dragon Jungle King", L.DECK],
          ["Black Tyranno", L.DECK],
          ["Red-Eyes Black Dragon", L.DECK],
        ]),
      ).toBeLessThan(0);
      // Control: four such cards, nothing in hand: Mask goes up as before.
      expect(
        make([
          ["Black Illusion Ritual", L.DECK],
          ["Relinquished", L.DECK],
          ["B. Dragon Jungle King", L.DECK],
          ["Black Tyranno", L.DECK],
        ]),
      ).toBeGreaterThan(0);
    });

    it("the Level Up! line does not Tribute a monster as strong as the LV it reaches", () => {
      const make = (fieldName) => {
        const b = board(seat),
          { put, me, foe } = b;
        put(fieldName, me, L.MZONE, { sequence: 0 });
        const lv6 = put("Horus the Black Flame Dragon LV6", me, L.HAND);
        const levelUp = put("Level Up!", me, L.HAND);
        put("Black Pendant", me, L.HAND);
        put("Horus the Black Flame Dragon LV8", me, L.DECK);
        put("Holograh", foe, L.MZONE, { sequence: 0 });
        return b
          .ctx(
            idle(me, {
              summons: [lv6],
              monster_sets: [lv6],
              spell_sets: [levelUp],
            }),
          )
          .comboChoice(() => true)?.id;
      };
      // Black Luster Soldier (3000) for a 3000 LV8 (the Black Pendant could go on either).
      expect(make("Black Luster Soldier")).not.toBe("level-up");
      // Control: a 1400 Witty Phantom is worth the climb.
      expect(make("Witty Phantom")).toBe("level-up");
    });

    it("Share the Pain keeps a face-up Black Dragon's Chick beside the Red-Eyes in hand", () => {
      const make = (redEyes) => {
        const b = board(seat),
          { put, me, foe } = b;
        const chick = put("Black Dragon's Chick", me, L.MZONE, { sequence: 0 });
        const share = put("Share the Pain", me, L.HAND);
        if (redEyes) put("Red-Eyes Black Dragon", me, L.HAND);
        put("Dark Elf", foe, L.MZONE, { sequence: 0 });
        put("Vorse Raider", foe, L.MZONE, { sequence: 1 });
        return b.ctx(idle(me, { activates: [share, chick] })).activation(share);
      };
      expect(make(true)).toBeLessThan(0);
      // Control: no Red-Eyes in hand, the Chick is cheap fodder.
      expect(make(false)).toBeGreaterThan(0);
    });

    it("Armed Dragon LV5 sends the weakest monster that reaches, its LV7 last", () => {
      const b = board(seat),
        { put, me, foe } = b;
      const lv5 = put("Armed Dragon LV5", me, L.MZONE, { sequence: 0 });
      const king = put("Machine King", me, L.HAND);
      const lv7 = put("Armed Dragon LV7", me, L.HAND);
      put("Bowganian", foe, L.MZONE, { sequence: 0 });
      const ctx = b.ctx(idle(me, { activates: [lv5] }));
      expect(ctx.targetScore("Armed Dragon LV5", king, {})).toBeGreaterThan(
        ctx.targetScore("Armed Dragon LV5", lv7, {}),
      );
    });

    it("Armed Dragon LV5 keeps its LV7 against a small monster", () => {
      const make = (theirs) => {
        const b = board(seat),
          { put, me, foe } = b;
        const lv5 = put("Armed Dragon LV5", me, L.MZONE, { sequence: 0 });
        put("Armed Dragon LV7", me, L.HAND);
        put(theirs, foe, L.MZONE, { sequence: 0 });
        return b.ctx(idle(me, { activates: [lv5] })).activation(lv5);
      };
      expect(make("Giant Germ")).toBeLessThan(0);
      // Control: a 2500 Dark Magician is worth the LV7.
      expect(make("Dark Magician")).toBeGreaterThan(0);
    });

    it("Ultimate Obedient Fiend attacks only as our only card, with an empty hand", () => {
      const make = (extra) => {
        const b = board(seat),
          { put, me, foe } = b;
        const fiend = put("Ultimate Obedient Fiend", me, L.MZONE, {
          sequence: 0,
        });
        if (extra) put(...extra(me));
        put("Rescue Cat", foe, L.MZONE, { sequence: 0 });
        return b.ctx(idle(me)).attackAllowed(fiend, false);
      };
      expect(make((me) => ["Red Gadget", me, L.MZONE, { sequence: 1 }])).toBe(
        false,
      );
      expect(make((me) => ["The Creator", me, L.HAND])).toBe(false);
      expect(
        make((me) => ["Blast Held by a Tribute", me, L.SZONE, { sequence: 0 }]),
      ).toBe(false);
      // Control: alone on our field, nothing in hand.
      expect(make(null)).toBe(true);
    });

    it("Ultimate Obedient Fiend in hand is no lethal summon while the hand keeps other cards", () => {
      const make = (handCards) => {
        const b = board(seat),
          { put, me } = b;
        put("Red Gadget", me, L.MZONE, { sequence: 0 });
        put("Stone Armadiller", me, L.MZONE, { sequence: 1 });
        const fiend = put("Ultimate Obedient Fiend", me, L.HAND);
        for (const cardName of handCards) put(cardName, me, L.HAND);
        return b.ctx(idle(me, { summons: [fiend] })).attackAllowed(fiend, true);
      };
      expect(make(["The Creator"])).toBe(false);
      // Control: its Tributes leave the field and the hand is empty after it.
      expect(make([])).toBe(true);
    });
  });
}
