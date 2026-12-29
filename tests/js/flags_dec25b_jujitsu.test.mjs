// Review Dec 25 (b), item 22 (Discord): Legendary Jujitsu Master sent Mystic Swordsman LV2 to the top of the Deck after
// LV2 destroyed it face-down. Konami's Q&A (2015-02-12): its effect needs damage calculation, which a face-down monster
// destroyed by LV2 (or Sasuke Samurai) never reaches. Blank duels (no relics, no curses) with the card script from
// card-scripts/, as the next web build packs it: the CPU seat's attacker hits a Set Jujitsu Master.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  MobileDuel,
  M,
  L,
  R,
  I,
  B,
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
const cards = [...meta.cards, ...(meta.tokenCards || [])];
const id = (name) => meta.cards.find((c) => c.name === name).id;
const JUJITSU_SCRIPT = "c25773409.lua";
const POS_FACEUP_ATTACK = 1;
const POS_FACEDOWN_DEFENSE = 8;
const ATTACKER_TURN = 2;
const STEP_LIMIT = 300;

// Where the attacker is after it attacked the Set Jujitsu Master once: "field" or "deck".
async function attackerAfterBattle(attackerName) {
  const scripts = json("android/web/public/scripts.json");
  scripts[JUJITSU_SCRIPT] = fs.readFileSync(
    path.join(ROOT, "card-scripts/official", JUJITSU_SCRIPT),
    "utf8",
  );
  const duel = await new MobileDuel(cards).init([
    json("android/web/public/engine-data.json"),
    scripts,
  ]);
  const attacker = id(attackerName),
    core = duel.core,
    startDuel = core.startDuel;
  core.startDuel = function (h) {
    core.startDuel = startDuel;
    const place = (controller, code, position) =>
      core.duelNewCard(h, {
        team: controller,
        duelist: 0,
        controller,
        owner: controller,
        code,
        location: L.MZONE,
        sequence: 0,
        position,
      });
    place(0, id("Legendary Jujitsu Master"), POS_FACEDOWN_DEFENSE);
    place(1, attacker, POS_FACEUP_ATTACK);
    return startDuel.call(this, h);
  };
  const filler = Array(40).fill(id("Pot of Greed"));
  let state = duel.start(filler, filler, 8000, 8000, 5, 7, [], [], "", 0),
    attacked = false;
  for (
    let i = 0;
    i < STEP_LIMIT && !state.finished && duel.turn <= ATTACKER_TURN;
    i++
  ) {
    const m = duel.pending;
    if (!m) break;
    let r = duel.auto();
    if (m.player === 0 && m.type === M.SELECT_IDLECMD)
      r = { type: R.SELECT_IDLECMD, action: I.TO_EP, index: null };
    else if (
      m.player === 1 &&
      m.type === M.SELECT_IDLECMD &&
      duel.turn === ATTACKER_TURN
    )
      r = {
        type: R.SELECT_IDLECMD,
        action: attacked ? I.TO_EP : I.TO_BP,
        index: null,
      };
    else if (m.player === 1 && m.type === M.SELECT_BATTLECMD) {
      const attack = !attacked && m.attacks?.length;
      attacked ||= Boolean(attack);
      r = attack
        ? { type: R.SELECT_BATTLECMD, action: B.SELECT_BATTLE, index: 0 }
        : { type: R.SELECT_BATTLECMD, action: B.TO_EP, index: null };
    } else if (m.player === 1 && m.type === M.SELECT_CARD && attacked)
      r = { type: R.SELECT_CARD, indicies: [0] };
    state = duel.respond(r);
  }
  expect(attacked).toBe(true);
  const on = (l) => duel.query(1, l).some((c) => c?.code === attacker);
  return on(L.MZONE) ? "field" : on(L.DECK) ? "deck" : "elsewhere";
}

describe("review Dec 25b: Legendary Jujitsu Master needs damage calculation", () => {
  it.each([
    ["Mystic Swordsman LV2", "field"], // destroys it face-down: no damage calculation
    ["Sasuke Samurai", "field"], // the same, without flipping it
    ["Gemini Elf", "deck"], // control: flipped, destroyed by battle
    ["Mystical Elf", "deck"], // control: flipped, survives the battle
  ])(
    "%s ends on the %s",
    async (attacker, where) => {
      expect(await attackerAfterBattle(attacker)).toBe(where);
    },
    120_000,
  );
});
