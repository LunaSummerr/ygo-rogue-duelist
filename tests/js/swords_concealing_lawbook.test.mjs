// Pending input Dec 27, item 14 (flags f66, f72, f80): Swords of Concealing Light stayed on the field for good once
// Solomon's Lawbook skipped its controller's Standby Phase. The card is destroyed during "your 2nd Standby Phase after
// activation"; a skipped Standby Phase never happens, so it is not counted and the Swords leave one turn later.
// Blank duels with the card script from card-scripts/, as the next web build packs it.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MobileDuel, M, L, R, I } from "../../android/web/src/engine/duel.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );
const meta = json("android/web/public/content.json");
const cards = [...meta.cards, ...(meta.tokenCards || [])];
const id = (name) => meta.cards.find((c) => c.name === name).id;
const SWORDS_SCRIPT = "c12923641.lua";
const SWORDS = id("Swords of Concealing Light");
const LAWBOOK = id("Solomon's Lawbook");
const POS_FACEUP_ATTACK = 1;
const POS_FACEDOWN = 10; // a Set Spell/Trap
const LAST_TURN = 9;
const STEP_LIMIT = 2000;

// The turn on which the last of player 0's Swords left the field, or null if they were still there after LAST_TURN.
async function swordsLeaveTurn({ withLawbook = false, copies = 1 } = {}) {
  const scripts = json("android/web/public/scripts.json");
  scripts[SWORDS_SCRIPT] = fs.readFileSync(
    path.join(ROOT, "card-scripts/official", SWORDS_SCRIPT),
    "utf8",
  );
  const duel = await new MobileDuel(cards).init([
    json("android/web/public/engine-data.json"),
    scripts,
  ]);
  const core = duel.core,
    startDuel = core.startDuel;
  const toPlay = withLawbook ? [SWORDS, LAWBOOK] : [SWORDS];
  let copiesPlayed = 0;
  // Swords in the hand; Solomon's Lawbook (a Normal Trap) already Set, so both can be activated on turn 1.
  core.startDuel = function (h) {
    core.startDuel = startDuel;
    const place = (code, location, position) =>
      core.duelNewCard(h, {
        team: 0,
        duelist: 0,
        controller: 0,
        owner: 0,
        code,
        location,
        sequence: 0,
        position,
      });
    for (let copy = 0; copy < copies; copy++)
      place(SWORDS, L.HAND, POS_FACEUP_ATTACK);
    if (withLawbook) place(LAWBOOK, L.SZONE, POS_FACEDOWN);
    return startDuel.call(this, h);
  };
  const filler = Array(40).fill(id("Pot of Greed"));
  let state = duel.start(filler, filler, 8000, 8000, 5, 7, [], [], "", 0),
    swordsPlayed = false;
  const swordsOnField = () =>
    duel.query(0, L.SZONE).some((c) => c?.code === SWORDS);
  for (let i = 0; i < STEP_LIMIT && !state.finished; i++) {
    if (swordsPlayed && copiesPlayed === copies && !swordsOnField())
      return duel.turn;
    if (duel.turn > LAST_TURN) return null;
    const m = duel.pending;
    if (!m) break;
    let r = duel.auto();
    if (m.type === M.SELECT_IDLECMD) {
      const next = toPlay.find((code) =>
        m.activates?.some((a) => a.code === code),
      );
      if (next === SWORDS && m.player === 0 && duel.turn === 1) copiesPlayed++;
      const index = m.activates?.findIndex((a) => a.code === next);
      r =
        m.player === 0 && duel.turn === 1 && next
          ? { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index }
          : { type: R.SELECT_IDLECMD, action: I.TO_EP, index: null };
    }
    state = duel.respond(r);
    swordsPlayed ||= swordsOnField();
  }
  expect(swordsPlayed).toBe(true);
  return swordsOnField() ? null : duel.turn;
}

describe("item 14: Swords of Concealing Light leave on the 2nd Standby Phase that happens", () => {
  it("leave on turn 5 without Solomon's Lawbook", async () => {
    expect(await swordsLeaveTurn()).toBe(5);
  }, 120_000);
  it("two copies played on one turn both leave on turn 5 (R.Pfunden on Discord, Dec 28)", async () => {
    expect(await swordsLeaveTurn({ copies: 2 })).toBe(5);
  }, 120_000);
  it("leave on turn 7 when Solomon's Lawbook skips the turn-3 Standby Phase", async () => {
    expect(await swordsLeaveTurn({ withLawbook: true })).toBe(7);
  }, 120_000);
});
