// Duels for the settings the older card blocks gained (data/mod-blocks.json "changed" and "durations"): the test card
// with a new setting, the board, and what must be true afterwards. mod_blocks.test.mjs plays them.
import { TEST_CARD, M, R, I } from "./block_duel.mjs";

const BLUE_EYES = 89631139; // Level 8 LIGHT Dragon, 3000/2500
const CELTIC = 91152256; // Level 4 EARTH Warrior, 1400/1200
const KURIBOH = 40640057; // Level 1 DARK Fiend, 300/200
const POT = 55144522; // Normal Spell
const BLUE_EYES_ULTIMATE = 23995346; // 3 "Blue-Eyes White Dragon"
const MIRROR_FORCE = 44095762; // Normal Trap
const JAR_OF_GREED = 83968380; // Normal Trap: draw 1
const GAIN = { k: "recover", n: 1000 };
const HAND = [TEST_CARD];
const count = (cards, code) =>
  cards.filter((card) => card.code === code).length;
const has = (cards, code) => count(cards, code) > 0;
const find = (cards, code) => cards.find((card) => card.code === code);
const act = (piece, more = {}) => ({ effect: { acts: [piece], ...more } });
const lp =
  (amount) =>
  ({ after }) =>
    after.you.lp === amount;

const cost = (piece, you, expect) => ({
  name: piece.k,
  effect: { costs: [piece], acts: [GAIN] },
  you: { ...you, hand: [...HAND, ...(you.hand || [])] },
  expect: (r) => lp(9000)(r) && expect(r),
});
const COSTS = [
  cost(
    { k: "discard_dragon_cost", n: 2 },
    { hand: [BLUE_EYES, BLUE_EYES, CELTIC] },
    ({ after }) => count(after.you.gy, BLUE_EYES) === 2,
  ),
  cost(
    { k: "discard_wind_cost", race: "Fiend" },
    { hand: [KURIBOH, CELTIC] },
    ({ after }) => has(after.you.gy, KURIBOH),
  ),
  cost(
    { k: "discard_spell_cost", kind: "trap" },
    { hand: [POT, MIRROR_FORCE] },
    ({ after }) => has(after.you.gy, MIRROR_FORCE),
  ),
  cost(
    { k: "discard_spell", kind: "trap" },
    { hand: [POT, MIRROR_FORCE] },
    ({ after }) => has(after.you.gy, MIRROR_FORCE),
  ),
  cost(
    { k: "discard_monster_cost", race: "Warrior" },
    { hand: [BLUE_EYES, CELTIC] },
    ({ after }) => has(after.you.gy, CELTIC),
  ),
  cost(
    { k: "banish_gy", n: 1, kind: "spell" },
    { gy: [CELTIC, POT] },
    ({ after }) => has(after.you.banished, POT),
  ),
  cost(
    { k: "freed_banish_light", n: 1 },
    { gy: [CELTIC, BLUE_EYES] },
    ({ after }) => has(after.you.banished, BLUE_EYES),
  ),
  cost(
    { k: "lekunga_banish_water", race: "Warrior", n: 1 },
    { gy: [CELTIC, BLUE_EYES] },
    ({ after }) => has(after.you.banished, CELTIC),
  ),
  cost(
    { k: "strike_ninja_banish_dark_gy", n: 1 },
    { gy: [CELTIC, KURIBOH] },
    ({ after }) => has(after.you.banished, KURIBOH),
  ),
  cost(
    { k: "send_fire_monster_cost", race: "Warrior" },
    { monsters: [CELTIC, BLUE_EYES] },
    ({ after }) => has(after.you.gy, CELTIC),
  ),
];

