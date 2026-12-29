// CPU rules from the flags of Dec 27. Boards from cpu-board.mjs.
import { describe, expect, it } from "vitest";
import { L } from "../../android/web/src/engine/duel.js";
import { plainDraws } from "../../android/web/src/ai/custom-card-policy.js";
import {
  noteNeverSet,
  noteStaysInDefense,
} from "../../android/web/src/ai/deck-notes.js";
import { board, chainPrompt, idle, link } from "./cpu-board.mjs";

const FACE_UP_DEFENSE = 4,
  FACE_UP_SPELL = 5;
const DRAW_PHASE = 0x1,
  MAIN_PHASE = 0x4,
  BATTLE_STEP = 0x10;

for (const seat of [0, 1])
  describe(`flags of Dec 27 (seat ${seat})`, () => {
    it("attacks Amazoness Swords Woman when the damage back is small", () => {
      const b = board(seat, { phase: BATTLE_STEP });
      const raider = b.put("Vorse Raider", b.me, L.MZONE);
      const dragon = b.put("Blue-Eyes White Dragon", b.me, L.MZONE);
      const woman = b.put("Amazoness Swords Woman", b.foe, L.MZONE);
      const smart = b.ctx();
      expect(smart.backfireWorthIt(raider, woman)).toBe(true);
      expect(smart.attackScore(raider, woman, { dmg: 0 })).toBeGreaterThan(0);
      expect(smart.backfireWorthIt(dragon, woman)).toBe(false);
      b.e.lp[b.me] = 1000;
      expect(b.ctx().backfireWorthIt(raider, woman)).toBe(false);
    });
    it("fires Ring of Destruction at an attacker, not at a wall", () => {
      const b = board(seat, { phase: DRAW_PHASE, player: 1 - seat });
      const wall = b.put("Royal Magical Library", b.foe, L.MZONE, {
        position: FACE_UP_DEFENSE,
      });
      const attacker = b.put("Z-Metal Tank", b.foe, L.MZONE);
      const smart = b.ctx();
      const score = (c) => smart.targetScore("Ring of Destruction", c);
      expect(score(attacker)).toBeGreaterThan(score(wall));
    });
    it("keeps a Set Trap when De-Spell targets it", () => {
      const b = board(seat, { player: 1 - seat });
      b.put("Vorse Raider", b.foe, L.MZONE);
      const waboku = b.put("Waboku", b.me, L.SZONE);
      const deSpell = b.put("De-Spell", b.foe, L.SZONE, {
        position: FACE_UP_SPELL,
      });
      b.e.activeChain = [link(deSpell, b.foe, [waboku])];
      expect(
        b.ctx(chainPrompt(seat, [waboku])).activation(waboku, true),
      ).toBeLessThan(0);
    });
    it("uses a Set Rush Recklessly that Heavy Storm is about to destroy", () => {
      const b = board(seat, { player: 1 - seat, phase: MAIN_PHASE });
      b.put("Gagagigo", b.me, L.MZONE);
      b.put("Robotic Knight", b.foe, L.MZONE);
      const rush = b.put("Rush Recklessly", b.me, L.SZONE);
      const storm = b.put("Heavy Storm", b.foe, L.SZONE, {
        position: FACE_UP_SPELL,
      });
      const value = () =>
        b.ctx(chainPrompt(seat, [rush])).activation(rush, true);
      expect(value()).toBeLessThan(0);
      b.e.activeChain = [link(storm, b.foe)];
      expect(value()).toBeGreaterThan(0);
    });
    it("does not Tribute a Sorcerer of Dark Magic for another one", () => {
      const b = board(seat);
      b.put("Sorcerer of Dark Magic", b.me, L.MZONE);
      b.put("Dark Magician", b.me, L.MZONE);
      const next = b.put("Sorcerer of Dark Magic", b.me, L.HAND);
      expect(b.ctx().specialOk(next)).toBe(false);
      b.put("Dark Magician", b.me, L.MZONE);
      expect(b.ctx().specialOk(next)).toBe(true);
    });
    it("does not attack Wall of Illusion with a Fusion Monster", () => {
      const b = board(seat, { phase: BATTLE_STEP });
      const fusion = b.put("XY-Dragon Cannon", b.me, L.MZONE);
      const wall = b.put("Wall of Illusion", b.foe, L.MZONE);
      expect(b.ctx().attackScore(fusion, wall, { dmg: 1200 })).toBeLessThan(0);
    });
    it("ends the Duel by battle against a weak attacker beside a wall", () => {
      const b = board(seat, { lp: seat ? [150, 5800] : [5800, 150] });
      const magician = b.put("Water Magician", b.me, L.MZONE, {
        position: FACE_UP_DEFENSE,
      });
      b.put("Magical Marionette", b.foe, L.MZONE);
      const weak = b.put("Kuriboh", b.foe, L.MZONE);
      expect(b.ctx().battleFinishes(magician)).toBe(true);
      weak.position = FACE_UP_DEFENSE;
      expect(b.ctx().battleFinishes(magician)).toBe(false);
    });
    it("keeps Man-Eater Bug in hand against a monster it cannot beat", () => {
      const b = board(seat);
      const bug = b.put("Man-Eater Bug", b.me, L.HAND);
      const before = b.ctx().expendable(bug);
      b.put("Jinzo", b.foe, L.MZONE);
      expect(b.ctx().expendable(bug)).toBeGreaterThan(before);
    });
    it("keeps Spirit Reaper as the last wall against lethal attackers", () => {
      const b = board(seat, { lp: [300, 300] });
      b.put("Spirit Reaper", b.me, L.MZONE, { position: FACE_UP_DEFENSE });
      for (const name of ["Vorse Raider", "Gemini Elf", "Summoned Skull"])
        b.put(name, b.foe, L.MZONE);
      const caius = b.put("Summoned Skull", b.me, L.HAND);
      const smart = b.ctx(idle(seat, { summons: [caius] }));
      expect(smart.tributeWorth(caius)).toBe(false);
    });
  });

