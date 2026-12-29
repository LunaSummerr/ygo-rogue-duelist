// The 150K poll's wish shadow relics (game/relics/relics_dec25.py) in the real core, with the Lua passives.py writes:
// You're Getting Triggered, Mass Confusion and Kamikaze Attack. Spin to Win's reels: tests/python/test_relics_dec25.py.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  MobileDuel,
  M,
  R,
  I,
  B,
  L,
} from "../../android/web/src/engine/duel.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );
const meta = json("android/web/public/content.json");
const id = (name) => meta.cards.find((c) => c.name === name).id;
const KEYS = [
  "",
  "cursed_youre_getting_triggered",
  "cursed_mass_confusion",
  "cursed_kamikaze_attack",
];
const START_LP = 8000;
const KURIBOH = id("Kuriboh");
const BEWD = id("Blue-Eyes White Dragon");
const WALL = id("Labyrinth Wall");
const POT = id("Pot of Greed");
const HINOTAMA = id("Hinotama");
const BAIT_DOLL = id("Bait Doll");
const JAR = id("Jar of Greed");
const CHARITY = id("Graceful Charity");
const WALLS = 5;

// Each relic's duel script, as passives.script writes it for a run that owns only that relic.
const scripts = JSON.parse(
  execFileSync(
    path.join(ROOT, "python/python.exe"),
    [
      "-B",
      "-c",
      "import sys,json;sys.path.insert(0,'game');import game_path;game_path.install();import passives\n" +
        "base={'curses':[],'challenge_level':0,'character':0}\n" +
        `print(json.dumps({k:passives.script(dict(base,artifacts=[k] if k else []),telemetry=False) for k in ${JSON.stringify(KEYS)}}))`,
    ],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 },
  ),
);
const duel = await new MobileDuel([
  ...meta.cards,
  ...(meta.tokenCards || []),
]).init([
  json("android/web/public/engine-data.json"),
  json("android/web/public/scripts.json"),
]);
const fill = (code) => Array.from({ length: 40 }, () => code);
const toField = (code, p, position) =>
  `Duel.MoveToField(Duel.CreateToken(${p},${code}),${p},${p},LOCATION_MZONE,${position},true)`;
const toHand = (code) =>
  `Duel.SendtoHand(Duel.CreateToken(0,${code}),0,REASON_RULE)`;
// `setup` runs at the start of the first Draw Phase; `plan(m)` may answer player 0's prompts. Otherwise nobody attacks
// and each turn goes straight to its End Phase.
function play(key, { deck = fill(KURIBOH), setup = "", turns = 1, plan }) {
  const hook = `local s=Effect.GlobalEffect() s:SetType(EFFECT_TYPE_FIELD|EFFECT_TYPE_CONTINUOUS) s:SetCode(EVENT_PHASE_START|PHASE_DRAW) s:SetOperation(function(e) e:Reset() ${setup} end) Duel.RegisterEffect(s,0)`;
  duel.start(
    deck,
    fill(KURIBOH),
    START_LP,
    START_LP,
    5,
    5,
    [],
    [],
    hook + "\n" + scripts[key],
  );
  for (
    let i = 0;
    i < 4000 && duel.pending && !duel.finished && duel.turn <= turns;
    i++
  ) {
    const m = duel.pending;
    const own = m.player === 0 && plan ? plan(m) : null;
    if (own) duel.respond(own);
    else if (m.type === M.SELECT_IDLECMD)
      duel.respond({
        type: R.SELECT_IDLECMD,
        action: m.to_ep ? I.TO_EP : I.TO_BP,
        index: null,
      });
    else if (m.type === M.SELECT_BATTLECMD)
      duel.respond({
        type: R.SELECT_BATTLECMD,
        action: m.to_m2 ? B.TO_M2 : B.TO_EP,
        index: null,
      });
    else if (m.type === M.SELECT_CHAIN)
      duel.respond({ type: R.SELECT_CHAIN, index: null });
    else duel.respond(duel.auto());
  }
  expect(duel.errors.filter((x) => String(x).trim())).toEqual([]);
}
const count = (code, p, loc = L.MZONE) =>
  duel
    .query(p, loc)
    .filter(Boolean)
    .filter((c) => c.code === code).length;
