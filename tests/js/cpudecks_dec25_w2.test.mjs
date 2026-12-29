// cpu-decks forum review Dec 25 (round 2, group w2): CPU rules for UberTrainer3000's Old Man Dentures deck (Bite Shoes and
// Rescue Cat). Hand-built boards ask the CPU policy directly; each rule for both seats with a negative and a control case.
// Code carries "cpu-decks forum review Dec 25 (w2".
//   runtime/ai/node.exe node_modules/vitest/vitest.mjs run tests/js/cpudecks_dec25_w2.test.mjs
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

for (const seat of [0, 1]) {
  describe(`cpu-decks forum review Dec 25, w2 (seat ${seat})`, () => {
    // Our turn: a just-flipped Bite Shoes, their 1800/500 Hysteric Fairy and (with `lizard`) our 1500 ATK Armored Lizard.
    const biteShoesOurTurn = (lizard) => {
      const b = board(seat),
        { put, me, foe } = b;
      const shoes = put("Bite Shoes", me, L.MZONE, { sequence: 0 });
      const ours = lizard
        ? put("Armored Lizard", me, L.MZONE, { sequence: 1, attack_count: 0 })
        : null;
      const fairy = put("Hysteric Fairy", foe, L.MZONE, { sequence: 0 });
      const ctx = b.ctx(idle(me));
      const score = (c) => ctx.targetScore("Bite Shoes", c, {});
      return {
        shoes: score(shoes),
        ours: ours && score(ours),
        fairy: score(fairy),
      };
    };

    it("Bite Shoes switches their monster that our attacker then beats, never our own attacker", () => {
      const pick = biteShoesOurTurn(true);
      expect(pick.fairy).toBeGreaterThan(pick.shoes);
      expect(pick.shoes).toBeGreaterThan(pick.ours);
    });

    it("Bite Shoes with no battle to win puts itself in Defense Position (control)", () => {
      const pick = biteShoesOurTurn(false);
      expect(pick.shoes).toBeGreaterThan(pick.fairy);
    });

    it("Bite Shoes flipped in their turn stops their monster that has not attacked yet", () => {
      const b = board(seat, { player: 1 - seat, phase: 0x80 }),
        { put, me, foe } = b;
      const shoes = put("Bite Shoes", me, L.MZONE, {
        sequence: 0,
        position: DEF_UP,
      });
      const dog = put("Mad Dog of Darkness", me, L.MZONE, { sequence: 1 });
      const attacked = put("Mermaid Knight", foe, L.MZONE, {
        sequence: 0,
        attack_count: 1,
      });
      const ready = put("Celtic Guardian", foe, L.MZONE, {
        sequence: 1,
        attack_count: 0,
      });
      const ctx = b.ctx(null);
      const score = (c) => ctx.targetScore("Bite Shoes", c, {});
      expect(score(ready)).toBeGreaterThan(score(attacked));
      expect(score(attacked)).toBeGreaterThan(score(dog));
      expect(score(attacked)).toBeGreaterThan(score(shoes));
    });

    it("a Set Bite Shoes is Flip Summoned when its switch wins a battle", () => {
      const make = (lizard) => {
        const b = board(seat),
          { put, me, foe } = b;
        const shoes = put("Bite Shoes", me, L.MZONE, {
          sequence: 0,
          position: DOWN,
        });
        if (lizard)
          put("Armored Lizard", me, L.MZONE, { sequence: 1, attack_count: 0 });
        put("Hysteric Fairy", foe, L.MZONE, { sequence: 0 });
        return b
          .ctx(idle(me, { pos_changes: [shoes] }))
          .flipUseful("Bite Shoes", shoes);
      };
      expect(make(true)).toBe(true);
      expect(make(false)).not.toBe(true); // control: nothing of ours beats the Fairy's DEF
    });

    // A Set Rescue Cat beside Mad Dog of Darkness; `deckBeasts` Level 3 or lower Beasts in the Deck, `tribute` in hand.
    const catBoard = ({
      deckBeasts = 2,
      tribute = "Behemoth the King of All Animals",
      faceUp = false,
    } = {}) => {
      const b = board(seat),
        { put, me } = b;
      const cat = put("Rescue Cat", me, L.MZONE, {
        sequence: 0,
        position: faceUp ? 1 : DOWN,
      });
      put("Mad Dog of Darkness", me, L.MZONE, { sequence: 1, attack_count: 0 });
      for (const n of ["Catnipped Kitty", "Outstanding Dog Marron"].slice(
        0,
        deckBeasts,
      ))
        put(n, me, L.DECK);
      const big = put(tribute, me, L.HAND);
      return { b, cat, big, me };
    };

    it("a Set Rescue Cat is Flip Summoned to pay a Tribute Summon from the hand", () => {
      const flip = (opts) => {
        const { b, cat, me } = catBoard(opts);
        return b
          .ctx(idle(me, { pos_changes: [cat] }))
          .flipUseful("Rescue Cat", cat);
      };
      expect(flip({})).toBe(true);
      expect(flip({ deckBeasts: 1 })).not.toBe(true); // negative: one Beast left in the Deck
      expect(flip({ tribute: "Armored Lizard" })).not.toBe(true); // control: nothing in hand needs Tributes
    });

    it("a face-up Rescue Cat's two Beasts pay for Behemoth instead of Mad Dog of Darkness", () => {
      const choice = (deckBeasts) => {
        const { b, cat, big, me } = catBoard({ deckBeasts, faceUp: true });
        return b
          .ctx(idle(me, { activates: [cat], summons: [big] }))
          .comboChoice(() => true);
      };
      const line = choice(2);
      expect(line?.id).toBe("fodder");
      expect(line.start.kind).not.toBe("summon");
      expect(line.lost).toEqual([]);
      expect(choice(0)?.id).not.toBe("fodder"); // control: no Beasts for the Cat
    });
  });
}
