// Two player screenshots of 2026-12-25: a relic Summon missing in turn 1, and a Trap that could not be Set.
import { expect, it } from "vitest";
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
import {
  ACTIVATION_REASONS,
  activationBlock,
} from "../../android/web/src/duel/activation-reasons.js";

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
const KEYS = ["guardians_call+guardians_armory"];
const START_LP = 8000;
const KURIBOH = id("Kuriboh");

// Each relic's duel script, as passives.script writes it for a run that owns only that relic.
const scripts = JSON.parse(
  execFileSync(
    path.join(ROOT, "python/python.exe"),
    [
      "-B",
      "-c",
      "import sys,json;sys.path.insert(0,'game');import game_path;game_path.install();import passives\n" +
        "base={'curses':[],'challenge_level':0,'character':0}\n" +
        `print(json.dumps({k:passives.script(dict(base,artifacts=k.split('+') if k else []),telemetry=False) for k in ${JSON.stringify(KEYS)}}))`,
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
// `setup` runs at the start of the first Draw Phase; `look(turn)` reads the field at each of player 0's Main Phase 1.
function play(
  key,
  {
    deck,
    enemy = fill(KURIBOH),
    setup = "",
    turns = 3,
    extra = [],
    plan = () => null,
    look = () => {},
  },
) {
  const hook = `local s=Effect.GlobalEffect() s:SetType(EFFECT_TYPE_FIELD|EFFECT_TYPE_CONTINUOUS) s:SetCode(EVENT_PHASE_START|PHASE_DRAW) s:SetOperation(function(e) e:Reset() ${setup} end) Duel.RegisterEffect(s,0)`;
  duel.start(
    deck,
    enemy,
    START_LP,
    START_LP,
    5,
    5,
    extra,
    [],
    hook + "\n" + scripts[key],
  );
  const looked = new Set();
  for (
    let i = 0;
    i < 4000 && duel.pending && !duel.finished && duel.turn <= turns;
    i++
  ) {
    const m = duel.pending;
    if (
      m.type === M.SELECT_IDLECMD &&
      m.player === 0 &&
      !looked.has(duel.turn)
    ) {
      looked.add(duel.turn);
      look(duel.turn);
    }
    const own = plan(m);
    if (own) duel.respond(own);
    else if (m.type === M.SELECT_YESNO && m.player === 0)
      duel.respond({ type: R.SELECT_YESNO, yes: true }); // every optional relic effect is used
    else if (m.type === M.SELECT_IDLECMD)
      // The opponent goes to its Battle Phase and attacks with everything; player 0 never attacks.
      duel.respond({
        type: R.SELECT_IDLECMD,
        action:
          m.player === 1 && m.to_bp ? I.TO_BP : m.to_ep ? I.TO_EP : I.TO_BP,
        index: null,
      });
    else if (m.type === M.SELECT_BATTLECMD)
      duel.respond(
        m.attacks.length && m.player === 1
          ? { type: R.SELECT_BATTLECMD, action: B.SELECT_BATTLE, index: 0 }
          : {
              type: R.SELECT_BATTLECMD,
              action: m.to_m2 ? B.TO_M2 : B.TO_EP,
              index: null,
            },
      );
    else duel.respond(duel.auto());
  }
  expect(duel.errors.filter((x) => String(x).trim())).toEqual([]);
}

// Each Guardian and its Equip Spell (approved_relic_effects.GUARDIAN_EQUIPS).
const GUARDIANS = [73544866, 10755153, 74367458, 47150851, 9633505, 46037213];
const EQUIPS = [68427465, 95638658, 69243953, 32022366, 95515060, 21900719];
const OX = id("Battle Ox");

it("Guardian's Call works in turn 1 on a Guardian that Guardian's Armory just added", () => {
  const offered = [];
  const equipped = () =>
    duel.query(0, L.SZONE).some((c) => EQUIPS.includes(c?.code));
  play("guardians_call+guardians_armory", {
    deck: fill(OX),
    turns: 1,
    plan: (m) => {
      if (m.player !== 0 || m.type !== M.SELECT_IDLECMD) return null;
      if (equipped()) {
        offered.push(m.special_summons.some((c) => GUARDIANS.includes(c.code)));
        return null;
      }
      const ox = m.summons.findIndex((c) => c.code === OX);
      if (ox >= 0)
        return { type: R.SELECT_IDLECMD, action: I.SELECT_SUMMON, index: ox };
      const equip = m.activates.findIndex((c) => EQUIPS.includes(c.code));
      return equip < 0
        ? null
        : { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index: equip };
    },
  });
  expect(offered).toEqual([true]);
}, 60000);

it("says why a Trap in the hand cannot be Set", () => {
  const TYPE_TRAP = 4,
    MAIN_PHASE = 4,
    BATTLE_PHASE = 8;
  const hand = { controller: 0, location: L.HAND, sequence: 0 };
  const reason = (more) =>
    activationBlock({
      type: TYPE_TRAP,
      loc: L.HAND,
      seq: 0,
      turnPlayer: 0,
      phase: MAIN_PHASE,
      spells: [],
      pending: { player: 0, type: M.SELECT_IDLECMD, spell_sets: [] },
      M,
      L,
      ...more,
    });
  const { trapInHand, trapSetMainOnly, zonesFull } = ACTIVATION_REASONS;
  const canSet = { player: 0, type: M.SELECT_IDLECMD, spell_sets: [hand] };
  expect(reason({ pending: canSet })).toBe(trapInHand);
  expect(reason({ phase: BATTLE_PHASE })).toBe(trapSetMainOnly);
  expect(reason({ turnPlayer: 1 })).toBe(trapSetMainOnly);
  expect(reason({ spells: [1, 1, 1, 1, 1] })).toBe(zonesFull);
  // Narrow Gate leaves the three middle zones.
  const narrow = { modifiers: { spellTrapZones: 3 } };
  expect(reason({ ...narrow, spells: [null, 1, 1, 1] })).toBe(zonesFull);
  expect(reason({ ...narrow, spells: [null, null, 1, 1] })).toBe(trapInHand);
});
