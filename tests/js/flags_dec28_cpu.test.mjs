// CPU rules from the flags and Discord reports of Dec 28. Boards from cpu-board.mjs.
import { describe, expect, it } from "vitest";
import { L } from "../../android/web/src/engine/duel.js";
import { fusionGain } from "../../android/web/src/ai/fusion-gain.js";
import { board, chainPrompt, idle } from "./cpu-board.mjs";

const FACE_UP_DEFENSE = 4,
  FACE_UP_SPELL = 5;
const BATTLE_STEP = 0x10;

describe("Fusion ATK gained from Dragons", () => {
  const counts = (dragons) => ({
    own: dragons.own || [],
    enemy: dragons.enemy || [],
    graves: dragons.graves || [],
    isDragon: (c) => c === "Dragon",
  });
  it("counts every Dragon for Dark Paladin, only ours for Dragon Master Knight", () => {
    const dragons = counts({
      own: ["Dragon"],
      enemy: ["Dragon", "Warrior"],
      graves: ["Dragon"],
    });
    expect(fusionGain("Dark Paladin", dragons)).toBe(1500);
    expect(fusionGain("Dragon Master Knight", dragons)).toBe(500);
    expect(fusionGain("Gatling Dragon", dragons)).toBe(0);
  });
});

for (const seat of [0, 1])
  describe(`flags of Dec 28 (seat ${seat})`, () => {
    // Their two attackers, the first one attacking directly into our Set Trap.
    function twoAttackers(trapName, first, second) {
      const b = board(seat, { player: 1 - seat, phase: BATTLE_STEP });
      const attacker = b.put(first, b.foe, L.MZONE);
      b.put(second, b.foe, L.MZONE);
      const trap = b.put(trapName, b.me, L.SZONE);
      b.e.attackCard = attacker;
      b.e.attackTarget = null;
      return b.ctx(chainPrompt(seat, [trap])).activation(trap, true);
    }
    it("keeps Magic Cylinder and Sakuretsu Armor for the stronger attacker", () => {
      for (const trap of ["Magic Cylinder", "Sakuretsu Armor"]) {
        expect(
          twoAttackers(trap, "King's Knight", "Blue-Eyes White Dragon"),
        ).toBeLessThan(0);
        expect(
          twoAttackers(trap, "Blue-Eyes White Dragon", "King's Knight"),
        ).toBeGreaterThan(0);
      }
    });
    it("does not chain Spellbinding Circle to a harmless monster", () => {
      const circleOn = (target, extra) => {
        const b = board(seat, { player: 1 - seat, phase: BATTLE_STEP });
        b.put(target, b.foe, L.MZONE, extra);
        const circle = b.put("Spellbinding Circle", b.me, L.SZONE);
        return b.ctx(chainPrompt(seat, [circle])).activation(circle, true);
      };
      expect(circleOn("Droll Bird")).toBeLessThan(0);
      expect(circleOn("Blue-Eyes White Dragon")).toBeGreaterThan(0);
    });
    it("leaves the Megamorph that halves their own monster", () => {
      const b = board(seat);
      const holder = b.put("Vorse Raider", b.foe, L.MZONE);
      const megamorph = b.put("Megamorph", b.foe, L.SZONE, {
        position: FACE_UP_SPELL,
        equipCard: holder,
      });
      const setCard = b.put("Waboku", b.foe, L.SZONE);
      const prefersMegamorph = () => {
        const smart = b.ctx();
        return (
          smart.targetScore("Dust Tornado", megamorph, {}) >
          smart.targetScore("Dust Tornado", setCard, {})
        );
      };
      b.e.lp[b.foe] = 8000;
      b.e.lp[b.me] = 4000;
      expect(prefersMegamorph()).toBe(false);
      b.e.lp[b.me] = 8000;
      b.e.lp[b.foe] = 4000;
      expect(prefersMegamorph()).toBe(true);
    });
    it("plays no Spell from the hand under Silent Swordsman LV7", () => {
      const b = board(seat);
      b.put("Vorse Raider", b.me, L.MZONE);
      const swordsman = b.put("Silent Swordsman LV7", b.foe, L.MZONE);
      const controller = b.put("Enemy Controller", b.me, L.HAND);
      const prompt = idle(seat, { activates: [controller] });
      expect(b.ctx(prompt).activation(controller)).toBeLessThan(0);
      swordsman.is_disabled = true;
      expect(b.ctx(prompt).activation(controller)).toBeGreaterThan(0);
    });
    it("does not equip Fuhma Shuriken without a Ninja of its own", () => {
      const b = board(seat);
      b.put("Vorse Raider", b.me, L.MZONE);
      b.put("Crimson Ninja", b.foe, L.MZONE);
      const shuriken = b.put("Fuhma Shuriken", b.me, L.HAND);
      const score = () =>
        b.ctx(idle(seat, { activates: [shuriken] })).activation(shuriken);
      expect(score()).toBeLessThan(0);
      b.put("Armed Ninja", b.me, L.MZONE);
      expect(score()).toBeGreaterThan(0);
    });
    it("aims Stim-Pack at their Spirit Reaper", () => {
      const b = board(seat);
      const mambo = b.put("Space Mambo", b.me, L.MZONE);
      const reaper = b.put("Spirit Reaper", b.foe, L.MZONE, {
        position: FACE_UP_DEFENSE,
      });
      b.put("Stim-Pack", b.me, L.HAND);
      expect(b.ctx().targetScore("Stim-Pack", reaper, {})).toBeGreaterThan(
        b.ctx().targetScore("Stim-Pack", mambo, {}) ?? 0,
      );
    });
    it("fetches Armed Dragon LV3 only when it can live to level up", () => {
      const b = board(seat, { player: 1 - seat, phase: BATTLE_STEP });
      b.put("Vorse Raider", b.foe, L.MZONE);
      const levelThree = b.put("Armed Dragon LV3", b.me, L.DECK);
      const another = b.put("Masked Dragon", b.me, L.DECK);
      const prefersLevelThree = () => {
        const smart = b.ctx();
        return (
          smart.targetScore("Masked Dragon", levelThree) >
          smart.targetScore("Masked Dragon", another)
        );
      };
      expect(prefersLevelThree()).toBe(false);
      b.put("Waboku", b.me, L.SZONE);
      expect(prefersLevelThree()).toBe(true);
    });
  });
