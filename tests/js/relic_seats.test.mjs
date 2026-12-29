// The CPU knows its own relics and its opponent's from either seat (user, 2026-12-27): the CPU's seat against the
// player's relics, and the player's seat under Millennium Puzzlebox against the CPU's Relic Mirror copies. Boss Monster,
// Solemn Relic / Royal Guard, Straw Doll and Jester's Coin used to be read for the player's seat only.
import { describe, expect, it } from "vitest";
import { B, L, M, R } from "../../android/web/src/engine/duel.js";
import { board } from "./cpu-board.mjs";

// Hint 1800000000 + relic index: that relic acted for the hinted player (duel.js onMessage).
const RELIC_HINT = 1800000000;
const STANDBY_PHASE = 2;
const CHAIN_LINK = 1;
const SEATS = [0, 1];

// A board for `seat` whose opponent owns `relic`, with the relic cue list duel.js reads hints from.
const facing = (seat, relic, more = {}) => {
  const relics = [[], []];
  relics[1 - seat] = [relic];
  const b = board(seat, { relics, ...more });
  b.e.aiModifiers.relicFeedback = [relic];
  b.e.presentationDuel = 1;
  return b;
};
const relicActed = (player) => ({
  type: M.HINT,
  hint_type: 2,
  player,
  hint: RELIC_HINT,
});

describe("Boss Monster from either seat", () => {
  for (const seat of SEATS)
    it(`seat ${seat} keeps targeting effects off the other seat's Level 7+ monster`, () => {
      const b = facing(seat, "boss_monster");
      const mine = b.put("Dark Magician", b.me, L.MZONE);
      const theirs = b.put("Red-Eyes Black Dragon", b.foe, L.MZONE);
      b.e.effect = { code: 28553439, player: b.me };
      const score = (c) =>
        b.ctx().targetScore("Magical Dimension", c, { cands: [mine, theirs] });
      expect(score(theirs)).toBeLessThan(score(mine));
      // Spent once a targeting link on that monster is negated: then it is a target again.
      b.e.activeChain = [
        {
          link: CHAIN_LINK,
          player: b.me,
          targets: [{ controller: b.foe, location: L.MZONE, sequence: 0 }],
        },
      ];
      b.e.onMessage({ type: M.CHAIN_NEGATED, chain_size: CHAIN_LINK });
      expect(b.e.bossMonsterSpent[b.foe]).toBe(true);
      expect(b.e.bossMonsterSpent[b.me]).toBe(false);
      expect(score(theirs)).toBeGreaterThan(score(mine));
    });

  it("its own Boss Monster does not keep it off the other seat's monster", () => {
    const b = board(0, { relics: [["boss_monster"], []] });
    const mine = b.put("Dark Magician", b.me, L.MZONE);
    const theirs = b.put("Red-Eyes Black Dragon", b.foe, L.MZONE);
    b.e.effect = { code: 28553439, player: b.me };
    const score = (c) =>
      b.ctx().targetScore("Magical Dimension", c, { cands: [mine, theirs] });
    expect(score(theirs)).toBeGreaterThan(score(mine));
  });
});

describe("Solemn Relic and Royal Guard from either seat", () => {
  for (const seat of SEATS)
    it(`seat ${seat} plays around the other seat's shield until it is spent`, () => {
      const b = facing(seat, "solemn_relic");
      expect(b.e.negateShieldUp(seat)).toBe(true);
      expect(b.e.negateShieldUp(1 - seat)).toBe(false);
      b.e.onMessage(relicActed(b.foe));
      expect(b.e.negateShieldUp(seat)).toBe(false);
      expect(b.e.negateShieldsUsed(b.me)).toBe(0);
    });
});

describe("Straw Doll from either seat", () => {
  for (const seat of SEATS)
    it(`seat ${seat} sends the weaker direct attack into the other seat's Straw Doll first`, () => {
      const b = facing(seat, "straw_doll", { phase: 0x80, player: seat });
      b.put("Summoned Skull", b.me, L.MZONE, { sequence: 0 });
      b.put("Kuriboh", b.me, L.MZONE, { sequence: 1 });
      const menu = {
        type: M.SELECT_BATTLECMD,
        player: seat,
        attacks: [0, 1].map((sequence) => ({
          code: b.e.query(seat, L.MZONE)[sequence].code,
          controller: seat,
          location: L.MZONE,
          sequence,
          can_direct: true,
        })),
        to_m2: true,
        to_ep: true,
      };
      b.e.chooseDecision = () => ({
        type: R.SELECT_BATTLECMD,
        action: B.SELECT_BATTLE,
        index: 0,
      });
      const strongest = {
        type: R.SELECT_BATTLECMD,
        action: B.SELECT_BATTLE,
        index: 0,
      };
      expect(b.e.strawDollProbeFirst(menu, strongest).index).toBe(1);
      // Once the doll has acted this turn, the plan's order stays.
      b.e.onMessage(relicActed(b.foe));
      expect(b.e.strawDollProbeFirst(menu, strongest).index).toBe(0);
    });
});

describe("Jester's Coin from either seat", () => {
  for (const seat of SEATS)
    it(`seat ${seat}'s Standby toss is kept for that seat only`, () => {
      const b = board(seat, { phase: STANDBY_PHASE });
      b.e.aiModifiers.activeRelics[seat] = ["cursed_jesters_coin"];
      b.e.onMessage({ type: M.TOSS_COIN, player: seat, results: [1] });
      expect(b.e.jesterCalls[seat]).toBe(1);
      expect(b.e.jesterCalls[1 - seat]).toBe(0);
    });
});