const conditionOf = (k, setting, holds) => ({
  name: `${k} ${holds ? "holds" : "does not hold"}`,
  effect: { conds: [{ k, ...setting }], acts: [GAIN] },
  you: { hand: HAND },
  expect: (r) => Boolean(r.offered) === holds,
});
const moment = (piece, event, board) => ({
  name: `${piece.k} is seen`,
  slot: "m_main",
  effect: { conds: [piece], acts: [GAIN] },
  trigger: true,
  event,
  ...board,
  you: { ...board.you, monsters: [TEST_CARD, ...(board.you?.monsters || [])] },
  expect: ({ before, after }) => after.you.lp > before.you.lp,
});
const CONDITIONS = [
  conditionOf("lp_low", { n: 8000 }, true),
  conditionOf("lp_low", { n: 7999 }, false),
  moment(
    { k: "your_faceup_fire_destroyed", attr: "EARTH" },
    `Duel.Destroy(Duel.GetMatchingGroup(Card.IsCode,0,LOCATION_MZONE,0,nil,${CELTIC}),REASON_EFFECT)`,
    { you: { monsters: [CELTIC] } },
  ),
  {
    name: "beast_battle_damage_opp is seen",
    slot: "m_main",
    effect: {
      conds: [{ k: "beast_battle_damage_opp", race: "Dragon" }],
      acts: [GAIN],
    },
    passive: true,
    trigger: true,
    you: { monsters: [TEST_CARD, BLUE_EYES] },
    until: (e) => e.lp[0] > 8000 || e.turn > 5,
    expect: ({ after }) => after.you.lp > 8000,
  },
  {
    name: "attacked_by_non_zombie is seen",
    slot: "m_main",
    effect: {
      conds: [{ k: "attacked_by_non_zombie", race: "Fiend" }],
      acts: [{ k: "recover", n: 5000 }],
    },
    passive: true,
    you: { monsters: [TEST_CARD] },
    opponent: { monsters: [BLUE_EYES] },
    until: (e) => e.turn > 4,
    answer: (e, p) =>
      p.type === M.SELECT_BATTLECMD && p.player === 1 && p.attacks.length
        ? { type: R.SELECT_BATTLECMD, action: 1, index: 0 }
        : null,
    expect: ({ after }) => after.you.lp > 8000,
  },
];

