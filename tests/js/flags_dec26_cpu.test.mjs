// CPU rules from the flags of Dec 26: general mistakes, then the deck builder's notes (deck-notes.js). Boards from cpu-board.mjs.
import { describe, expect, it } from "vitest";
import { L, M } from "../../android/web/src/engine/duel.js";
import { earthshakerPick } from "../../android/web/src/ai/earthshaker-policy.js";
import { board, chainPrompt, id, idle, link, side } from "./cpu-board.mjs";

const FACE_UP_DEFENSE = 4,
  FACE_DOWN_DEFENSE = 8,
  SET_SPELL = 10,
  FACE_UP_SPELL = 5;
const BATTLE_STEP = 0x10,
  DAMAGE_STEP = 0x20,
  END_PHASE = 0x200;
const ENVOY = "Black Luster Soldier - Envoy of the Beginning";

for (const seat of [0, 1])
  describe(`flags of Dec 26 (seat ${seat})`, () => {
    it("pays for Final Countdown only once in a Duel", () => {
      const b = board(seat, { decks: [40, 40] });
      const card = b.put("Final Countdown", b.me, L.HAND);
      const value = () =>
        b.ctx(idle(seat, { activates: [card] })).activation(card);
      expect(value()).toBeGreaterThan(0);
      b.e.activationCounts = new Map([[`1:${b.me}:${card.code}`, 1]]);
      expect(value()).toBeLessThan(0);
    });
    it("counts the 1000 ATK Super Roboyarou gains in battle", () => {
      const b = board(seat, { phase: BATTLE_STEP });
      const raider = b.put("Vorse Raider", b.me, L.MZONE);
      const robo = b.put("Super Roboyarou", b.foe, L.MZONE);
      const strong = b.put("Blue-Eyes White Dragon", b.me, L.MZONE);
      const smart = b.ctx();
      expect(smart.attackScore(raider, robo, { dmg: 700 })).toBeLessThan(0);
      expect(smart.attackScore(strong, robo, { dmg: 1800 })).toBeGreaterThan(
        smart.attackScore(raider, robo, { dmg: 700 }),
      );
    });
    it("does not attack a monster a linked Trap keeps from being destroyed", () => {
      const b = board(seat, { phase: BATTLE_STEP });
      b.put("Vorse Raider", b.me, L.MZONE);
      const ninja = b.put("Ninja Grandmaster Sasuke", b.foe, L.MZONE);
      const trap = b.put("Ninjitsu Art of Decoy", b.foe, L.SZONE, {
        position: FACE_UP_SPELL,
      });
      expect(b.ctx().battleProof(ninja)).toBe(false);
      b.e.queriedTargets = (card) => (card.code === trap.code ? [ninja] : null);
      expect(b.ctx().battleProof(ninja)).toBe(true);
    });
    it("does not stack a second battle boost on one that has not resolved", () => {
      const b = board(seat, { phase: DAMAGE_STEP });
      const ours = b.put("Vorse Raider", b.me, L.MZONE);
      const theirs = b.put("Summoned Skull", b.foe, L.MZONE);
      const rush = b.put("Rush Recklessly", b.me, L.SZONE);
      Object.assign(b.e, { attackCard: ours, attackTarget: theirs });
      const value = () =>
        b.ctx(chainPrompt(seat, [rush])).activation(rush, true);
      expect(value()).toBeGreaterThan(0);
      b.e.activeChain = [link(rush, b.me, [ours])];
      expect(value()).toBeLessThan(0);
    });
    it("does not discard a monster that Summons itself when we discard it", () => {
      const b = board(seat);
      const despair = b.put("Despair from the Dark", b.foe, L.HAND);
      const elf = b.put("Mystical Elf", b.foe, L.HAND);
      const smart = b.ctx();
      const score = (c) => smart.targetScore("Dragged Down into the Grave", c);
      expect(score(elf)).toBeGreaterThan(score(despair));
    });
    it("answers Earthshaker with the Attribute that costs it least", () => {
      const b = board(seat);
      b.put("Vorse Raider", b.me, L.MZONE); // DARK
      b.put("Summoned Skull", b.me, L.MZONE); // DARK
      b.put("Mystical Elf", b.foe, L.MZONE); // LIGHT
      const LIGHT = 16,
        DARK = 32;
      expect(earthshakerPick(b.e, seat, L, LIGHT | DARK, 1)).toEqual([LIGHT]);
      expect(earthshakerPick(b.e, seat, L, LIGHT | DARK, 2)).toBe(null);
    });
    it("asks about a second attack as a new question", () => {
      const b = board(seat, { phase: BATTLE_STEP });
      const prompt = { type: M.SELECT_EFFECTYN, player: seat, code: 1 };
      b.e.attackCard = { controller: b.foe, sequence: 0 };
      const first = b.e.effectYesKey(prompt);
      expect(b.e.effectYesKey(prompt)).toBe(first);
      b.e.attackCard = { controller: b.foe, sequence: 1 };
      expect(b.e.effectYesKey(prompt)).not.toBe(first);
    });
  });

