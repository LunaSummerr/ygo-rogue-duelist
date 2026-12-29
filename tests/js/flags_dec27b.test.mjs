// Fixes from the second Dec 27 review of flags and Discord, in the real duel engine with the Lua passives.py writes: a
// relic's own Ritual Summon while every Monster Zone is taken, Gray Wing under Berserker's Pact and Double Spell under
// You're Getting Triggered.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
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
const KURIBOH = id("Kuriboh"); // a Fiend
const DECK = 40;
const LP = 8000;
const RUNS = {
  silent: { artifacts: ["silent_rite"] },
  unbound: { artifacts: ["unbound_rite"] },
  pact: { artifacts: ["cursed_berserkers_pact"] },
  twice: { artifacts: ["cursed_youre_getting_triggered"] },
};
const scripts = JSON.parse(
  execFileSync(
    path.join(ROOT, "python/python.exe"),
    [
      "-B",
      "-c",
      "import sys,json;sys.path.insert(0,'game');import game_path;game_path.install();import passives\n" +
        "base={'curses':[],'challenge_level':0,'character':0,'artifacts':[]}\n" +
        `print(json.dumps({k:passives.script(dict(base,**r),telemetry=False) for k,r in ${JSON.stringify(RUNS)}.items()}))`,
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
const fill = (code) => Array.from({ length: DECK }, () => code);
const at = (loc) => duel.query(0, loc).map((c) => c?.code || 0);

// `setup` runs at the start of the first Draw Phase; `plan(m)` answers player 0's prompts it wants to.
function play(key, { deck = fill(KURIBOH), setup = "", turns = 2, plan }) {
  const hook = `local s=Effect.GlobalEffect() s:SetType(EFFECT_TYPE_FIELD|EFFECT_TYPE_CONTINUOUS) s:SetCode(EVENT_PHASE_START|PHASE_DRAW) s:SetOperation(function(e) e:Reset() ${setup} end) Duel.RegisterEffect(s,0)`;
  duel.start(
    deck,
    fill(KURIBOH),
    LP,
    LP,
    5,
    5,
    [],
    [],
    `${hook}\n${scripts[key]}`,
  );
  for (let i = 0; i < 1000 && duel.pending && duel.turn <= turns; i++) {
    const m = duel.pending;
    const own = m.player === 0 ? plan?.(m) : null;
    if (own) duel.respond(own);
    else if (m.type === M.SELECT_IDLECMD)
      duel.respond({ type: R.SELECT_IDLECMD, action: I.TO_EP, index: null });
    else if (m.type === M.SELECT_BATTLECMD)
      duel.respond({ type: R.SELECT_BATTLECMD, action: B.TO_EP, index: null });
    else if (m.type === M.SELECT_CHAIN)
      duel.respond({ type: R.SELECT_CHAIN, index: null });
    else duel.respond(duel.auto());
  }
  expect(duel.errors.filter((x) => String(x).trim())).toEqual([]);
}

describe("Dec 27 (b) fixes in the core", () => {
  const RITUAL = id("Black Luster Soldier"); // Level 8
  const SKULL = id("Summoned Skull"); // Level 5: two of them in hand pay for the Ritual on their own
  it.each([
    ["silent", 5],
    ["silent", 2],
    ["unbound", 5],
  ])(
    "%s rite with %i monsters on the field makes room and summons (flag 2021d4ff)",
    (run, monsters) => {
      let tries = 0;
      play(run, {
        setup: `for i=1,${monsters} do Duel.MoveToField(Duel.CreateToken(0,${KURIBOH}),0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true) end
 Duel.SendtoHand(Duel.CreateToken(0,${RITUAL}),0,REASON_RULE) for i=1,2 do Duel.SendtoHand(Duel.CreateToken(0,${SKULL}),0,REASON_RULE) end`,
        turns: 1,
        plan: (m) => {
          const index =
            m.special_summons?.findIndex((c) => c.code === RITUAL) ?? -1;
          if (m.type !== M.SELECT_IDLECMD || index < 0 || tries > 2)
            return null;
          tries++;
          return {
            type: R.SELECT_IDLECMD,
            action: I.SELECT_SPECIAL_SUMMON,
            index,
          };
        },
      });
      expect(tries).toBe(1);
      expect(at(L.MZONE)).toContain(RITUAL);
    },
  );

  it("Berserker's Pact: Gray Wing can still discard for its own second attack (flag 9b4070b6)", () => {
    const WING = id("Gray Wing");
    let used = false,
      attacks = 0;
    play("pact", {
      setup: `Duel.MoveToField(Duel.CreateToken(0,${WING}),0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true)`,
      turns: 3,
      plan: (m) => {
        if (m.type === M.SELECT_BATTLECMD && m.attacks?.length) {
          attacks++;
          return {
            type: R.SELECT_BATTLECMD,
            action: B.SELECT_BATTLE,
            index: 0,
          };
        }
        if (m.type !== M.SELECT_IDLECMD) return null;
        const index = m.activates?.findIndex((c) => c.code === WING) ?? -1;
        if (used)
          return m.to_bp
            ? { type: R.SELECT_IDLECMD, action: I.TO_BP, index: null }
            : null;
        if (index < 0) return null;
        used = true;
        return { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index };
      },
    });
    expect(used).toBe(true);
    expect(attacks).toBe(3); // 1, Gray Wing's own second one and the Pact's
  });

  it("You're Getting Triggered: Double Spell copies its Spell twice (flag 091d4180)", () => {
    const DOUBLE = id("Double Spell");
    let used = 0;
    play("twice", {
      setup: `Duel.SendtoGrave(Duel.CreateToken(1,${id("Pot of Greed")}),REASON_RULE)
 for _,c in ipairs({${DOUBLE},${id("Dark Hole")}}) do Duel.SendtoHand(Duel.CreateToken(0,c),0,REASON_RULE) end`,
      turns: 1,
      plan: (m) => {
        const index = m.activates?.findIndex((c) => c.code === DOUBLE) ?? -1;
        if (m.type !== M.SELECT_IDLECMD || index < 0) return null;
        used = duel.query(0, L.HAND).length;
        return { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index };
      },
    });
    expect(used).toBeGreaterThan(0);
    expect(DECK - at(L.DECK).length).toBe(used - 2 + 4); // the opening hand and 2 cards, twice
  });
});
