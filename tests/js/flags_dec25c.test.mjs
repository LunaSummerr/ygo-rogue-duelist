// Review Dec 25 (c): Discord reports after v0.2.68. Code carries "Dec 25".
//   6  Roulette Barrel took the lower die whatever it destroyed.
//   7  A randomized "your opponent must attack that monster this turn, if able" did not make them attack.
//   8  The Duel log showed the real card for a randomized card of the same name.
//   10 A randomized "Special Summon this card from your hand" trigger activated in the Deck and did nothing.
//   12 Prohibition did not show which card it named.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MobileDuel, L, M, R, I } from "../../android/web/src/engine/duel.js";
import { DuelEngine } from "../../android/web/src/engine/engine.js";
import { duelLogMarkup } from "../../android/web/src/duel/duel-log-ui.js";
import { installRandomCards } from "../../android/web/src/replays/replays.js";
import { board } from "./cpu-board.mjs";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );
const lua = (p) =>
  fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, "");
const RANDOMIZER_LUA = "assets/data/randomizer/randomizer.lua";
const RANDOM_CODE = 191000659;
const FACE_UP_ATTACK = 1;
const FACE_DOWN = 10;
const TYPE_TRAP = 4;
const TYPE_EFFECT_MONSTER = 33;
const MAX_STEPS = 200;
const DECK_COPIES = 12;
const LP = 8000;

// A duel that starts with `placed` ([controller, code, location, sequence, position]) on the field, with an optional
// randomized card { card, data, rand } under RANDOM_CODE.
async function duelWith(placed, piece = null, deck = "Mystical Elf") {
  const meta = json("android/web/public/content.json");
  const scripts = json("android/web/public/scripts.json");
  scripts["randomizer.lua"] = lua(RANDOMIZER_LUA);
  const duel = await new MobileDuel([
    ...meta.cards,
    ...(meta.tokenCards || []),
  ]).init([json("android/web/public/engine-data.json"), scripts]);
  if (piece)
    installRandomCards(duel, {
      randomCards: [
        {
          card: { id: RANDOM_CODE, strings: Array(16).fill(""), ...piece.card },
          data: {
            code: RANDOM_CODE,
            alias: 0,
            setcodes: [],
            level: 0,
            attribute: 0,
            race: "0",
            attack: 0,
            defense: 0,
            lscale: 0,
            rscale: 0,
            link_marker: 0,
            ...piece.data,
          },
          script: `if not Randomizer then Duel.LoadScript("randomizer.lua") end
local s,id=GetID()
s.rand=${piece.rand}
function s.initial_effect(c) Randomizer.BuildReal(c,s,id) end`,
        },
      ],
    });
  const id = (x) =>
    typeof x === "number" ? x : meta.cards.find((c) => c.name === x).id;
  const core = duel.core,
    startDuel = core.startDuel;
  core.startDuel = function (h) {
    core.startDuel = startDuel;
    for (const [controller, code, location, sequence, position] of placed)
      core.duelNewCard(h, {
        team: controller,
        duelist: 0,
        controller,
        owner: controller,
        code: id(code),
        location,
        sequence,
        position,
      });
    return startDuel.call(this, h);
  };
  const cards = Array(40).fill(id(deck));
  duel.start(cards, cards, LP, LP, 5, 7, [], [], "", 0);
  return { duel, id };
}

// Runs the duel, answering with `answer(message)` or, when it returns nothing, the default answer.
function play(duel, answer, stop) {
  for (let i = 0; i < MAX_STEPS && !duel.finished; i++) {
    if (stop(duel.pending)) return true;
    duel.respond(answer(duel.pending) || duel.auto());
  }
  return false;
}

for (const seat of [0, 1])
  describe(`6: Roulette Barrel's result (seat ${seat})`, () => {
    const choice = (monsters, options) => {
      const b = board(seat),
        { put, me, foe, e } = b;
      const barrel = put("Roulette Barrel", me, L.SZONE, { sequence: 0 });
      monsters.forEach(([name, ours], sequence) =>
        put(name, ours ? me : foe, L.MZONE, { sequence }),
      );
      const smart = b.ctx({ type: M.ANNOUNCE_NUMBER, player: me, options });
      expect(smart.destroysByDieLevel(barrel.code)).toBe(true);
      const worth = options.map(smart.dieLevelValue);
      return options[worth.indexOf(Math.max(...worth))];
    };
    it("takes the result that destroys the stronger opposing monster", () => {
      const foes = [
        ["Kuriboh", false], // Level 1
        ["Gemini Elf", false], // Level 4
      ];
      expect(choice(foes, [1, 4])).toBe(4);
    });
    it("does not destroy our own monster when a result hits nothing", () => {
      expect(choice([["Kuriboh", true]], [1, 4])).toBe(4);
      expect(choice([["Gemini Elf", true]], [1, 4])).toBe(1);
    });
  });