// Player 0 activates `code` from the hand once.
const activateOnce = (code) => {
  let used = false;
  return (m) => {
    if (used || m.type !== M.SELECT_IDLECMD) return null;
    const k = m.activates.findIndex((c) => c.code === code);
    if (k < 0) return null;
    used = true;
    return { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index: k };
  };
};

describe("Dec 25 wish shadow relics in the core", () => {
  it("You're Getting Triggered: Pot of Greed draws 4 and Hinotama deals 1000", () => {
    const deckAfterPot = (key) => {
      play(key, { setup: toHand(POT), plan: activateOnce(POT) });
      return duel.query(0, L.DECK).filter(Boolean).length;
    };
    expect(
      deckAfterPot("") - deckAfterPot("cursed_youre_getting_triggered"),
    ).toBe(2);
    play("cursed_youre_getting_triggered", {
      setup: toHand(HINOTAMA),
      plan: activateOnce(HINOTAMA),
    });
    expect(duel.lp[1]).toBe(START_LP - 2 * 500);
  });

  // Relic stress sim 2026-12-26: Bait Doll clears its own target when it activates the Trap, so the second run of its
  // operation found no target and raised a script error (the player saw the error toast).
  it("You're Getting Triggered: a second run that finds no target ends quietly", () => {
    const onTurn3 = activateOnce(BAIT_DOLL);
    play("cursed_youre_getting_triggered", {
      setup: `${toHand(BAIT_DOLL)} Duel.MoveToField(Duel.CreateToken(1,${JAR}),1,1,LOCATION_SZONE,POS_FACEDOWN,true)`,
      turns: 3,
      plan: (m) => (duel.turn === 3 ? onTurn3(m) : null),
    });
    expect(count(JAR, 1, L.SZONE)).toBe(0);
  });

  it("You're Getting Triggered: a prompt in the second run still works (Graceful Charity)", () => {
    const handAfter = (key) => {
      play(key, { setup: toHand(CHARITY), plan: activateOnce(CHARITY) });
      return [
        duel.query(0, L.HAND).filter(Boolean).length,
        duel.query(0, L.GRAVE).filter(Boolean).length,
      ];
    };
    const [hand, grave] = handAfter("");
    // Twice: draw 3 and discard 2 again (1 more card in the hand, which the End Phase then discards down to 6).
    expect(handAfter("cursed_youre_getting_triggered")).toEqual([
      hand,
      grave + 3,
    ]);
  });

  it("Mass Confusion: the End Phase hands face-up monsters to random players", () => {
    const setup = Array.from({ length: WALLS }, () =>
      toField(WALL, 0, "POS_FACEUP_DEFENSE"),
    ).join(" ");
    play("cursed_mass_confusion", { setup, turns: 2 });
    const mine = count(WALL, 0),
      theirs = count(WALL, 1);
    expect(mine + theirs).toBe(WALLS);
    expect(theirs).toBeGreaterThan(0);
    play("", { setup, turns: 2 });
    expect([count(WALL, 0), count(WALL, 1)]).toEqual([WALLS, 0]);
  });

  it("Kamikaze Attack: the attacker is Tributed and burns for its ATK", () => {
    // Player 0 attacks with Blue-Eyes on turn 3 (turn 1 has no Battle Phase); the opponent's Kuriboh stay in the hand.
    const attack = (m) => {
      if (duel.turn !== 3) return null;
      if (m.type === M.SELECT_IDLECMD && m.to_bp)
        return { type: R.SELECT_IDLECMD, action: I.TO_BP, index: null };
      if (m.type === M.SELECT_BATTLECMD && m.attacks.length)
        return { type: R.SELECT_BATTLECMD, action: B.SELECT_BATTLE, index: 0 };
      return null;
    };
    play("cursed_kamikaze_attack", {
      setup: toField(BEWD, 0, "POS_FACEUP_ATTACK"),
      turns: 3,
      plan: attack,
    });
    expect([count(BEWD, 0), count(BEWD, 0, L.GRAVE), duel.lp[1]]).toEqual([
      0,
      1,
      START_LP - 3000,
    ]);
  });
});
