// Review Dec 25 (b): rules bugs from the flags and Discord after v0.2.68.
// 12 / 9b. Flag 0a0fb13e, Discord: a randomized card with Morphing Jar #2's FLIP effect never activated. Its target
//     answered nothing when the engine asked whether it could activate (chk==0). Cyber Jar's rule and the Arcana Knight
//     Joker negate had the same fault, and the Morphing Jar #2 excavation reread the same top card of the Deck.
//  9a. Discord: a randomized "Your monsters gain 200 ATK during the Battle Phase" (Banner of Courage's piece) also
//     applied in the Main Phase when it was dealt without a separate Battle Phase condition (your_stat_mod_aura).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MobileDuel, L, M, R, I } from "../../android/web/src/engine/duel.js";
import { installRandomCards } from "../../android/web/src/replays/replays.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const RANDOMIZER_LUA = path.join(ROOT, "assets/data/randomizer/randomizer.lua");
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );
const POS_FACEUP_ATTACK = 1;
const POS_FACEDOWN_DEFENSE = 8;
const JAR_CODE = 191000657;
const TYPE_EFFECT_MONSTER = 33;
const MAX_STEPS = 300;
const BANNER_CODE = 191000658;
const TYPE_CONTINUOUS_SPELL = 0x20002;
const BANNER_BOOST = 200;

// Places cards on the field before the duel starts.
function withCards(duel, list) {
  const core = duel.core,
    startDuel = core.startDuel;
  core.startDuel = function (h) {
    core.startDuel = startDuel;
    for (const c of list)
      core.duelNewCard(h, { team: c.controller, duelist: 0, ...c });
    return startDuel.call(this, h);
  };
}

// The Lua bodies of every SetTarget(function(...chk) ... end) in the randomizer library.
function targetBodies(lua) {
  const lines = lua.split("\n"),
    bodies = [];
  lines.forEach((line, i) => {
    const m = /^(\s*)\S.*SetTarget\(function\(([^)]*)\)/.exec(line);
    if (!m || !m[2].includes("chk")) return;
    const body = [line];
    for (
      let j = i + 1;
      j < lines.length && !line.trimEnd().endsWith("end)");
      j++
    ) {
      body.push(lines[j]);
      if (lines[j].startsWith(m[1] + "end)")) break;
    }
    bodies.push({ line: i + 1, text: body.join("\n") });
  });
  return bodies;
}

describe("Randomizer targets answer the activation check", () => {
  it("every target that fills in operation info also answers chk==0", () => {
    const lua = fs.readFileSync(RANDOMIZER_LUA, "utf8");
    const silent = targetBodies(lua)
      .filter(({ text }) => text.includes("chk==1") && !/chk[=~]=0/.test(text))
      .map(({ line }) => line);
    expect(silent).toEqual([]);
  });
});

// A duel whose cards include the randomized `pieces` ({ code, card, data, rand }).
async function randomizedDuel(pieces) {
  const meta = json("android/web/public/content.json");
  const cards = [...meta.cards, ...(meta.tokenCards || [])];
  const scripts = json("android/web/public/scripts.json");
  scripts["randomizer.lua"] = fs
    .readFileSync(RANDOMIZER_LUA, "utf8")
    .replace(/^\uFEFF/, "");
  const duel = await new MobileDuel(cards).init([
    json("android/web/public/engine-data.json"),
    scripts,
  ]);
  installRandomCards(duel, {
    randomCards: pieces.map(({ card, data, rand }) => ({
      card: { strings: Array(16).fill(""), ...card },
      data: {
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
        ...data,
      },
      script: `if not Randomizer then Duel.LoadScript("randomizer.lua") end
local s,id=GetID()
s.rand=${rand}
function s.initial_effect(c) Randomizer.BuildReal(c,s,id) end`,
    })),
  });
  const id = (name) => meta.cards.find((c) => c.name === name).id;
  return { duel, id };
}

