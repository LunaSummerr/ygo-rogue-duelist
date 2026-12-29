// The randomizer audit's text checks (tools/randomizer_audit/checks.mjs) on activations like the ones the duel engine
// logged in the second 10,000-card audit (Dec 26). The texts below did what they say, and the old checker flagged them:
// a coin toss or die roll before a ";" read as a cost, a delayed "When it is destroyed, inflict ..." read as a missing
// action, an LP payment inside the effect ("by paying 1000 LP"), "each player tosses a coin". Real mismatches must still
// be found.
import { describe, expect, it } from "vitest";
import {
  LOCATION,
  checkEffect,
  parseEffect,
} from "../../tools/randomizer_audit/checks.mjs";

const OWN = 0,
  OPPONENT = 1;
const MAIN_PHASE = 4;
/** One undisturbed activation by player 0 that paid cost and did res. */
const act = (res, cost = []) => ({
  turn: 1,
  phase: MAIN_PHASE,
  turnPlayer: OWN,
  controller: OWN,
  location: LOCATION.MZONE,
  cost,
  res,
  solved: true,
  negated: false,
});
const kinds = (text, acts) => checkEffect(text, acts).map((f) => f.kind);

describe("randomizer audit checks: texts that do what they say", () => {
  it("a coin toss before the semicolon is what the effect does", () => {
    const text =
      "Once per turn: You can call a coin toss; if you call it wrong, halve your LP, rounded up.";
    expect(parseEffect(text).cost).toBe("");
    expect(kinds(text, [act([{ kind: "coin", player: OWN }])])).toEqual([]);
  });

  it("each player tosses a coin, and each one gains or takes damage", () => {
    const text =
      'Activate only if it is your turn. Each player tosses a coin; if it is Heads, that player gains 2000 LP, and if it is Tails, that player takes 2000 damage. You can only activate 1 "Assault on GHQ" per turn.';
    const res = [
      { kind: "coin", player: OWN },
      { kind: "coin", player: OPPONENT },
      { kind: "recover", player: OPPONENT, amount: 2000 },
      { kind: "damage", player: OWN, amount: 2000 },
    ];
    expect(kinds(text, [act(res)])).toEqual([]);
  });

  it("a die roll and what its results do, before the semicolon", () => {
    const text =
      "Roll a six-sided die. 1-2: Nothing happens. 3-6: Shuffle this card face-up into your Deck; when you draw it, send it to the GY, then target 1 other card in your GY and add it to your hand.";
    const res = [
      { kind: "dice", player: OWN },
      { kind: "todeck", fromLoc: LOCATION.SZONE, toLoc: LOCATION.DECK },
    ];
    expect(kinds(text, [act(res)])).toEqual([]);
    const reaper =
      "When this card is destroyed by battle and sent to the GY: Roll a six-sided die; Special Summon 1 Fairy monster from your GY whose Level equals the result.";
    expect(kinds(reaper, [act([{ kind: "dice", player: OWN }])])).toEqual([]);
  });

  it("damage a Token inflicts later, when it is destroyed", () => {
    const text =
      'FLIP: Special Summon 1 "Poisonous Snake Token" (Reptile/EARTH/Level 3/ATK 1200/DEF 1200). When it is destroyed by battle, inflict 500 damage to your opponent.';
    const summon = [{ kind: "token" }, { kind: "ss", controller: OWN }];
    expect(kinds(text, [act(summon), act(summon)])).toEqual([]);
  });

  it("an action written before a semicolon that is not a cost's", () => {
    const swordsman =
      "Before damage calculation, if this card attacks a face-down Defense Position monster: Destroy that monster; if your opponent owns it, you can place it on top of their Deck instead, then change this card to face-down Defense Position.";
    const destroyed = [
      { kind: "destroy", fromLoc: LOCATION.MZONE, fromCtl: OPPONENT, card: 1 },
      { kind: "position" },
    ];
    expect(kinds(swordsman, [act(destroyed)])).toEqual([]);
    const treasure =
      "Shuffle this card face-up into your Deck; when you draw it, send it to the GY, then target 1 other card in your GY and add it to your hand.";
    const shuffled = [
      { kind: "todeck", fromLoc: LOCATION.SZONE, toLoc: LOCATION.DECK },
    ];
    expect(kinds(treasure, [act(shuffled)])).toEqual([]);
  });

  it("a die result that destroys the other side's cards", () => {
    const text =
      "Roll a six-sided die. 1-2: Destroy all cards you control. 3-6: Destroy all cards your opponent controls.";
    const theirs = [
      { kind: "dice", player: OWN },
      { kind: "destroy", fromLoc: LOCATION.MZONE, fromCtl: OPPONENT, card: 1 },
    ];
    const mine = [
      { kind: "dice", player: OWN },
      { kind: "destroy", fromLoc: LOCATION.MZONE, fromCtl: OWN, card: 2 },
    ];
    expect(kinds(text, [act(theirs), act(mine)])).toEqual([]);
  });

  it("a semicolon inside the effect, before what it does", () => {
    const text =
      "Once per turn: You can banish 1 random card from your opponent's hand face-down; it returns to their hand during their 4th Standby Phase after this effect resolves.";
    const banished = [
      { kind: "banish", fromLoc: LOCATION.HAND, fromCtl: OPPONENT, card: 1 },
    ];
    expect(kinds(text, [act(banished), act(banished)])).toEqual([]);
  });

  it("destroying the targets it chose on both sides", () => {
    const text =
      "Target 2 monsters you control and 1 monster your opponent controls; destroy all 3 targets, then all face-up monsters you control become Dragon-Type until the End Phase.";
    const res = [
      { kind: "destroy", fromLoc: LOCATION.MZONE, fromCtl: OPPONENT, card: 1 },
      { kind: "destroy", fromLoc: LOCATION.MZONE, fromCtl: OWN, card: 2 },
    ];
    expect(kinds(text, [act(res)])).toEqual([]);
  });

  it("another card's effect applied as its own", () => {
    const text =
      "Pay 1000 LP, then target 1 Spell in your opponent's GY; use it as your own card and apply its effect.";
    const res = [
      { kind: "destroy", fromLoc: LOCATION.SZONE, fromCtl: OWN, card: 3 },
    ];
    const paid = [{ kind: "lp", player: OWN, amount: 1000 }];
    expect(kinds(text, [act(res, paid)])).toEqual([]);
  });

  it("an LP payment written inside the effect", () => {
    const text =
      "During a Main Phase: You can Normal Summon/Set 1 monster from your hand without Tributing by paying 1000 LP if it requires 1 Tribute, or 2000 LP if it requires 2.";
    const paid = [{ kind: "lp", player: OWN, amount: 2000 }];
    expect(kinds(text, [act([], paid)])).toEqual([]);
  });
});

