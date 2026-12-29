// Fixes from the Dec 27 review of flags and Discord, in the real duel engine with the Lua passives.py writes: Equip
// Spells with You're Getting Triggered, Living Traps' locked zone, DNA Rewrite on Set monsters and the direct-attack probe;
// and the Tribute sum search. The randomizer's own fixes are tested in randomizer_audit_dec26.test.mjs.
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
const AXE = id("Axe of Despair");
const APOPHIS = id("Embodiment of Apophis");
const SLIME = id("Metal Reflect Slime");
const DECK = 40;
const LP = 8000;
const RUNS = {
  none: {},
  twice: { artifacts: ["cursed_youre_getting_triggered"] },
  traps: { artifacts: ["living_traps"] },
  dna: { artifacts: ["dna_rewrite"], monster_type: "Rock" },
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

// `setup` runs at the start of the first Draw Phase; `plan(m)` answers player 0's prompts it wants to; `stop()` ends it.
function play(
  key,
  { deck = fill(KURIBOH), setup = "", turns = 2, plan, stop },
) {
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
    if (stop?.()) return;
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

describe("Dec 27 fixes in the core", () => {
  it("You're Getting Triggered: an Equip Spell stays equipped (flag 3e9c329b)", () => {
    let used = false;
    play("twice", {
      setup: `Duel.MoveToField(Duel.CreateToken(0,${KURIBOH}),0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true) Duel.SendtoHand(Duel.CreateToken(0,${AXE}),0,REASON_RULE)`,
      turns: 1,
      plan: (m) => {
        const index = m.activates?.findIndex((a) => a.code === AXE) ?? -1;
        if (m.type !== M.SELECT_IDLECMD || used || index < 0) return null;
        used = true;
        return { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index };
      },
    });
    expect(used).toBe(true);
    expect(at(L.SZONE)).toContain(AXE);
  });

  const summonTrap = (count) => {
    let used = false;
    play("traps", {
      deck: fill(KURIBOH).map((c, i) => (i % 2 ? c : SLIME)),
      setup: `for i=1,${count} do Duel.SSet(0,Duel.CreateToken(0,${APOPHIS}),0,false) end`,
      plan: (m) => {
        if (m.type !== M.SELECT_CHAIN || used || duel.turn < 2) return null;
        const index = m.selects.findIndex((c) => c.code === APOPHIS);
        if (index < 0) return null;
        used = true;
        return { type: R.SELECT_CHAIN, index };
      },
    });
    expect(at(L.MZONE)).toContain(APOPHIS);
    return at(L.SZONE).slice(0, 5).filter(Boolean).length;
  };
  it("Living Traps never Sets into the zone its Trap Monster holds", () => {
    expect(summonTrap(5)).toBe(4);
    expect(summonTrap(3)).toBe(3);
  });

  it("DNA Rewrite also changes the Type of Set monsters (Max, Discord; PR 24)", () => {
    const rocks = `local n=Duel.GetMatchingGroupCount(function(c) return c:IsRace(RACE_ROCK) end,0,LOCATION_MZONE,0,nil) Debug.Message("rocks "..n)`;
    for (const [key, expected] of [
      ["dna", "rocks 1"],
      ["none", "rocks 0"],
    ]) {
      play(key, {
        setup: `Duel.MoveToField(Duel.CreateToken(0,${KURIBOH}),0,0,LOCATION_MZONE,POS_FACEDOWN_DEFENSE,true)`,
        stop: () => duel.pending.type === M.SELECT_IDLECMD,
      });
      expect(duel.askLua("test-rocks.lua", rocks).join()).toContain(expected);
    }
  });

  it("knows in Main Phase 1 which monster can attack directly (flags 7f81db2a, fe279050)", () => {
    const two = [0, 1]
      .map(
        () =>
          `Duel.MoveToField(Duel.CreateToken(0,${KURIBOH}),0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true)`,
      )
      .join(" ");
    play("none", {
      setup: `${two} local g=Duel.GetFieldGroup(0,LOCATION_MZONE,0) local d=Effect.CreateEffect(g:GetFirst()) d:SetType(EFFECT_TYPE_SINGLE) d:SetCode(EFFECT_DIRECT_ATTACK) g:GetFirst():RegisterEffect(d,true)`,
      stop: () => duel.pending.type === M.SELECT_IDLECMD,
    });
    const answers = at(L.MZONE).flatMap((code, seq) =>
      code ? [duel.attacksDirectly(seq)] : [],
    );
    expect(answers.sort()).toEqual([false, true]);
  });
});

describe("Tribute sums", () => {
  // The Levels offered in flag 9225c015: Ritual Summon of a Level 8 monster, "8 or more".
  const LEVELS = [
    4, 3, 6, 5, 1, 4, 4, 4, 1, 3, 3, 2, 3, 4, 4, 4, 4, 3, 4, 4, 4, 2, 4, 4, 4,
    4,
  ];
  const search = (amount, avoid) => {
    const prompt = {
      amount,
      select_max: 1,
      selects: LEVELS.map((level) => ({ amount: level })),
    };
    const picked = duel.sumSelection(prompt, avoid);
    expect(duel.sumValid(prompt, picked)).toBe(true);
    return picked;
  };
  it("finds materials among 26 monsters", () => {
    expect(search(8).length).toBeGreaterThan(1);
  });
  it("still falls back on monsters it would rather keep", () => {
    expect(search(8, (card) => card.amount > 1).length).toBeGreaterThan(1);
  });
});
