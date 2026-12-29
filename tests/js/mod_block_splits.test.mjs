// "Split into smaller blocks" (data/mod-blocks.json "splits"): each older block and its smaller blocks, played on the same
// board with the same choices, must leave the same board.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { splitEffect } from "../../mod-maker/mod-block-text.js";
import {
  M,
  R,
  buildCards,
  playCase,
  TEST_CARD,
} from "./helpers/block_duel.mjs";

const MOD_BLOCKS = JSON.parse(
  readFileSync("assets/data/mod-blocks.json", "utf8"),
);
const TIMEOUT = 120000;
const BLUE_EYES = 89631139;
const CELTIC = 91152256;
const KURIBOH = 40640057;
const SWORDS = 72302403;
const MIRROR_FORCE = 44095762;
const SETTINGS = { self_atk_if_attr: { attr: "LIGHT", n: 500 } };
const ALWAYS_ON = ["self_atk_if_attr"];
const DIE_FACES = 6; // each run picks this choice and rolls this result, so every choice and result is played
const BOARDS = [
  {
    you: { monsters: [CELTIC, KURIBOH] },
    opponent: {
      monsters: [KURIBOH, BLUE_EYES],
      spells: [MIRROR_FORCE, SWORDS],
      hand: [CELTIC, KURIBOH, BLUE_EYES],
    },
  },
  {
    you: { monsters: [KURIBOH] },
    opponent: { monsters: [KURIBOH], spells: [SWORDS] },
  },
];

// What a player sees of a board: each place's cards in a fixed order, with their ATK, DEF and position.
const seen = (side) =>
  JSON.stringify(
    Object.entries(side).map(([place, cards]) =>
      Array.isArray(cards)
        ? [
            place,
            cards
              .filter((c) => c.code !== TEST_CARD || place === "monsters")
              .map((c) => [c.code, c.attack, c.defense, c.position].join()),
          ]
        : [place, cards],
    ),
  );

const dieShows = (
  result,
) => `local d=Effect.GlobalEffect() d:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
d:SetCode(EFFECT_TOSS_DICE_CHOOSE) d:SetOperation(function() Duel.SetDiceResult(${result}) end) Duel.RegisterEffect(d,0)`;

function pair(key, board, option) {
  const always = ALWAYS_ON.includes(key);
  const whole = {
    kind: always ? "continuous" : "activated",
    conds: [],
    costs: [],
    acts: [{ k: key, ...SETTINGS[key] }],
    limits: [],
    others: [],
  };
  return [whole, splitEffect(MOD_BLOCKS, whole)].map((effect) => ({
    slot: always ? "m_main" : "s_normal",
    effect,
    passive: always,
    ...board,
    lua: dieShows(option + 1),
    you: {
      ...board.you,
      [always ? "monsters" : "hand"]: [
        TEST_CARD,
        ...((always && board.you.monsters) || []),
      ],
    },
    answer: (e, p) =>
      p.type === M.SELECT_OPTION
        ? {
            type: R.SELECT_OPTION,
            index: Math.min(option, p.options.length - 1),
          }
        : null,
  }));
}

it.each(Object.keys(MOD_BLOCKS.splits))(
  "%s and its smaller blocks play the same",
  async (key) => {
    const cases = BOARDS.flatMap((board) =>
      Array.from({ length: DIE_FACES }, (_, option) =>
        pair(key, board, option),
      ),
    ).flat();
    const built = buildCards(cases);
    const results = [];
    for (const [i, one] of cases.entries()) {
      const { e, after, errors } = await playCase(one, built[i]);
      expect(errors).toEqual([]);
      results.push([seen(after.you), seen(after.opp)]);
      e.destroy();
    }
    for (let i = 0; i < results.length; i += 2)
      expect(results[i + 1], `board and choice ${i / 2}`).toEqual(results[i]);
  },
  TIMEOUT,
);
