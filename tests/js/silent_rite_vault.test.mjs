// Pending input Dec 27, item 51e (flag 1a9d7523): Silent Rite sees the Ritual Monsters Thousand-Hand Rite puts in the
// Extra Deck, as Unbound Rite does, and still gives one Ritual Summon a turn. Real duel engine, Lua from passives.py.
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
const KURIBOH = id("Kuriboh");
const RITUAL = id("Black Luster Soldier"); // Level 8
const SKULL = id("Summoned Skull"); // Level 5
const RITUALS_IN_DECK = 3;
const DECK = 40;
const LP = 8000;
const STEP_LIMIT = 1000;
const script = execFileSync(
  path.join(ROOT, "python/python.exe"),
  [
    "-B",
    "-c",
    "import sys;sys.path.insert(0,'game');import game_path;game_path.install();import passives\n" +
      "print(passives.script({'curses':[],'challenge_level':0,'character':0,'artifacts':['silent_rite','thousand_hand_rite']},telemetry=False))",
  ],
  { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 },
);

describe("item 51e: Silent Rite with Thousand-Hand Rite", () => {
  it("Ritual Summons a Ritual Monster from the Extra Deck, once per turn", async () => {
    const duel = await new MobileDuel([
      ...meta.cards,
      ...(meta.tokenCards || []),
    ]).init([
      json("android/web/public/engine-data.json"),
      json("android/web/public/scripts.json"),
    ]);
    const deck = [
      ...Array(RITUALS_IN_DECK).fill(RITUAL),
      ...Array(DECK - RITUALS_IN_DECK).fill(KURIBOH),
    ];
    // Four Summoned Skulls in hand pay for two Ritual Summons, so only the once per turn stops a second one.
    const hook = `local s=Effect.GlobalEffect() s:SetType(EFFECT_TYPE_FIELD|EFFECT_TYPE_CONTINUOUS) s:SetCode(EVENT_PHASE_START|PHASE_MAIN1) s:SetOperation(function(e) e:Reset() for i=1,4 do Duel.SendtoHand(Duel.CreateToken(0,${SKULL}),0,REASON_RULE) end end) Duel.RegisterEffect(s,0)`;
    duel.start(deck, deck, LP, LP, 5, 5, [], [], `${hook}\n${script}`);
    const onField = () =>
      duel.query(0, L.MZONE).filter((c) => c?.code === RITUAL).length;
    let summons = 0,
      offeredAfter = false,
      before = 0;
    for (let i = 0; i < STEP_LIMIT && duel.pending && duel.turn <= 1; i++) {
      const m = duel.pending;
      const vault =
        m.player === 0 && m.type === M.SELECT_IDLECMD
          ? m.activates?.findIndex((c) => c.code === RITUAL && !c.location)
          : -1;
      if (vault >= 0 && summons === 0) {
        summons++;
        before = onField();
        duel.respond({
          type: R.SELECT_IDLECMD,
          action: I.SELECT_ACTIVATE,
          index: vault,
        });
      } else if (m.type === M.SELECT_IDLECMD) {
        offeredAfter ||= summons > 0 && vault >= 0;
        duel.respond({ type: R.SELECT_IDLECMD, action: I.TO_EP, index: null });
      } else if (m.type === M.SELECT_BATTLECMD)
        duel.respond({
          type: R.SELECT_BATTLECMD,
          action: B.TO_EP,
          index: null,
        });
      else if (m.type === M.SELECT_CHAIN)
        duel.respond({ type: R.SELECT_CHAIN, index: null });
      else duel.respond(duel.auto());
    }
    expect(duel.errors.filter((x) => String(x).trim())).toEqual([]);
    expect(summons).toBe(1);
    expect(onField()).toBe(before + 1);
    expect(offeredAfter).toBe(false);
  }, 180_000);
});
