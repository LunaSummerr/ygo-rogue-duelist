// cpu-decks forum review Dec 25 (round 2, group w5): CPU fixes for UberTrainer3000's Shotaro Akaboshi deck. One Time Seal and
// one Frozen Soul a turn (a second skips the same Draw or Battle Phase). Offerings to the Doomed now counts only
// face-up monsters of theirs (card text); no hand-built board here makes it fire, so it has no case. Hand-built boards
// (cpu-board.mjs), both seats, each rule with a negative and a control case.
//   runtime/ai/node.exe node_modules/vitest/vitest.mjs run tests/js/cpudecks_dec25_w5.test.mjs
import { describe, expect, it } from "vitest";
import { L } from "../../android/web/src/engine/duel.js";
import { board, chainPrompt, side } from "./cpu-board.mjs";

const PHASE_MAIN1 = 4;
const PHASE_END = 512;
const TURN = 6;

// Marks `card` as activated by `player` on `turn` (duel.js activationCounts).
const activated = (e, turn, player, card) =>
  (e.activationCounts ??= new Map()).set(`${turn}:${player}:${card.code}`, 1);

for (const seat of [0, 1]) {
  describe(`cpu-decks forum review Dec 25, w5 (seat ${seat})`, () => {
    it("only one Time Seal a turn in their End Phase", () => {
      const make = (oneUsed) => {
        const b = board(seat, {
            turn: TURN,
            player: 1 - seat,
            phase: PHASE_END,
          }),
          { put, me, e } = b;
        const seal = put("Time Seal", me, L.SZONE, { sequence: 0 });
        if (oneUsed) activated(e, TURN, me, seal);
        return b.ctx(chainPrompt(me, [seal])).activation(seal, true);
      };
      expect(make(true)).toBeLessThan(0);
      expect(make(false)).toBeGreaterThan(0); // control: none used this turn
    });

    it("no second Frozen Soul for the same Battle Phase", () => {
      const make = (usedTurn) => {
        const b = board(seat, {
            turn: TURN,
            player: 1 - seat,
            phase: PHASE_MAIN1,
            lp: side(seat, 2000, 8000),
          }),
          { put, me, foe, e } = b;
        const soul = put("Frozen Soul", me, L.SZONE, { sequence: 0 });
        put("Summoned Skull", foe, L.MZONE, { sequence: 0 });
        if (usedTurn) activated(e, usedTurn, me, soul);
        return b.ctx(chainPrompt(me, [soul])).activation(soul, true);
      };
      expect(make(TURN)).toBeLessThan(0); // one already this turn
      expect(make(TURN - 1)).toBeLessThan(0); // one from our End Phase the turn before
      expect(make(TURN - 2)).toBeGreaterThan(0); // control: an older one
    });
  });
}
