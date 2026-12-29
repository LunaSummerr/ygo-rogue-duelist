// Pending input 2026-12-27 (items 33, 34, 37): CPU rules the user approved after head-to-head sims. Hand-built boards ask
// the CPU policy directly, for both seats, each rule with a control case and its A/B switch (cpuReviewRules) off.
//   runtime/ai/node.exe node_modules/vitest/vitest.mjs run tests/js/pending_dec27_cpu.test.mjs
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
  DOWN = 8;
const PHASE_BATTLE_STEP = 0x10,
  PHASE_MAIN2 = 0x100,
  PHASE_END = 0x200;

// A duel bridge with hand-placed cards (the harness of flags_dec23_cpu.test.mjs).
function board(
  seat,
  { turn = 5, phase = 4, lp = [8000, 8000], player = seat, rules = {} } = {},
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
    aiModifiers: {
      activeRelics: [[], []],
      statRelics: [[], []],
      firstPlayer: 0,
    },
    cpuReviewRules: rules,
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
  for (let i = 0; i < 12; i++) {
    put("Kuriboh", 0, L.DECK);
    put("Kuriboh", 1, L.DECK);
  }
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
const at = (c) => ({
  controller: c.controller,
  location: c.location,
  sequence: c.sequence,
});
const off = (rule, seat) => ({ [rule]: { [seat]: false } });

for (const seat of [0, 1]) {
  describe(`pending input Dec 27 CPU (seat ${seat})`, () => {
    it("item 33: Change of Heart kills their Reaper on the Nightmare", () => {
      const make = (rules, reaper = "Reaper on the Nightmare") => {
        const b = board(seat, { rules }),
          { e, put, me, foe } = b;
        const target = put(reaper, foe, L.MZONE, { sequence: 0 });
        put("Celtic Guardian", me, L.MZONE, { sequence: 0, position: DEF_UP });
        const heart = put("Change of Heart", me, L.HAND);
        const s = b.ctx(idle(me, { activates: [heart] }));
        e.effect = { code: heart.code, player: me };
        return {
          use: s.activation(heart, false),
          pick: s.targetScore("Change of Heart", target, {}),
        };
      };
      const on = make({});
      expect(on.use).toBeGreaterThan(0);
      expect(on.pick).toBeGreaterThan(0);
      expect(make({}, "Spirit Reaper").use).toBeGreaterThan(0);
      // control: before, Spirit Reaper was no target at all (it is destroyed as the steal resolves)
      expect(make(off("reaperSteal", seat), "Spirit Reaper").use).toBeLessThan(
        0,
      );
    });

    it("item 33: Spirit Reaper ranks under a real steal", () => {
      const b = board(seat),
        { e, put, me, foe } = b;
      const reaper = put("Spirit Reaper", foe, L.MZONE, { sequence: 0 });
      const king = put("Summoned Skull", foe, L.MZONE, { sequence: 1 });
      put("Celtic Guardian", me, L.MZONE, { sequence: 0 });
      const heart = put("Change of Heart", me, L.HAND);
      e.effect = { code: heart.code, player: me };
      const s = b.ctx({
        type: M.SELECT_CARD,
        player: me,
        selects: [reaper, king],
      });
      expect(s.targetScore("Change of Heart", reaper, {})).toBeGreaterThan(0);
      expect(s.targetScore("Change of Heart", king, {})).toBeGreaterThan(
        s.targetScore("Change of Heart", reaper, {}),
      );
    });

    it("item 34: Catapult Turtle throws a borrowed monster in Main Phase 2", () => {
      const make = (borrowed, rules = {}) => {
        const b = board(seat, { phase: PHASE_MAIN2, rules }),
          { e, put, me, foe } = b;
        const turtle = put("Catapult Turtle", me, L.MZONE, { sequence: 0 });
        const taken = put("Summoned Skull", me, L.MZONE, {
          sequence: 1,
          owner: borrowed ? foe : me,
        });
        const s = b.ctx(idle(me, { activates: [turtle] }));
        e.effect = { code: turtle.code, player: me };
        return {
          use: s.activation(turtle, false),
          pick: s.targetScore("Catapult Turtle", taken, {}),
        };
      };
      expect(make(true).use).toBeGreaterThan(0);
      expect(make(true).pick).toBeGreaterThan(0);
      expect(make(false).use).toBeLessThan(0); // control: our own monster is not thrown
      expect(make(true, off("catapultFling", seat)).use).toBeLessThan(0);
    });

    it("item 34: Backfire is flipped in their turn beside a face-up FIRE monster", () => {
      const make = (monster, rules = {}) => {
        const b = board(seat, { player: 1 - seat, rules }),
          { put, me } = b;
        put(monster, me, L.MZONE, { sequence: 0 });
        const backfire = put("Backfire", me, L.SZONE, { sequence: 0 });
        return b.ctx(chainP(me, [backfire])).activation(backfire, true);
      };
      expect(make("Solar Flare Dragon")).toBeGreaterThan(0);
      expect(make("Celtic Guardian")).toBeLessThan(0); // control: no FIRE monster to burn for
      expect(make("Solar Flare Dragon", off("backfireFlip", seat))).toBeNull(); // switch off: no rule, as before
    });

    it("item 34: Iron Blacksmith Kotetsu is Flip Summoned while an Equip Spell is in the Deck", () => {
      const make = (equipInDeck, rules = {}) => {
        const b = board(seat, { rules }),
          { put, me } = b;
        const kotetsu = put("Iron Blacksmith Kotetsu", me, L.MZONE, {
          sequence: 0,
          position: DOWN,
        });
        if (equipInDeck) put("Axe of Despair", me, L.DECK);
        return b
          .ctx(idle(me, { pos_changes: [kotetsu] }))
          .flipUseful("Iron Blacksmith Kotetsu", kotetsu);
      };
      expect(make(true)).toBe(true);
      expect(make(false)).not.toBe(true); // control: nothing to search
      expect(make(true, off("kotetsuFlip", seat))).not.toBe(true);
    });

    it("item 34: The Agent of Judgment - Saturn burns for lethal, or in Main Phase 2 for a big difference", () => {
      const make = (phase, lp, rules = {}) => {
        const b = board(seat, {
            phase,
            lp: seat === 0 ? lp : [lp[1], lp[0]],
            rules,
          }),
          { put, me } = b;
        const saturn = put("The Agent of Judgment - Saturn", me, L.MZONE, {
          sequence: 0,
        });
        put("The Sanctuary in the Sky", me, L.FZONE ?? L.SZONE, {
          sequence: 5,
        });
        return b
          .ctx(idle(me, { activates: [saturn] }))
          .activation(saturn, false);
      };
      expect(make(4, [8000, 3000])).toBeGreaterThan(0); // the difference finishes them
      expect(make(PHASE_MAIN2, [8000, 5000])).toBeGreaterThan(0);
      expect(make(4, [8000, 5000])).toBeLessThan(0); // control: Main Phase 1 keeps the 2400 ATK attacker
      expect(make(PHASE_MAIN2, [8000, 7000])).toBeLessThan(0); // control: 1000 is not worth the body
      expect(make(4, [8000, 3000], off("saturnBurn", seat))).not.toBe(100);
    });

    it("item 34: Pyramid Energy takes +500 DEF for an attacked Defense Position monster", () => {
      const code = BigInt(id("Pyramid Energy")),
        options = [(code << 20n) + 0n, (code << 20n) + 1n];
      const make = (position, player) => {
        const b = board(seat, { player, phase: PHASE_BATTLE_STEP }),
          { e, put, me, foe } = b;
        const wall = put("Giant Soldier of Stone", me, L.MZONE, {
          sequence: 0,
          position,
        });
        const attacker = put("Summoned Skull", foe, L.MZONE, { sequence: 0 });
        if (player !== seat)
          Object.assign(e, {
            attackCard: at(attacker),
            attackTarget: at(wall),
          });
        e.effect = { code: Number(code), player: me };
        return b
          .ctx({ type: M.SELECT_OPTION, player: me, options })
          .resourceOption(options);
      };
      expect(make(DEF_UP, 1 - seat)).toBe(1);
      expect(make(1, 1 - seat)).toBe(0); // control: an Attack Position monster wants the ATK
      expect(make(DEF_UP, seat)).toBe(0); // control: our own attacks want the ATK
    });

    it("item 37: a randomized monster with an opponent's-turn hand summon comes out in their End Phase", () => {
      const make = (phase, rules = {}) => {
        const b = board(seat, { player: 1 - seat, phase, rules }),
          { e, put, me } = b;
        const monster = put("Celtic Guardian", me, L.HAND);
        const real = e.cards.get(monster.code);
        e.cards = new Map(e.cards).set(monster.code, {
          ...real,
          desc: "If it is your opponent's turn, you can Special Summon this card from your hand.",
        });
        return b.ctx(chainP(me, [monster])).activation(monster, true);
      };
      expect(make(PHASE_END)).toBeGreaterThan(0);
      expect(make(PHASE_MAIN2)).toBeLessThan(0); // control: no lethal attack, it waits for the End Phase
      expect(make(PHASE_END, off("oppTurnHandSummon", seat))).toBeNull(); // switch off: no rule, it passed in a chain
    });

    it("item 37: our Lava Golem is cheap Tribute fodder at any LP", () => {
      const b = board(seat),
        { put, me } = b;
      const golem = put("Lava Golem", me, L.MZONE, { sequence: 0 });
      const guardian = put("Celtic Guardian", me, L.MZONE, { sequence: 1 });
      const s = b.ctx(idle(me));
      expect(s.expendable(golem)).toBeLessThan(s.expendable(guardian));
    });
  });
}