// The deck builder's Watch CPU duel flags (deck-notes.js).
for (const seat of [0, 1])
  describe(`Watch CPU duel notes of Dec 27 (seat ${seat})`, () => {
    it("Sets Marshmallon and leaves it in Defense Position", () => {
      const b = board(seat);
      const held = b.put("Marshmallon", b.me, L.HAND);
      const wall = b.put("Marshmallon", b.me, L.MZONE, {
        position: FACE_UP_DEFENSE,
      });
      expect(b.ctx().preferSet(held)).toBe(true);
      expect(noteStaysInDefense(b.e, wall, b.me)).toBe(true);
      b.e.lp[b.foe] = wall.attack;
      expect(noteStaysInDefense(b.e, wall, b.me)).toBe(false);
    });
    it("never Sets Manju while its Deck holds a Ritual card", () => {
      const b = board(seat);
      const manju = b.put("Manju of the Ten Thousand Hands", b.me, L.HAND);
      expect(noteNeverSet(b.e, manju, b.me, L)).toBe(false);
      b.put("Black Luster Ritual", b.me, L.DECK);
      expect(noteNeverSet(b.e, manju, b.me, L)).toBe(true);
    });
    it("Sets battle boosts only once the Battle Phase is over", () => {
      const b = board(seat);
      const rush = b.put("Rush Recklessly", b.me, L.HAND);
      const limiter = b.put("Limiter Removal", b.me, L.HAND);
      const allowed = (to_bp) =>
        [rush, limiter].map((c) => b.ctx(idle(seat, { to_bp })).setAllowed(c));
      expect(allowed(true)).toEqual([false, false]);
      expect(allowed(false)).toEqual([true, true]);
    });
    it("keeps Human-Wave Tactics while both barriers stand", () => {
      const b = board(seat);
      const tactics = b.put("Human-Wave Tactics", b.me, L.HAND);
      const up = { position: FACE_UP_SPELL };
      b.put("Spirit Barrier", b.me, L.SZONE, up);
      expect(b.ctx(idle(seat)).setAllowed(tactics)).toBe(true);
      b.put("Astral Barrier", b.me, L.SZONE, up);
      expect(b.ctx(idle(seat)).setAllowed(tactics)).toBe(false);
    });
    it("leaves a monster with Opti-Camouflage Armor in Attack Position", () => {
      const b = board(seat);
      const dog = b.put("Nin-Ken Dog", b.me, L.MZONE);
      expect(b.ctx().staysInAttack(dog)).toBe(false);
      b.put("Opti-Camouflage Armor", b.me, L.SZONE, {
        position: FACE_UP_SPELL,
        equipCard: dog,
      });
      expect(b.ctx().staysInAttack(dog)).toBe(true);
    });
    it("chains every draw Trap that is about to be destroyed", () => {
      const b = board(seat, { player: 1 - seat });
      const first = b.put("Legacy of Yata-Garasu", b.me, L.SZONE);
      const second = b.put("Legacy of Yata-Garasu", b.me, L.SZONE);
      const storm = b.put("Heavy Storm", b.foe, L.SZONE, {
        position: FACE_UP_SPELL,
      });
      const value = () =>
        b.ctx(chainPrompt(seat, [second])).activation(second, true);
      b.e.activeChain = [link(storm, b.foe), link(first, b.me)];
      expect(value()).toBeGreaterThan(0);
      b.e.activeChain = [link(first, b.me)];
      expect(value()).toBeLessThan(0);
    });
  });

describe("randomized cards that only draw", () => {
  const RANDOMIZED = 196000009;
  it.each([
    ["When either player Normal or Flip Summons a monster: Draw 1 card.", 2, 1],
    ["Draw until you have 5 cards in your hand, then flip a coin.", 2, 3],
    ["Draw 2 cards, then discard 1 card.", 2, null],
    ["Target 1 card on the field; destroy it.", 2, null],
  ])("%s", (text, held, expected) => {
    expect(plainDraws(RANDOMIZED, text, held)).toBe(expected);
  });
  it("leaves printed cards to their own rules", () => {
    expect(plainDraws(55144522, "Draw 2 cards.", 3)).toBeNull();
  });
});