const ACTIONS = [
  {
    ...act({ k: "revive", n: 2, level_min: 5, position: "defense" }),
    name: "revive",
    you: { hand: HAND, gy: [BLUE_EYES, CELTIC] },
    expect: ({ after }) =>
      find(after.you.monsters, BLUE_EYES)?.position === 4 &&
      !has(after.you.monsters, CELTIC),
  },
  {
    ...act({ k: "revive", n: 2 }),
    name: "revive keeps Level 4 or lower",
    you: { hand: HAND, gy: [BLUE_EYES, CELTIC] },
    expect: ({ after }) =>
      has(after.you.monsters, CELTIC) && !has(after.you.monsters, BLUE_EYES),
  },
  {
    ...act({ k: "ss_hand", race: "Dragon" }),
    name: "ss_hand",
    you: { hand: [...HAND, BLUE_EYES, CELTIC] },
    expect: ({ after }) => has(after.you.monsters, BLUE_EYES),
  },
  {
    ...act({ k: "gy_to_hand", n: 2, kind: "spell" }),
    name: "gy_to_hand",
    you: { hand: HAND, gy: [POT, POT, CELTIC] },
    expect: ({ after }) => count(after.you.hand, POT) === 2,
  },
  {
    ...act({ k: "all_your_monsters_dragon_turn", race: "Fiend" }),
    name: "all_your_monsters_dragon_turn",
    you: { hand: HAND, monsters: [CELTIC] },
    expect: ({ after }) => Number(after.you.monsters[0].race) === 8,
  },
  {
    ...act({ k: "indestructible_low_water_turn", level_max: 4, attr: "EARTH" }),
    name: "indestructible_low_water_turn",
    you: { hand: HAND, monsters: [CELTIC] },
    event: `Duel.Destroy(Duel.GetFieldGroup(0,LOCATION_MZONE,0),REASON_EFFECT)`,
    moves: ["activate", 900200002],
    expect: ({ after }) => has(after.you.monsters, CELTIC),
  },
  {
    ...act({ k: "recover_per_banished", n: 300 }),
    name: "recover_per_banished",
    slot: "m_main",
    trigger: true,
    effect: {
      conds: [{ k: "non_token_banished" }],
      acts: [{ k: "recover_per_banished", n: 300 }],
    },
    you: { monsters: [TEST_CARD], gy: [CELTIC, KURIBOH] },
    event:
      "Duel.Remove(Duel.GetMatchingGroup(Card.IsMonster,0,LOCATION_GRAVE,0,nil),POS_FACEUP,REASON_EFFECT)",
    expect: lp(8600),
  },
  {
    ...act({ k: "ultimate_offering_summon", race: "Warrior" }),
    name: "ultimate_offering_summon",
    you: { hand: [...HAND, KURIBOH, CELTIC] },
    expect: ({ after }) => has(after.you.monsters, CELTIC),
  },
  {
    ...act({ k: "limiter_removal", race: "Warrior" }),
    name: "limiter_removal",
    you: { hand: HAND, monsters: [CELTIC] },
    expect: ({ after }) => after.you.monsters[0].attack === 2800,
  },
  {
    ...act({ k: "spell_absorbing_life", n: 100 }),
    name: "spell_absorbing_life",
    you: { hand: HAND, monsters: [KURIBOH] },
    expect: lp(8100),
  },
  {
    ...act({ k: "draw_until_seven", n: 3 }),
    name: "draw_until_seven",
    you: { hand: HAND },
    expect: ({ after }) => after.opp.hand.length === 3,
  },
  {
    ...act({ k: "hand_limit_7_duel", n: 1, who: "both" }),
    name: "hand_limit_7_duel",
    you: { hand: [...HAND, KURIBOH, KURIBOH, KURIBOH] },
    until: (e) => e.turn >= 4,
    expect: ({ after }) => after.you.hand.length === 1,
  },
  {
    name: "hand_limit_opp",
    slot: "s_cont",
    effect: {
      kind: "continuous",
      acts: [{ k: "hand_limit_opp", n: 1, who: "you" }],
    },
    you: { hand: [...HAND, KURIBOH, KURIBOH, KURIBOH] },
    until: (e) => e.turn >= 4,
    expect: ({ after }) => after.you.hand.length === 1,
  },
  {
    name: "chain_burst",
    slot: "s_cont",
    effect: { kind: "continuous", acts: [{ k: "chain_burst", n: 300 }] },
    you: { spells_up: [TEST_CARD], spells: [JAR_OF_GREED] },
    moves: [JAR_OF_GREED],
    expect: lp(7700),
  },
  ...[
    ["hand", { hand: 3 }, "gy"],
    ["field", { monsters: 3 }, "gy"],
    ["deck", { deck: 3 }, "gy"],
    ["banish_gy", { gy: 3 }, "banished"],
    ["banish_all", { hand: 1, gy: 2 }, "banished"],
    ["shuffle", { hand: 1, gy: 2 }, "deck"],
  ].map(([materials, places, end]) => ({
    ...act({ k: "fusion_summon", materials }),
    name: `fusion_summon ${materials}`,
    you: {
      hand: [
        ...HAND,
        BLUE_EYES_ULTIMATE,
        ...Array(places.hand || 0).fill(BLUE_EYES),
      ],
      ...Object.fromEntries(
        Object.entries(places)
          .filter(([place]) => place !== "hand")
          .map(([place, n]) => [place, Array(n).fill(BLUE_EYES)]),
      ),
    },
    expect: ({ after }) =>
      has(after.you.monsters, BLUE_EYES_ULTIMATE) &&
      count(after.you[end], BLUE_EYES) === 3,
  })),
  {
    ...act({ k: "fusion_summon", materials: "banish_gy" }),
    name: "fusion_summon banish_gy needs the GY",
    you: {
      hand: [...HAND, BLUE_EYES, BLUE_EYES, BLUE_EYES, BLUE_EYES_ULTIMATE],
    },
    expect: (r) => !r.offered,
  },
  {
    ...act({
      k: "move_target",
      side: "opp",
      zone: "mzone",
      kind: "monster",
      n: 1,
      to: "deckbottom",
    }),
    name: "move_target to the bottom of the Deck",
    you: { hand: HAND },
    opponent: { monsters: [CELTIC] },
    expect: ({ after }) => has(after.opp.deck, CELTIC),
  },
  {
    ...act({
      k: "move_target",
      side: "opp",
      zone: "mzone",
      kind: "monster",
      n: 1,
      to: "banish_down",
    }),
    name: "move_target banished face-down",
    you: { hand: HAND },
    opponent: { monsters: [CELTIC] },
    expect: ({ after }) =>
      after.opp.banished.length === 1 &&
      (after.opp.banished[0].position & 10) > 0,
  },
  {
    ...act({
      k: "move_select",
      side: "you",
      zone: "mzone",
      kind: "monster",
      n: 1,
      to: "give",
    }),
    name: "move_select to the other player",
    you: { hand: HAND, monsters: [CELTIC] },
    expect: ({ after }) => has(after.opp.monsters, CELTIC),
  },
  {
    ...act({
      k: "search_sel",
      zone: "deck",
      kind: "spell",
      stype: "equip",
      n: 1,
    }),
    name: "search_sel by kind of Spell",
    you: { hand: HAND, deck: [65169794] },
    expect: ({ after }) => has(after.you.hand, 65169794),
  },
];