describe("Randomized Battle Phase ATK boost", () => {
  it("applies in the Battle Phase only", async () => {
    const { duel, id } = await randomizedDuel([
      {
        card: {
          id: BANNER_CODE,
          name: "Banner of Courage",
          desc: "Your monsters gain 200 ATK during the Battle Phase.",
          type: "Spell Card",
        },
        data: { code: BANNER_CODE, type: TYPE_CONTINUOUS_SPELL },
        rand: `{slot="s_cont",frame="",effects={{kind="continuous",conds={},costs={},acts={{k="your_stat_mod_aura",kind="monster",side="you",stat="ATK",sign="plus",n=${BANNER_BOOST},filter="all monsters you control"}},limits={},others={}}}}`,
      },
    ]);
    const ELF = id("Mystical Elf");
    withCards(duel, [
      {
        controller: 0,
        owner: 0,
        code: BANNER_CODE,
        location: L.SZONE,
        sequence: 0,
        position: POS_FACEUP_ATTACK,
      },
      {
        controller: 0,
        owner: 0,
        code: ELF,
        location: L.MZONE,
        sequence: 0,
        position: POS_FACEUP_ATTACK,
      },
    ]);
    const base = 800;
    let s = duel.start(
      Array(40).fill(ELF),
      Array(40).fill(ELF),
      8000,
      8000,
      5,
      7,
      [],
      [],
      "",
      0,
    );
    const elfAtk = () => duel.query(0, L.MZONE).filter(Boolean)[0].attack;
    const seen = { main: null, battle: null };
    for (let i = 0; i < MAX_STEPS && !s.finished && duel.turn <= 3; i++) {
      const m = duel.pending;
      let r = duel.auto();
      if (m.player === 0 && m.type === M.SELECT_IDLECMD && duel.turn === 3) {
        seen.main = elfAtk();
        r = { type: R.SELECT_IDLECMD, action: I.TO_BP, index: null };
      } else if (m.player === 0 && m.type === M.SELECT_BATTLECMD) {
        seen.battle = elfAtk();
        break;
      }
      s = duel.respond(r);
    }
    expect(seen.main).toBe(base);
    expect(seen.battle).toBe(base + BANNER_BOOST);
  }, 60000);
});

describe("Randomized Morphing Jar #2 FLIP", () => {
  it("activates, shuffles the field away and Sets the excavated monsters", async () => {
    const { duel, id } = await randomizedDuel([
      {
        card: {
          id: JAR_CODE,
          name: "Pitch-Black Warwolf",
          desc: "FLIP: Shuffle all monsters on the field into the Deck.",
          type: "Effect Monster",
          level: 4,
          atk: 600,
          defense: 3000,
        },
        data: {
          code: JAR_CODE,
          type: TYPE_EFFECT_MONSTER,
          level: 4,
          attack: 600,
          defense: 3000,
        },
        rand: `{slot="m_main",frame="effect",effects={{conds={},costs={},acts={{k="morphing_jar_two"}},limits={},others={}}}}`,
      },
    ]);
    const PENGUIN = id("Flying Penguin"),
      ELF = id("Mystical Elf"),
      POT = id("Pot of Greed");
    withCards(duel, [
      {
        controller: 0,
        owner: 0,
        code: JAR_CODE,
        location: L.MZONE,
        sequence: 0,
        position: POS_FACEDOWN_DEFENSE,
      },
      {
        controller: 1,
        owner: 1,
        code: PENGUIN,
        location: L.MZONE,
        sequence: 0,
        position: POS_FACEUP_ATTACK,
      },
    ]);
    // Their Deck is half Spells: the old excavation looped forever on a Spell on top.
    const theirDeck = [...Array(20).fill(POT), ...Array(20).fill(ELF)];
    let s = duel.start(
      Array(40).fill(ELF),
      theirDeck,
      8000,
      8000,
      5,
      7,
      [],
      [],
      "",
      0,
    );
    let flipped = false;
    for (let i = 0; i < MAX_STEPS && !s.finished && duel.turn <= 1; i++) {
      const m = duel.pending;
      let r = duel.auto();
      if (m.player === 0 && m.type === M.SELECT_IDLECMD) {
        const k = (m.pos_changes || []).findIndex((c) => c.code === JAR_CODE);
        r =
          !flipped && k >= 0
            ? { type: R.SELECT_IDLECMD, action: I.SELECT_POS_CHANGE, index: k }
            : { type: R.SELECT_IDLECMD, action: I.TO_EP, index: null };
        if (k >= 0) flipped = true;
      }
      s = duel.respond(r);
    }
    expect(flipped).toBe(true);
    const field = (p) => duel.query(p, L.MZONE).filter(Boolean);
    // Flying Penguin went back to the Deck; each player Set one excavated monster face-down.
    expect(field(1).map((c) => c.code)).not.toContain(PENGUIN);
    expect(field(1)).toHaveLength(1);
    expect(field(1)[0].position).toBe(POS_FACEDOWN_DEFENSE);
    expect(field(0)).toHaveLength(1);
    expect(field(0)[0].code).toBe(ELF);
    // Their excavated Spells went to the GY (the revealed cards that were not Set).
    const theirGrave = duel.query(1, L.GRAVE).filter(Boolean);
    expect(theirGrave.every((c) => c.code === POT)).toBe(true);
  }, 60000);
});

// 8. Discord: the Set It Up card window has no Close button. A refused pick left it open until a restart.
describe("Relic card choice window", () => {
  it("closes in a finally block and remembers a refused choice", () => {
    const source = fs.readFileSync(
      path.join(ROOT, "android/web/mobile.js"),
      "utf8",
    );
    const handler = source.slice(
      source.indexOf('if (a === "relic-card") {'),
      source.indexOf("// Picks the card that becomes golden."),
    );
    expect(handler).toMatch(/finally \{[^}]*modal\.close\(\)/);
    expect(handler).toContain("refusedCardChoice =");
    expect(source).toContain("cardChoiceKey(cardChoice) !== refusedCardChoice");
  });
});
