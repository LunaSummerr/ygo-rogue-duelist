// Every effect block of the Mod Maker (data/mod-blocks.json) played in the duel engine, on a card, and the "or" block's
// choice by the CPU. The duels are in helpers/mod_block_cases.mjs.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CASES } from "./helpers/mod_block_cases.mjs";
import { CHANGED_CASES } from "./helpers/mod_block_changed_cases.mjs";
import {
  M,
  buildCards,
  failures,
  playCase,
  TEST_CARD,
} from "./helpers/block_duel.mjs";

const MOD_BLOCKS = JSON.parse(
  readFileSync("assets/data/mod-blocks.json", "utf8"),
);
const PARTS = 4;
const TIMEOUT = 120000;
const allCases = [...CASES, ...CHANGED_CASES];
// Every block key a value holds, however deep.
const keysIn = (value) =>
  value && typeof value === "object"
    ? [...(value.k ? [value.k] : []), ...Object.values(value).flatMap(keysIn)]
    : [];

describe("Mod Maker blocks on cards", () => {
  it("has a duel for every block", () => {
    const played = new Set(
      allCases.flatMap((one) => keysIn(one.effect || one.effects)),
    );
    const blocks = Object.values(MOD_BLOCKS.blocks).flatMap(Object.keys);
    const older = Object.values(MOD_BLOCKS.changed).flatMap(Object.keys);
    // played through the older blocks that become them
    const reached = ["banish_cards", "send_yours", "fusion_summon_from"];
    expect(
      [...blocks, ...older].filter(
        (key) => !played.has(key) && !reached.includes(key),
      ),
    ).toEqual([]);
  });
  it.each(Array.from({ length: PARTS }, (_, i) => i))(
    "play in a duel, part %i",
    async (part) =>
      expect(await failures(allCases, buildCards, part, PARTS)).toEqual([]),
    TIMEOUT,
  );
});

describe('the CPU and the "or" block', () => {
  const BLUE_EYES = 89631139;
  const branches = [
    { acts: [{ k: "recover", n: 100 }] },
    { acts: [{ k: "draw", n: 2 }] },
  ];
  const choice = (more) => ({
    acts: [{ k: "choose_effect", branches, ...more }],
  });
  it("takes the better effect it can use", async () => {
    const one = { effect: choice(), you: { hand: [TEST_CARD] } };
    const { e, after, before } = await playCase(one, buildCards([one])[0]);
    expect(after.you.hand.length).toBe(before.you.hand.length + 1);
    e.destroy();
  });
  it("leaves the opponent of the card the worse effect", async () => {
    const one = { effect: choice({ who: "opp" }), you: { hand: [TEST_CARD] } };
    const { e, after } = await playCase(one, buildCards([one])[0]);
    expect(after.you.lp).toBe(8100);
    e.destroy();
  });
  it("activates the card by itself on its own turn", async () => {
    const one = {
      effect: choice(),
      passive: true,
      you: { monsters: [BLUE_EYES] },
      opponent: { hand: [TEST_CARD] },
      until: (e) => e.turn > 4,
    };
    const { e, after, prompts } = await playCase(one, buildCards([one])[0]);
    expect(after.opp.gy.some((card) => card.code === TEST_CARD)).toBe(true);
    expect(
      prompts.some(
        (prompt) => prompt.type === M.SELECT_OPTION && prompt.player === 1,
      ),
    ).toBe(true);
    e.destroy();
  });
});