// Changes that last another time: seen again on your next turn (5) or gone by then.
const lasting = (piece, duration, turn, attack) => ({
  ...act({ ...piece, duration }),
  name: `${piece.k} ${duration} on turn ${turn}`,
  you: { hand: HAND, monsters: [CELTIC] },
  until: (e) => e.turn >= turn,
  answer: (e, p) =>
    p.type === M.SELECT_IDLECMD && p.to_ep
      ? { type: R.SELECT_IDLECMD, action: I.TO_EP, index: null }
      : null,
  expect: ({ after }) => find(after.you.monsters, CELTIC)?.attack === attack,
});
const ALL_ATK = {
  k: "stat_mod_all",
  side: "you",
  zone: "mzone",
  kind: "monster",
  faceup: true,
  n: 500,
  sign: "plus",
  stats: ["ATK"],
  filter: "face-up monsters you control",
};
const DURATIONS = [
  lasting(ALL_ATK, "your_next_turn", 5, 1900),
  lasting(ALL_ATK, "your_next_turn", 6, 1400),
  lasting(ALL_ATK, "your_standby", 4, 1900),
  lasting(ALL_ATK, "your_standby", 5, 1400),
  lasting(
    {
      k: "stat_mod_target",
      stat: "ATK",
      mode: "add",
      n: 500,
      side: "you",
      kind: "monster",
      filter: "1 face-up monster you control",
    },
    "permanent",
    5,
    1900,
  ),
  lasting(
    {
      k: "stat_gain_target_sel",
      side: "you",
      kind: "monster",
      n: 500,
      filter: "monster you control",
    },
    "opp_turn",
    4,
    1900,
  ),
  lasting(
    {
      k: "target_gain_atk_equal_def",
      side: "you",
      kind: "monster",
      filter: "1 monster you control",
    },
    "permanent",
    5,
    2600,
  ),
  lasting(
    {
      k: "set_atk_all_turn",
      side: "you",
      kind: "monster",
      n: 100,
      filter: "monsters you control",
    },
    "permanent",
    5,
    100,
  ),
];

export const CHANGED_CASES = [
  ...COSTS,
  ...CONDITIONS,
  ...ACTIONS,
  ...DURATIONS,
];
