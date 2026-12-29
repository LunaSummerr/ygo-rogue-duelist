// Relic-aware CPU moves (android/web/src/ai/relic-play.js) for whichever seat owns the relic, the player's seat under
// Millennium Puzzlebox included. The duel is a stub: each rule reads only the board, LP, relic lists and prompt.
import { describe, expect, it } from "vitest";
import { M, R, I, B, L } from "../../android/web/src/engine/engine.js";
import {
  relicPlay,
  relicRule,
  SHIELD_BASH,
  LABYRINTH_BASTION,
} from "../../android/web/src/ai/relic-play.js";

const ATTACK_TARGET_HINT = 549;
const FACE_UP_ATTACK = 0x1;
const FACE_UP_DEFENSE = 0x4;
const monster = (sequence, attack, defense, position = FACE_UP_ATTACK) => ({
  code: 100 + sequence,
  sequence,
  attack,
  defense,
  position,
  location: L.MZONE,
});
// A duel with `relics` on each seat, the given monsters and LP; the smart context reads board ATK/DEF.
const stubDuel = ({
  relics = [[], []],
  mine = [],
  theirs = [],
  lp = [8000, 8000],
}) => ({
  aiModifiers: { activeRelics: relics },
  lp,
  turn: 3,
  query: (side, loc) => (loc === L.MZONE ? (side === 0 ? mine : theirs) : []),
  attackLooping: () => false,
});
const smart = () => ({
  combatPower: (c) => c.attack,
  hiddenDefense: () => 1000,
  pierce: () => false,
});
const battleMenu = (attackers, extra = {}) => ({
  type: M.SELECT_BATTLECMD,
  player: 0,
  attacks: attackers.map((c) => ({
    code: c.code,
    controller: 0,
    location: L.MZONE,
    sequence: c.sequence,
    can_direct: false,
  })),
  to_m2: true,
  to_ep: true,
  ...extra,
});
const attack = (index) => ({
  type: R.SELECT_BATTLECMD,
  action: B.SELECT_BATTLE,
  index,
});

describe("relic-play: Shield Bash", () => {
  const wall = monster(0, 800, 2000, FACE_UP_DEFENSE);
  it("a Defense Position monster attacks with its DEF when that wins the battle", () => {
    const theirs = [monster(0, 1600, 1200)];
    const duel = stubDuel({
      relics: [[SHIELD_BASH], []],
      mine: [wall],
      theirs,
    });
    const stay = { type: R.SELECT_BATTLECMD, action: B.TO_M2, index: null };
    expect(relicPlay(duel, battleMenu([wall]), stay, smart)).toEqual(attack(0));
  });
  it("does not attack when its DEF loses the battle", () => {
    const theirs = [monster(0, 2500, 1200)];
    const duel = stubDuel({
      relics: [[SHIELD_BASH], []],
      mine: [wall],
      theirs,
    });
    expect(relicPlay(duel, battleMenu([wall]), attack(0), smart).action).toBe(
      B.TO_M2,
    );
  });
  it("picks the target the Battle Phase pick was made for", () => {
    const foes = [monster(0, 2500, 1000), monster(1, 1500, 1000)];
    const duel = stubDuel({
      relics: [[SHIELD_BASH], []],
      mine: [wall],
      theirs: foes,
    });
    const stay = { type: R.SELECT_BATTLECMD, action: B.TO_M2, index: null };
    expect(relicPlay(duel, battleMenu([wall]), stay, smart)).toEqual(attack(0));
    Object.assign(duel, {
      selectionHint: ATTACK_TARGET_HINT,
      attacker: { player: 0, sequence: 0 },
    });
    const prompt = {
      type: M.SELECT_CARD,
      player: 0,
      selects: foes.map((c) => ({ ...c, controller: 1 })),
    };
    expect(
      relicPlay(duel, prompt, { type: R.SELECT_CARD, indicies: [0] }, smart),
    ).toEqual({
      type: R.SELECT_CARD,
      indicies: [1],
    });
  });
  it("changes an Attack Position monster to Defense Position before the Battle Phase", () => {
    const front = monster(0, 1800, 1500);
    const duel = {
      ...stubDuel({ relics: [[SHIELD_BASH], []], mine: [front] }),
      phase: 0x04,
    };
    const idle = {
      type: M.SELECT_IDLECMD,
      player: 0,
      summons: [],
      monster_sets: [],
      pos_changes: [{ code: front.code, sequence: 0 }],
    };
    const toBattle = { type: R.SELECT_IDLECMD, action: I.TO_BP, index: null };
    expect(relicPlay(duel, idle, toBattle, smart)).toEqual({
      type: R.SELECT_IDLECMD,
      action: I.SELECT_POS_CHANGE,
      index: 0,
    });
  });
  it("Sets a monster instead of Normal Summoning it in Attack Position", () => {
    const duel = {
      ...stubDuel({ relics: [[SHIELD_BASH], []] }),
      cards: new Map([[7, { level: 4, desc: "A plain monster." }]]),
    };
    const idle = {
      type: M.SELECT_IDLECMD,
      player: 0,
      summons: [{ code: 7 }],
      monster_sets: [{ code: 7 }],
      pos_changes: [],
    };
    const summon = {
      type: R.SELECT_IDLECMD,
      action: I.SELECT_SUMMON,
      index: 0,
    };
    expect(relicPlay(duel, idle, summon, smart)).toEqual({
      type: R.SELECT_IDLECMD,
      action: I.SELECT_MONSTER_SET,
      index: 0,
    });
  });
});

describe("relic-play: seats and switches", () => {
  const wall = monster(0, 800, 2000, FACE_UP_DEFENSE),
    theirs = [monster(0, 1600, 1200)];
  const stay = { type: R.SELECT_BATTLECMD, action: B.TO_M2, index: null };
  it("changes nothing without the relic, or when the relic is the other seat's", () => {
    expect(
      relicPlay(
        stubDuel({ mine: [wall], theirs }),
        battleMenu([wall]),
        stay,
        smart,
      ),
    ).toBe(stay);
    const other = stubDuel({
      relics: [[], [SHIELD_BASH]],
      mine: [wall],
      theirs,
    });
    expect(relicPlay(other, battleMenu([wall]), stay, smart)).toBe(stay);
  });
  it("the rule switches per seat", () => {
    const off = {
      ...stubDuel({ relics: [[SHIELD_BASH], []], mine: [wall], theirs }),
      cpuRelicRules: { defenseAttacks: [false, true] },
    };
    expect(relicPlay(off, battleMenu([wall]), stay, smart)).toBe(stay);
    expect(relicRule(off, 1, "defenseAttacks")).toBe(true);
    expect(relicRule({}, 0, "autopilotLethal")).toBe(true);
  });
  it("Labyrinth Bastion keeps an attack the policy chose with an Attack Position monster", () => {
    const front = monster(1, 2000, 500);
    const duel = stubDuel({
      relics: [[LABYRINTH_BASTION], []],
      mine: [wall, front],
      theirs,
    });
    expect(
      relicPlay(duel, battleMenu([wall, front]), attack(1), smart),
    ).toEqual(attack(1));
  });
});