for (const seat of [0, 1])
  describe(`deck notes (seat ${seat})`, () => {
    const off = (b, rule) =>
      (b.e.cpuReviewRules = { [rule]: side(seat, false, true) });

    it("banishes Giant Rex only once its effect is used up", () => {
      const b = board(seat);
      const rex = b.put("Giant Rex", b.foe, L.MZONE);
      const affects = (effect) =>
        b
          .ctx()
          .removalAffects({ code: id(effect), controller: b.me }, rex, effect);
      for (const effect of [
        "Bottomless Trap Hole",
        "Dark Core",
        "Chaos Sorcerer",
      ])
        expect(affects(effect)).toBe(false);
      expect(affects("Smashing Ground")).toBe(true);
      off(b, "giantRexReturns");
      expect(affects("Dark Core")).toBe(true);
      delete b.e.cpuReviewRules;
      b.e.activationCounts = new Map([[`${b.e.turn}:${b.foe}:${rex.code}`, 1]]);
      expect(affects("Dark Core")).toBe(true);
    });
    it("aims Caius at another card than Giant Rex when there is one", () => {
      const b = board(seat);
      const rex = b.put("Giant Rex", b.foe, L.MZONE);
      const elf = b.put("Mystical Elf", b.foe, L.MZONE);
      const score = (c) => b.ctx().targetScore("Caius the Shadow Monarch", c);
      expect(score(elf)).toBeGreaterThan(score(rex));
    });
    it("picks the noted card with Gold Sarcophagus", () => {
      const b = board(seat);
      const [envoy, blast, pot] = [ENVOY, "Blast Magician", "Pot of Greed"].map(
        (cardName) => b.put(cardName, b.me, L.DECK),
      );
      const score = (c) => b.ctx().targetScore("Gold Sarcophagus", c);
      expect(score(blast)).toBeGreaterThan(score(pot));
      expect(score(envoy)).toBeLessThan(score(blast));
      b.put("Primal Seed", b.me, L.HAND);
      expect(score(envoy)).toBeGreaterThan(score(pot));
    });
    it("keeps Raiza while they have no card, and never Sets a Bone Tower", () => {
      const b = board(seat);
      const raiza = b.put("Raiza the Storm Monarch", b.me, L.HAND);
      const tower = b.put("Soul-Absorbing Bone Tower", b.me, L.HAND);
      expect(b.e.keptInHand(raiza, seat)).toBe(true);
      expect(b.e.keptInHand(tower, seat)).toBe(false);
      expect(b.e.keptOffSet(tower, seat)).toBe(true);
      b.put("Mystical Elf", b.foe, L.MZONE);
      expect(b.e.keptInHand(raiza, seat)).toBe(false);
    });
    it("holds Black Dragon's Chick behind another monster", () => {
      const b = board(seat);
      const chick = b.put("Black Dragon's Chick", b.me, L.HAND);
      expect(b.e.keptInHand(chick, seat)).toBe(false);
      b.put("Mystical Elf", b.me, L.MZONE);
      expect(b.e.keptInHand(chick, seat)).toBe(true);
      b.put("Red-Eyes Black Dragon", b.me, L.HAND);
      expect(b.e.keptInHand(chick, seat)).toBe(false);
    });
    it("waits for Main Phase 2 to Set into a Gigantes, or Inferno Tempest", () => {
      const b = board(seat);
      const tempest = b.put("Inferno Tempest", b.me, L.HAND);
      const mirror = b.put("Mirror Force", b.me, L.HAND);
      const allowed = (c, to_bp) => b.ctx(idle(seat, { to_bp })).setAllowed(c);
      expect(allowed(mirror, true)).toBe(true);
      expect(allowed(tempest, true)).toBe(false);
      expect(allowed(tempest, false)).toBe(true);
      b.put("Gigantes", b.foe, L.MZONE);
      expect(allowed(mirror, true)).toBe(false);
      expect(allowed(mirror, false)).toBe(true);
    });
    it("leaves Cat's Ear Tribe in Attack Position against unboosted monsters", () => {
      const b = board(seat);
      const cat = b.put("Cat's Ear Tribe", b.me, L.MZONE);
      const raider = b.put("Vorse Raider", b.foe, L.MZONE);
      expect(b.ctx().staysInAttack(cat)).toBe(true);
      raider.attack += 500;
      expect(b.ctx().staysInAttack(cat)).toBe(false);
    });
    it("drops Messenger of Peace for a second copy beside Blast Magician", () => {
      const b = board(seat, { phase: 2 });
      const messenger = b.put("Messenger of Peace", b.me, L.SZONE, {
        position: FACE_UP_SPELL,
      });
      b.put("Blast Magician", b.me, L.MZONE);
      expect(b.ctx().releaseUpkeep(messenger.code)).toBe(false);
      b.put("Messenger of Peace", b.me, L.HAND);
      expect(b.ctx().releaseUpkeep(messenger.code)).toBe(true);
    });
    it("revives Blast Magician at once", () => {
      const b = board(seat);
      const reborn = b.put("Monster Reborn", b.me, L.HAND);
      const blast = b.put("Blast Magician", b.foe, L.GRAVE);
      const skull = b.put("Summoned Skull", b.me, L.GRAVE);
      const smart = b.ctx(idle(seat, { activates: [reborn] }));
      expect(smart.activation(reborn)).toBeGreaterThan(100);
      expect(smart.targetScore("Monster Reborn", blast, {})).toBeGreaterThan(
        smart.targetScore("Monster Reborn", skull, {}) ?? 0,
      );
    });
    it("Tributes for a Monarch with Ultimate Offering in their Battle Phase", () => {
      const b = board(seat, { player: 1 - seat, phase: BATTLE_STEP });
      const offering = b.put("Ultimate Offering", b.me, L.SZONE, {
        position: FACE_UP_SPELL,
      });
      const zaborg = b.put("Zaborg the Thunder Monarch", b.me, L.HAND);
      const juragedo = b.put("Juragedo", b.me, L.HAND);
      const value = () =>
        b.ctx(chainPrompt(seat, [offering])).activation(offering, true);
      b.put("Blue-Eyes White Dragon", b.foe, L.MZONE);
      const jar = b.put("Cyber Jar", b.me, L.MZONE, {
        position: FACE_DOWN_DEFENSE,
      });
      expect(value()).toBeLessThan(0);
      Object.assign(jar, { code: id("Dandylion"), position: FACE_UP_DEFENSE });
      expect(value()).toBeGreaterThan(0);
      const score = (c) => b.ctx().targetScore("Ultimate Offering", c);
      expect(score(zaborg)).toBeGreaterThan(score(juragedo));
    });
    it("never pays Ultimate Offering for Juragedo, nor Sets a second one", () => {
      const b = board(seat, { player: 1 - seat, phase: END_PHASE });
      const offering = b.put("Ultimate Offering", b.me, L.SZONE, {
        position: FACE_UP_SPELL,
      });
      b.put("Juragedo", b.me, L.HAND);
      const smart = b.ctx(chainPrompt(seat, [offering]));
      expect(smart.activation(offering, true)).toBeLessThan(0);
      const second = b.put("Ultimate Offering", b.me, L.HAND);
      expect(b.ctx(idle(seat, { to_bp: false })).setAllowed(second)).toBe(
        false,
      );
    });
    it("holds Juragedo while their attack hits our Set Cyber Jar", () => {
      const b = board(seat, { player: 1 - seat, phase: 8 });
      const juragedo = b.put("Juragedo", b.me, L.HAND);
      const jar = b.put("Cyber Jar", b.me, L.MZONE, {
        position: FACE_DOWN_DEFENSE,
      });
      b.e.attackCard = b.put("Vorse Raider", b.foe, L.MZONE);
      const value = () =>
        b.ctx(chainPrompt(seat, [juragedo])).activation(juragedo, true);
      expect(value()).toBeGreaterThan(0);
      b.e.attackTarget = jar;
      expect(value()).toBeLessThan(0);
    });
    it("holds Giant Trunade until the Manawyddan deck can fuse", () => {
      const b = board(seat);
      const trunade = b.put("Giant Trunade", b.me, L.HAND);
      b.put("Mirror Force", b.foe, L.SZONE, { position: SET_SPELL });
      b.put("Jar of Greed", b.foe, L.SZONE, { position: SET_SPELL });
      b.put("Meteor Black Dragon", b.me, L.EXTRA);
      b.put("Masked Dragon", b.me, L.DECK);
      const prompt = idle(seat, { activates: [trunade] });
      expect(b.ctx(prompt).activation(trunade)).toBe(-1);
    });
  });
