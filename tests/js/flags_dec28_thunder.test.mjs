// Flag 16da3ea2 (Dec 28): The Immortal of Thunder costs 5000 LP only when it goes from the field to the GY, not when a copy
// that was flipped and returned to the hand is discarded. Real duel engine with the script from card-scripts/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MobileDuel } from "../../android/web/src/engine/duel.js";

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
const THUNDER = id("The Immortal of Thunder");
const SCRIPT = `c${THUNDER}.lua`;
const LP = 8000,
  GAIN = 3000,
  LOSS = 5000,
  STEP_LIMIT = 100;

const duel = await new MobileDuel([
  ...meta.cards,
  ...(meta.tokenCards || []),
]).init([
  json("android/web/public/engine-data.json"),
  {
    ...json("android/web/public/scripts.json"),
    [SCRIPT]: fs.readFileSync(
      path.join(ROOT, "card-scripts/official", SCRIPT),
      "utf8",
    ),
  },
]);

// Player 0's LP after a flipped Thunder went through `steps`, one Lua line at the start of the Draw, Standby and End Phase.
function lpAfter(steps) {
  const hooks = ["PHASE_DRAW", "PHASE_STANDBY", "PHASE_END"].map(
    (phase, i) =>
      `local s=Effect.GlobalEffect() s:SetType(EFFECT_TYPE_FIELD|EFFECT_TYPE_CONTINUOUS) s:SetCode(EVENT_PHASE_START|${phase}) s:SetOperation(function(e) e:Reset() ${steps[i]} end) Duel.RegisterEffect(s,0)`,
  );
  const filler = Array(40).fill(id("Pot of Greed"));
  const script = ["THUNDER=nil", ...hooks].join("\n");
  duel.start(filler, filler, LP, LP, 5, 5, [], [], script, 0);
  for (let i = 0; i < STEP_LIMIT && duel.pending && duel.turn < 2; i++)
    duel.respond(duel.auto());
  return duel.lp[0];
}
const SET = `THUNDER=Duel.CreateToken(0,${THUNDER}) Duel.MoveToField(THUNDER,0,0,LOCATION_MZONE,POS_FACEDOWN_DEFENSE,true)`;
const FLIP = "Duel.ChangePosition(THUNDER,POS_FACEUP_ATTACK)";

describe("The Immortal of Thunder", () => {
  it("costs 5000 LP from the field", () => {
    expect(
      lpAfter([SET, FLIP, "Duel.SendtoGrave(THUNDER,REASON_EFFECT)"]),
    ).toBe(LP + GAIN - LOSS);
  });
  it("costs nothing when it is discarded after returning to the hand", () => {
    const discard =
      "Duel.SendtoHand(THUNDER,nil,REASON_EFFECT) Duel.SendtoGrave(THUNDER,REASON_EFFECT|REASON_DISCARD)";
    expect(lpAfter([SET, FLIP, discard])).toBe(LP + GAIN);
  });
});
