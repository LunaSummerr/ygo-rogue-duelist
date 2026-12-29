// Review Dec 25 (sub-agent "cpu"): CPU misplays from the flags after 0.2.68 (review-dec25.md). Hand-built boards ask the CPU
// policy directly, each fix with a control case. Code carries "Dec 25".
//   runtime/ai/node.exe node_modules/vitest/vitest.mjs run tests/js/flags_dec25_cpu.test.mjs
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
const link = (c, player, targets = []) => ({
  code: c.code,
  player,
  location: c.location,
  sequence: c.sequence,
  targets,
});
const at = (c) => ({
  controller: c.controller,
  location: c.location,
  sequence: c.sequence,
});

const side = (seat, mine, theirs) => (seat ? [theirs, mine] : [mine, theirs]);

for (const seat of [0, 1]) {
  describe(`review Dec 25 CPU (seat ${seat})`, () => {
    it("86c52125: Tenacity of the Weak protects while Iron Silence turns the monster off", () => {
      const affects = (relics, name = "Dragon Zombie") => {
        const b = board(seat, { relics: side(seat, [], relics) });
        const spell = b.put("Lightning Vortex", b.me, L.HAND);
        const target = b.put(name, b.foe, L.MZONE);
        return b.ctx(idle(b.me)).removalAffects(spell, target, spell.name, {
          destroy: true,
          targeting: false,
        });
      };
      expect(affects(["tenacity_of_the_weak", "cursed_iron_silence"])).toBe(
        false,
      );
      expect(affects(["tenacity_of_the_weak"])).toBe(false);
      expect(affects(["cursed_iron_silence"])).toBe(true); // control: no Tenacity
      expect(
        affects(
          ["tenacity_of_the_weak", "cursed_iron_silence"],
          "Summoned Skull",
        ),
      ).toBe(true); // control: Level 6
    });

    it("df1f7487: a Trap Monster under Trapbound Idol stays battle-proof with its effect negated", () => {
      const score = (relics) => {
        const b = board(seat, { phase: 8, relics: side(seat, [], relics) });
        const attacker = b.put("Overdrive", b.me, L.MZONE);
        const target = b.put("Stronghold the Moving Fortress", b.foe, L.MZONE, {
          position: DEF_UP,
          attack: 2000,
          defense: 0,
          is_disabled: true,
        });
        return b.ctx(idle(b.me)).attackScore(attacker, target, { dmg: 0 });
      };
      expect(score(["cursed_trapbound_idol"])).toBeLessThanOrEqual(-99999);
      expect(score([])).toBeGreaterThan(-99999); // control: no relic
    });

    it("79973b73: Kunai with Chain only equips when 500 ATK wins the battle", () => {
      const option = (attack) => {
        const b = board(seat, { player: 1 - seat, phase: 8 });
        const kunai = b.put("Kunai with Chain", b.me, L.SZONE);
        b.e.attackTarget = b.put("Queen's Knight", b.me, L.MZONE);
        b.e.attackCard = b.put("Luster Dragon", b.foe, L.MZONE, { attack });
        b.e.effect = { code: kunai.code, player: b.me };
        const text = BigInt(kunai.code) << 20n;
        return b
          .ctx({ type: M.SELECT_OPTION, player: b.me })
          .resourceOption([text + 1n, text + 2n, text + 3n]);
      };
      expect(option(1700)).toBe(1);
      expect(option(2600)).toBe(2); // control: 2000 ATK would still lose
    });

    it("6a382277: no Spell is played into a face-up Imperial Order", () => {
      const score = (order) => {
        const b = board(seat);
        const search = b.put("Reinforcement of the Army", b.me, L.HAND);
        b.put("Marauding Captain", b.me, L.DECK);
        if (order)
          b.put("Imperial Order", b.me, L.SZONE, { position: UP, sequence: 0 });
        return b.ctx(idle(b.me)).activation(search, false);
      };
      expect(score(true)).toBeLessThan(0);
      expect(score(false)).toBeGreaterThan(0);
    });

    it("496385b7: no ATK boost for an attacker their Shadow Spell already stopped", () => {
      const score = (stopped) => {
        const b = board(seat, { phase: 8 });
        const rush = b.put("Rush Recklessly", b.me, L.SZONE);
        const turtle = b.put("Crab Turtle", b.me, L.MZONE, { attack: 1850 });
        const target = b.put("Gil Garth", b.foe, L.MZONE, { attack: 2200 });
        if (stopped) {
          const spell = b.put("Shadow Spell", b.foe, L.SZONE, { position: UP });
          b.e.attackLocks.set(`${b.me}:${turtle.sequence}`, spell);
        }
        b.e.attackCard = turtle;
        b.e.attackTarget = target;
        return b.ctx(chainP(b.me, [rush])).activation(rush, true);
      };
      expect(score(true)).toBeLessThan(0);
      expect(score(false)).toBeGreaterThan(0);
    });

    it("d3146e8a: one Thunder of Ruler a turn", () => {
      const score = (inChain) => {
        const b = board(seat, { player: 1 - seat, phase: 2 });
        const thunder = b.put("Thunder of Ruler", b.me, L.SZONE);
        b.put("Summoned Skull", b.foe, L.MZONE);
        if (inChain)
          b.e.activeChain = [link({ ...thunder, sequence: 1 }, b.me)];
        return b.ctx(chainP(b.me, [thunder])).activation(thunder, true);
      };
      expect(score(true)).toBeLessThan(0);
      expect(score(false)).toBeGreaterThan(0);
    });

    it("6131f207: Waboku is not spent on an attack into our Set Cyber Jar", () => {
      const score = (name) => {
        const b = board(seat, { player: 1 - seat, phase: 8, lp: [2000, 2000] });
        const waboku = b.put("Waboku", b.me, L.SZONE);
        b.e.attackTarget = b.put(name, b.me, L.MZONE, { position: DOWN });
        b.e.attackCard = b.put("Summoned Skull", b.foe, L.MZONE);
        return b.ctx(chainP(b.me, [waboku])).activation(waboku, true);
      };
      expect(score("Cyber Jar")).toBeLessThan(0);
      expect(score("Neo Bug")).toBeGreaterThan(0); // control: nothing answers the attack
    });

    it("88ab04a6: Level Limit - Area B waits while it would stop our own good attack", () => {
      const score = (phase) => {
        const b = board(seat, { phase });
        const lock = b.put("Level Limit - Area B", b.me, L.HAND);
        b.put("Dark Magician", b.me, L.MZONE);
        b.put("Freed the Matchless General", b.foe, L.MZONE, { attack: 2200 });
        b.put("Gemini Elf", b.foe, L.MZONE);
        return b
          .ctx(idle(b.me, { to_bp: phase === 4 }))
          .activation(lock, false);
      };
      expect(score(4)).toBeLessThan(0);
      expect(score(256)).toBeGreaterThan(0); // control: Main Phase 2
    });

    it("e206f1cd: Dream Clown switches to Defense to destroy a monster battle cannot", () => {
      const now = (target, more = {}) => {
        const b = board(seat);
        const clown = b.put("Dream Clown", b.me, L.MZONE, more);
        b.put(target, b.foe, L.MZONE, { position: DEF_UP });
        return b
          .ctx(idle(b.me, { pos_changes: [clown] }))
          .positionRemovalNow(clown);
      };
      expect(now("Marshmallon")).toBe(true);
      expect(now("Kuriboh")).toBe(false); // control: battle beats it
      expect(now("Marshmallon", { is_disabled: true })).toBe(false); // control: negated
    });

    it("8a10f801: no equip in Main Phase 2 across from a ready Crass Clown", () => {
      const score = (position) => {
        const b = board(seat, { phase: 256 });
        const pendant = b.put("Black Pendant", b.me, L.HAND);
        b.put("Mystical Sheep #2", b.me, L.MZONE, { attack: 1000 });
        b.put("Crass Clown", b.foe, L.MZONE, { position, attack: 1200 });
        return b.ctx(idle(b.me, { to_bp: false })).activation(pendant, false);
      };
      expect(score(DEF_UP)).toBeLessThan(0);
      expect(score(1)).toBeGreaterThan(0); // control: its effect needs Defense Position first
    });

    it("a2e2beaf: Dark Room of Nightmare goes up beside a burn card", () => {
      const score = (burn) => {
        const b = board(seat);
        const room = b.put("Dark Room of Nightmare", b.me, L.HAND);
        if (burn) b.put(burn, b.me, L.SZONE);
        return b.ctx(idle(b.me)).activation(room, false);
      };
      expect(score("Just Desserts")).toBeGreaterThanOrEqual(80);
      expect(score(null) ?? -1).toBeLessThan(80);
    });

    it("5196241e: Dicephoon passes over a Pyramid of Light under Chimera Sphinx", () => {
      const better = (relics) => {
        const b = board(seat, { relics: side(seat, [], relics) });
        const pyramid = b.put("Pyramid of Light", b.foe, L.SZONE, {
            position: UP,
          }),
          goblin = b.put("Robbin' Goblin", b.foe, L.SZONE, { position: UP });
        const c = b.ctx(idle(b.me));
        return (
          c.targetScore("Dicephoon", pyramid, {}) >=
          c.targetScore("Dicephoon", goblin, {})
        );
      };
      expect(better(["chimera_sphinx"])).toBe(false);
      expect(better([])).toBe(true);
    });

    it("c05c6a03: Paralyzing Potion only goes on their monster", () => {
      const make = (theirs) => {
        // Our Main Phase 2: the Potion only stops attacks (cpu-decks forum review Dec 25, w6).
        const b = board(seat, { phase: 0x100 });
        const potion = b.put("Paralyzing Potion", b.me, L.HAND);
        const mine = b.put("Lord of the Lamp", b.me, L.MZONE);
        const target = theirs && b.put(theirs, b.foe, L.MZONE);
        const c = b.ctx(idle(b.me));
        return {
          play: c.activation(potion, false),
          mine: c.targetScore("Paralyzing Potion", mine, {}),
          theirs: target && c.targetScore("Paralyzing Potion", target, {}),
        };
      };
      expect(make(null).play).toBeLessThan(0);
      const good = make("Summoned Skull");
      expect(good.play).toBeGreaterThan(0);
      expect(good.theirs).toBeGreaterThan(good.mine);
    });

    it("63b1713f: Red-Eyes Black Dragon waits for Black Dragon's Chick", () => {
      const worth = (chick) => {
        const b = board(seat);
        const dragon = b.put("Red-Eyes Black Dragon", b.me, L.HAND);
        if (chick) b.put("Black Dragon's Chick", b.me, L.HAND);
        b.put("Masked Dragon", b.me, L.MZONE);
        b.put("Neo Bug", b.me, L.MZONE);
        b.put("Gemini Elf", b.foe, L.MZONE);
        return b.ctx(idle(b.me, { summons: [dragon] })).tributeWorth(dragon);
      };
      expect(worth(true)).toBe(false);
      expect(worth(false)).not.toBe(false);
    });

    it("d4bdb3ca: an attacker is Summoned, not Set, with Riryoku in hand", () => {
      const set = (riryoku) => {
        const b = board(seat);
        const wyvern = b.put("Red-Eyes Wyvern", b.me, L.HAND);
        if (riryoku) b.put("Riryoku", b.me, L.HAND);
        b.put("Despair from the Dark", b.foe, L.MZONE);
        const c = b.ctx(idle(b.me, { summons: [wyvern] }));
        return !c.preferSet(wyvern) && !!c.summonUtility(wyvern);
      };
      expect(set(true)).toBe(true);
      expect(set(false)).toBe(false);
    });

    it("5a45b980: equips that only win together are all played", () => {
      const score = (more) => {
        const b = board(seat);
        const sword = b.put("Sword of Deep-Seated", b.me, L.HAND);
        for (const name of more) b.put(name, b.me, L.HAND);
        b.put("Masked Clown", b.me, L.MZONE, { attack: 800 });
        b.put("Granmarg the Rock Monarch", b.foe, L.MZONE, { attack: 2400 });
        return b.ctx(idle(b.me)).activation(sword, false);
      };
      expect(score(["Horn of the Unicorn", "Mage Power"])).toBeGreaterThan(0);
      expect(score([])).toBeLessThan(0); // control: 1300 against 2400
    });

    it("a1254361: Dice Re-Roll is not chained to Needle Wall's activation", () => {
      const score = (roller) => {
        const b = board(seat);
        const reroll = b.put("Dice Re-Roll", b.me, L.SZONE);
        const dice = b.put(roller, b.me, L.SZONE, { position: UP });
        b.e.activeChain = [link(dice, b.me)];
        b.e.effect = { code: dice.code, player: b.me };
        return b.ctx(chainP(b.me, [reroll])).activation(reroll, true);
      };
      expect(score("Needle Wall")).toBeLessThan(0);
      expect(score("Graceful Dice")).toBeGreaterThan(0);
    });

    it("Cloning: a copy as strong as their best attacker stands in Attack Position", () => {
      const attack = (rival) => {
        const b = board(seat, { player: 1 - seat });
        const cloning = b.put("Cloning", b.me, L.SZONE, { position: UP });
        const kycoo = b.put("Kycoo the Ghost Destroyer", b.foe, L.MZONE);
        if (rival) b.put(rival, b.foe, L.MZONE);
        b.e.effect = { code: cloning.code, player: b.me };
        b.e.activeChain = [link(cloning, b.me, [at(kycoo)])];
        return b
          .ctx({ type: M.SELECT_POSITION, player: b.me })
          .position("Clone Token", {
            code: id("Clone Token"),
            controller: b.me,
            location: L.HAND,
            special: true,
          });
      };
      expect(attack(null)).toBe(true);
      expect(attack("Summoned Skull")).toBe(false);
    });

    it("1534e63a: the attack goes to the strong monster turned to Defense Position", () => {
      const target = (defenderAttack) => {
        const b = board(seat, { phase: 8 });
        b.e.attacker = {
          ...b.put("Dark Magician", b.me, L.MZONE),
          player: b.me,
        };
        const cards = [
          b.put("Masaki the Legendary Swordsman", b.foe, L.MZONE),
          b.put("Sky Scout", b.foe, L.MZONE, {
            position: DEF_UP,
            attack: defenderAttack,
          }),
        ];
        b.e.selectionHint = 549; // "select the attack target"
        const answer = b.e.auto({
          type: M.SELECT_CARD,
          player: b.me,
          selects: cards,
          min: 1,
          max: 1,
          can_cancel: false,
        });
        return answer.indicies?.[0] ?? answer.indices?.[0];
      };
      expect(target(1800)).toBe(1);
      expect(target(1000)).toBe(0); // control: the damage is worth more
    });

    it("630a0661: Tribute Doll takes our cheapest monster", () => {
      const pick = () => {
        const b = board(seat);
        b.e.effect = { code: id("Tribute Doll"), player: b.me };
        const cards = [
          b.put("Emes the Infinity", b.me, L.MZONE, { attack: 2500 }),
          b.put("Neo Bug", b.me, L.MZONE, { attack: 1000 }),
        ];
        return b.e.auto({
          type: M.SELECT_UNSELECT_CARD,
          player: b.me,
          select_cards: cards,
          unselect_cards: [],
          can_finish: false,
          can_cancel: false,
          min: 1,
          max: 1,
        }).index;
      };
      expect(pick()).toBe(1);
    });

    it("8cfe4bc5: a face-up Summoner Monk is no Tribute, so Castle Gate is not paid", () => {
      const worth = (small) => {
        const b = board(seat);
        const vampire = b.put("Vampire's Curse", b.me, L.HAND);
        b.put("Castle Gate", b.me, L.MZONE, { position: DEF_UP });
        b.put(small, b.me, L.MZONE, { position: DEF_UP });
        b.put("Dark Elf", b.me, L.MZONE, { attack: 2300, position: DEF_UP });
        b.put("Gemini Elf", b.foe, L.MZONE);
        return b.ctx(idle(b.me, { summons: [vampire] })).tributeWorth(vampire);
      };
      expect(worth("Summoner Monk")).toBe(false);
      expect(worth("Sangan")).not.toBe(false); // control: a small body to pay
    });

    it("27e04fb3: Thunder Nyan Nyan is not revived beside our non-LIGHT monster", () => {
      const ok = (beside) => {
        const b = board(seat);
        const nyan = b.put("Thunder Nyan Nyan", b.me, L.GRAVE);
        b.put(beside, b.me, L.MZONE);
        return b.ctx(idle(b.me)).specialOk(nyan);
      };
      expect(ok("Master Kyonshee")).toBe(false);
      expect(ok("Shining Angel")).not.toBe(false);
    });

    it("b4e4ef69: Settle Machine waits while a Spirit we gave them is to return", () => {
      const score = (returns) => {
        const b = board(seat);
        const machine = b.put("Spiritual Energy Settle Machine", b.me, L.HAND);
        b.put("Kuriboh", b.me, L.HAND);
        b.put("Susa Soldier", b.me, L.MZONE);
        const nose = b.put("Great Long Nose", b.me, L.MZONE, { sequence: 1 }),
          worm = b.put("Needle Worm", b.foe, L.MZONE);
        b.e.spiritUpTurn = new Map(
          returns ? [[`${b.me}:1`, { code: nose.code, turn: b.e.turn }]] : [],
        );
        // Creature Swap: the core reports it as one swap of the two zones.
        b.e.onMessage({ type: M.SWAP, card1: at(nose), card2: at(worm) });
        const zones = [b.e.query(b.me, L.MZONE), b.e.query(b.foe, L.MZONE)];
        zones[0][1] = { ...worm, controller: b.me, sequence: 1 };
        zones[1][0] = { ...nose, controller: b.foe, sequence: 0 };
        const query = b.e.query;
        b.e.query = (s, l) =>
          l === L.MZONE ? zones[s === b.me ? 0 : 1] : query(s, l);
        return b.ctx(idle(b.me)).activation(machine, false);
      };
      expect(score(true)).toBeLessThan(0);
      expect(score(false)).toBeGreaterThan(0);
    });

    it("15cd710b: no attack into what Gaia Plate keeps on the field", () => {
      const score = (relics, attackers) => {
        const b = board(seat, { phase: 8, relics: side(seat, [], relics) });
        const mine = Array.from({ length: attackers }, () =>
          b.put("Shining Abyss", b.me, L.MZONE, { attack: 1900 }),
        );
        const worm = b.put("Needle Worm", b.foe, L.MZONE, {
          position: DEF_UP,
          defense: 1800,
        });
        return b.ctx(idle(b.me)).attackScore(mine[0], worm, { dmg: 0 });
      };
      expect(score(["gaia_plate"], 1)).toBeLessThanOrEqual(-99999);
      expect(score(["gaia_plate"], 2)).toBeGreaterThan(-99999); // control: the second attack destroys it
      expect(score([], 1)).toBeGreaterThan(-99999); // control: no relic
    });

    it("Mystic Tomato fetches nothing that a relic would force into a lost attack", () => {
      const score = (relics, wall) => {
        const b = board(seat, { phase: 8, relics: side(seat, [], relics) });
        const tomato = b.put("Mystic Tomato", b.me, L.GRAVE);
        b.put("Mystic Tomato", b.me, L.DECK);
        b.put("Gemini Elf", b.foe, L.MZONE, { attack: wall });
        return b.ctx(chainP(b.me, [tomato])).activation(tomato, true);
      };
      expect(score(["gaias_bulwark"], 3000)).toBeLessThan(0);
      expect(score(["gaias_bulwark"], 1400) ?? 0).toBeGreaterThanOrEqual(0); // control: it wins its attack
      expect(score([], 3000) ?? 0).toBeGreaterThanOrEqual(0); // control: no relic
    });
  });
}