describe("randomizer audit checks: real mismatches are still found", () => {
  it("LP paid that the text never mentions", () => {
    const text =
      "Once per turn: You can destroy 1 monster your opponent controls.";
    const paid = [{ kind: "lp", player: OWN, amount: 1000 }];
    expect(kinds(text, [act([], paid)])).toContain("cost");
  });

  it("damage the text does not inflict", () => {
    const text = "Draw 1 card.";
    const res = [
      { kind: "draw", player: OWN, amount: 1 },
      { kind: "damage", player: OPPONENT, amount: 500 },
    ];
    expect(kinds(text, [act(res)])).toContain("extra");
  });

  it("a card of the wrong side destroyed", () => {
    const text = "Destroy 1 monster your opponent controls.";
    const own = [
      { kind: "destroy", fromLoc: LOCATION.MZONE, fromCtl: OWN, card: 2 },
    ];
    expect(kinds(text, [act(own)])).toContain("side");
  });

  it("damage to the wrong player", () => {
    const text = "Inflict 800 damage to your opponent.";
    const res = [{ kind: "damage", player: OWN, amount: 800 }];
    expect(kinds(text, [act(res)])).toContain("side");
  });

  it("a plain damage clause that never happened", () => {
    const text =
      "Destroy 1 monster your opponent controls, then inflict 500 damage to your opponent.";
    const destroyed = [
      { kind: "destroy", fromLoc: LOCATION.MZONE, fromCtl: OPPONENT, card: 1 },
    ];
    expect(kinds(text, [act(destroyed), act(destroyed)])).toContain("missing");
  });
});
