// cpu-decks forum review Dec 25 (round 2, group w3): Dice Re-Roll for UberTrainer3000's Mr. Karita deck. diceRedo picks which
// rolls to roll again, duel.js keeps the last toss (lastDice) for it, and a Set Dice Jar attacked by them counts as a coming
// roll. Hand-built boards (cpu-board.mjs) ask the CPU policy directly, both seats, each rule with a negative and a control case.
//   runtime/ai/node.exe node_modules/vitest/vitest.mjs run tests/js/cpudecks_dec25_w3.test.mjs
import { describe, expect, it } from "vitest";
import { M, L } from "../../android/web/src/engine/duel.js";
import { board, chainPrompt, id } from "./cpu-board.mjs";

const POS_FACEDOWN_DEFENSE = 8;
const TURN = 5;

// The toss record duel.js keeps in lastDice: rolls in message order, one per player.
const toss = (cardName, rolls, turn = TURN) => ({
  code: id(cardName),
  turn,
  rolls: rolls.map(([player, result]) => ({ player, results: [result] })),
});

for (const seat of [0, 1]) {
  describe(`cpu-decks forum review Dec 25, w3 (seat ${seat})`, () => {
    const redo = (record) =>
      board(seat, { turn: TURN }).ctx(null).diceRedo(record);
    const me = seat,
      foe = 1 - seat;

    it("Dice Re-Roll redoes our own roll that missed, keeps one that hit", () => {
      expect(redo(toss("Dicephoon", [[me, 6]]))).toBe(true);
      expect(redo(toss("Dicephoon", [[me, 4]]))).toBe(false);
      expect(redo(toss("Graceful Dice", [[me, 1]]))).toBe(true);
    });

    it("Dice Re-Roll redoes their roll that hit, keeps one that missed", () => {
      expect(redo(toss("Skull Dice", [[foe, 6]]))).toBe(true);
      expect(redo(toss("Skull Dice", [[foe, 1]]))).toBe(false);
    });

    it("Dice Jar: Dice Re-Roll redoes the toss only when our die is lower", () => {
      expect(
        redo(
          toss("Dice Jar", [
            [me, 2],
            [foe, 6],
          ]),
        ),
      ).toBe(true);
      expect(
        redo(
          toss("Dice Jar", [
            [me, 6],
            [foe, 2],
          ]),
        ),
      ).toBe(false);
    });

    it("Dice Re-Roll keeps the old default for unknown dice cards and old tosses (control)", () => {
      expect(redo(toss("Roulette Barrel", [[me, 1]]))).toBe(null);
      expect(redo(toss("Dicephoon", [[me, 6]], TURN - 1))).toBe(null);
      expect(redo(null)).toBe(null);
    });

    it("their attack on our Set Dice Jar is a coming roll for Dice Re-Roll", () => {
      const make = (jarAttacked) => {
        const b = board(seat, { player: foe, phase: 0x80 }),
          { put, e } = b;
        const reroll = put("Dice Re-Roll", me, L.SZONE, { sequence: 0 });
        const jar = put("Dice Jar", me, L.MZONE, {
          sequence: 0,
          position: POS_FACEDOWN_DEFENSE,
        });
        const wall = put("Mystical Elf", me, L.MZONE, {
          sequence: 1,
          position: POS_FACEDOWN_DEFENSE,
        });
        const attacker = put("Celtic Guardian", foe, L.MZONE, { sequence: 0 });
        e.attackCard = attacker;
        e.attackTarget = jarAttacked ? jar : wall;
        return b.ctx(chainPrompt(me, [reroll])).activation(reroll, true);
      };
      expect(make(true)).toBeGreaterThan(0);
      expect(make(false)).toBeLessThan(0); // control: their attack hits another Set monster
    });
  });
}

describe("cpu-decks forum review Dec 25, w3: duel.js lastDice", () => {
  it("keeps a two-player toss together and starts a new record after other messages", () => {
    const { e } = board(0, { turn: TURN });
    e.resolvingChain = id("Dice Jar");
    const dice = (player, result) => ({
      type: M.TOSS_DICE,
      player,
      results: [result],
    });
    e.onMessage(dice(0, 3));
    e.onMessage(dice(1, 5));
    expect(e.lastDice.rolls.map((r) => r.results[0])).toEqual([3, 5]);
    e.onMessage({ type: M.NEW_PHASE, phase: 0x200 });
    e.onMessage(dice(0, 1));
    expect(e.lastDice.rolls.length).toBe(1);
  });
});