describe("7: a randomized Taunt", () => {
  it("makes the opponent attack the target", async () => {
    const { duel } = await duelWith(
      [
        [0, "Mystical Elf", L.MZONE, 0, FACE_UP_ATTACK],
        [0, RANDOM_CODE, L.SZONE, 0, FACE_DOWN],
        [1, "Gemini Elf", L.MZONE, 0, FACE_UP_ATTACK],
      ],
      {
        card: { name: "Jar of Greed", desc: "", type: "Trap Card" },
        data: { type: TYPE_TRAP },
        rand: `{slot="t_normal",frame="",effects={{conds={},costs={},acts={{k="taunt_force_attack_target"}},limits={},others={}}}}`,
      },
    );
    let used = false;
    const inBattle = play(
      duel,
      (m) => {
        if (m.type === M.SELECT_CHAIN) {
          const trap = m.selects.findIndex((c) => c.code === RANDOM_CODE);
          const now = duel.turn === 2 && trap >= 0;
          used ||= now;
          return { type: R.SELECT_CHAIN, index: now ? trap : null };
        }
        if (m.type === M.SELECT_IDLECMD)
          return {
            type: R.SELECT_IDLECMD,
            action: used ? I.TO_BP : I.TO_EP,
            index: null,
          };
        return null;
      },
      (m) => used && m.player === 1 && m.type === M.SELECT_BATTLECMD,
    );
    expect(inBattle).toBe(true);
    expect(duel.pending.attacks.length).toBeGreaterThan(0);
    // The core offers no way out of the Battle Phase while a monster still has to attack.
    expect(duel.pending.to_m2).toBeFalsy();
    expect(duel.pending.to_ep).toBeFalsy();
  }, 60000);
});

describe("8: the Duel log's pictures", () => {
  it("shows the randomized card, not the real card of its name", () => {
    const cards = [
      { id: 1, name: "Maju Garzett" },
      { id: 2, name: "Kuriboh" },
      { id: RANDOM_CODE, name: "Maju Garzett", randomized: true },
    ];
    const engine = new DuelEngine(cards);
    engine.addLog("Kuriboh activates.", [2]);
    engine.addLog("Maju Garzett activates.", [RANDOM_CODE]);
    engine.addLog("Maju Garzett activates.", [1]);
    const shown = [
      ...duelLogMarkup(engine.logs, cards, null, engine.logCodes).matchAll(
        /data-cards="(\d+)"/g,
      ),
    ].map((m) => Number(m[1]));
    expect(shown).toEqual([1, RANDOM_CODE, 2]);
  });
});

describe("10: a randomized effect used from the hand", () => {
  it("does not activate in the Deck", async () => {
    const { duel } = await duelWith(
      Array.from({ length: DECK_COPIES }, () => [
        0,
        RANDOM_CODE,
        L.DECK,
        0,
        FACE_DOWN,
      ]),
      {
        card: { name: "Maju Garzett", desc: "", type: "Effect Monster" },
        data: { type: TYPE_EFFECT_MONSTER, level: 8, attack: 1000 },
        rand: `{slot="m_main",frame="effect",effects={{conds={{k="any_standby_phase"}},costs={},acts={{k="ss_self_hand"}},limits={},others={}}}}`,
      },
    );
    const from = new Set();
    play(
      duel,
      (m) => {
        if (m.type === M.SELECT_CHAIN)
          for (const c of m.selects)
            if (c.code === RANDOM_CODE) from.add(c.location);
        return null;
      },
      () => duel.turn > 2,
    );
    expect([...from]).toEqual([L.HAND]);
  }, 60000);
});

describe("12: Prohibition", () => {
  it("shows the card it named while it is face-up", async () => {
    const { duel, id } = await duelWith([
      [0, "Prohibition", L.HAND, 0, FACE_DOWN],
    ]);
    const named = id("Kuriboh");
    const prohibition = () => duel.snapshot().players[0].spells.find(Boolean);
    play(
      duel,
      (m) => {
        const own = m.activates?.findIndex((c) => c.code === id("Prohibition"));
        if (m.type === M.SELECT_IDLECMD && own >= 0)
          return {
            type: R.SELECT_IDLECMD,
            action: I.SELECT_ACTIVATE,
            index: own,
          };
        if (m.type === M.ANNOUNCE_CARD)
          return { type: R.ANNOUNCE_CARD, card: named };
        return null;
      },
      () => !!duel.declaredCards.size && duel.pending.type === M.SELECT_IDLECMD,
    );
    expect(prohibition()?.declaredCard).toBe(named);
  }, 60000);
});
