// Fixes from the Dec 28 review of flags, in the real duel engine with the Lua passives.py writes: cards that stay on the
// field under You're Getting Triggered, two copies of Biblical Greed, and Thousand Hand Rite with an exact-total Ritual Spell.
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
import { procedureChoices } from "../../android/web/src/duel/effect-chooser.js";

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
  twice: { artifacts: ["cursed_youre_getting_triggered"] },
  morph: { artifacts: ["rapid_morph"] },
  ways: { artifacts: ["fusion_time", "soul_fusion", "rapid_morph"] },
  heart: { artifacts: ["cursed_heartstrings"] },
  greed: { artifacts: ["cursed_pot_of_biblical_greed"] },
  greeds: {
    artifacts: ["cursed_pot_of_biblical_greed", "cursed_pot_of_biblical_greed"],
  },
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
function play(
  key,
  { deck = fill(KURIBOH), extra = [], setup = "", turns = 2, plan },
) {
  const hook = `local s=Effect.GlobalEffect() s:SetType(EFFECT_TYPE_FIELD|EFFECT_TYPE_CONTINUOUS) s:SetCode(EVENT_PHASE_START|PHASE_DRAW) s:SetOperation(function(e) e:Reset() ${setup} end) Duel.RegisterEffect(s,0)`;
  duel.start(
    deck,
    fill(KURIBOH),
    LP,
    LP,
    5,
    5,
    extra,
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

describe("Dec 28 fixes in the core", () => {
  it.each([
    "Swords of Revealing Light",
    "Axe of Despair",
    "Messenger of Peace",
  ])("You're Getting Triggered: %s stays on the field", (name) => {
    const card = id(name);
    let used = false;
    play("twice", {
      setup: `Duel.SendtoHand(Duel.CreateToken(0,${card}),0,REASON_RULE)
 Duel.MoveToField(Duel.CreateToken(0,${KURIBOH}),0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true)`,
      turns: 1,
      plan: (m) => {
        const index = m.activates?.findIndex((c) => c.code === card) ?? -1;
        if (m.type !== M.SELECT_IDLECMD || index < 0 || used) return null;
        used = true;
        return { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index };
      },
    });
    expect(used).toBe(true);
    expect(at(L.SZONE)).toContain(card);
  });

  it("Rapid Morph takes a randomized Fusion Monster with generic materials (RegalSeraph)", () => {
    const FUSION = 191999302;
    const TYPE_EFFECT_FUSION = 0x61;
    duel.cards.set(FUSION, {
      id: FUSION,
      name: "Dealt",
      desc: "",
      type: "Fusion Monster",
    });
    duel.data = {
      ...duel.data,
      [FUSION]: {
        ...duel.data[KURIBOH],
        code: FUSION,
        type: TYPE_EFFECT_FUSION,
        level: 4,
      },
    };
    duel.scripts["randomizer.lua"] = fs
      .readFileSync(
        path.join(ROOT, "assets/data/randomizer/randomizer.lua"),
        "utf8",
      )
      .replace(/^\uFEFF/, "");
    duel.scripts[`c${FUSION}.lua`] =
      `if not Randomizer then Duel.LoadScript("randomizer.lua") end
local s,id=GetID()
s.rand={slot="fusion",frame="fusion",mats={{k="low"},{k="high"}},acts={},conds={},costs={},limits={},others={},effects={}}
function s.initial_effect(c) Randomizer.Build(c,s,id) end`;
    let tried = false;
    play("morph", {
      extra: [FUSION],
      setup: `Duel.MoveToField(Duel.CreateToken(0,${KURIBOH}),0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true)`,
      turns: 1,
      plan: (m) => {
        const index =
          m.special_summons?.findIndex((c) => c.code === FUSION) ?? -1;
        if (m.type !== M.SELECT_IDLECMD || index < 0 || tried) return null;
        tried = true;
        return {
          type: R.SELECT_IDLECMD,
          action: I.SELECT_SPECIAL_SUMMON,
          index,
        };
      },
    });
    expect(tried).toBe(true);
    expect(at(L.MZONE)).toContain(FUSION);
  });

  it("a relic with two ways to Summon a card says where each takes its materials from", () => {
    const relic = {
      key: "oblivion_fusion_destruction",
      name: "Oblivion Fusion Destruction",
      text: "Once per Duel, you can Fusion Summon 1 Fusion Monster from your Extra Deck by banishing its Fusion Materials from your Deck. Once per Duel, you can Fusion Summon 1 Fusion Monster from your Extra Deck by banishing its Fusion Materials from your GY.",
    };
    const ways = procedureChoices([1, 1], {
      code: id("Flame Swordsman"),
      name: () => "Flame Swordsman",
      text: () => "",
      hasCard: () => false,
      granted: () => [relic],
      relics: [relic],
    });
    expect(ways.map((way) => way.relic)).toEqual([relic.key, relic.key]);
    expect(ways.map((way) => way.place)).toEqual(["Deck", "GY"]);
  });

  it("a card several relics can Special Summon asks which, by relic (Lizard, RegalSeraph)", () => {
    const SWORDSMAN = id("Flame Swordsman");
    const token = (name) => `Duel.CreateToken(0,${id(name)})`;
    let ways = null;
    play("ways", {
      extra: [SWORDSMAN],
      setup: ["Flame Manipulator", "Masaki the Legendary Swordsman"]
        .map(
          (name) =>
            `Duel.MoveToField(${token(name)},0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true) Duel.SendtoGrave(${token(name)},REASON_RULE)`,
        )
        .join(" "),
      turns: 1,
      plan: (m) => {
        if (m.type === M.SELECT_OPTION)
          ways ??= m.options.flatMap((o) => duel.relicGrants[String(o)]);
        if (m.type !== M.SELECT_IDLECMD || ways || !m.special_summons?.length)
          return null;
        return {
          type: R.SELECT_IDLECMD,
          action: I.SELECT_SPECIAL_SUMMON,
          index: 0,
        };
      },
    });
    expect([...ways].sort()).toEqual([
      "fusion_time",
      "rapid_morph",
      "soul_fusion",
    ]);
  });

  it("two copies of Biblical Greed do not draw for each other (flags a406d9e6, c8ff23fc)", () => {
    const drawn = (run) => {
      play(run, { turns: 3 });
      return DECK - at(L.DECK).length;
    };
    const none = drawn("twice");
    const one = drawn("greed") - none;
    expect(one).toBeGreaterThan(0);
    expect(drawn("greeds") - none).toBe(one * 2);
  });

  it("Heartstrings deals 200 damage at the End Phase of your turn (user)", () => {
    play("heart", { turns: 1 });
    expect(duel.lp[0]).toBe(LP - 200);
  });
});
