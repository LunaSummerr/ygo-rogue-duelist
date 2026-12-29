// Randomized cards played in the duel engine: what each effect really does (user, 2026-12-13: "does the written effect
// text match what the card actually does in a duel"). Moved from _legacy/tests/frontend/test_randomizer_audit.mjs
// (2026-12-26) and split in two: this file plays the cards and writes what every activation did, checks.mjs compares
// that with the texts, so the checks can change without playing the duels again.
//
// Each card is played in ocgcore with its generated Lua and assets/data/randomizer/randomizer.lua (the path the game
// uses) in prepared duels: rich boards on both sides (every Type and Attribute, Fusion and Ritual Monsters, each
// Spell/Trap kind in the GY, banished cards, the cards its text names), with the card in the hand, on the field, Set
// face-down and in the GY. Its owner uses its effects whenever the engine offers them; the opponent is the game's CPU.
// Every activation is logged: the cost (the messages between CHAINING and CHAINED) and the resolution (between
// CHAIN_SOLVING and CHAIN_SOLVED of its link). Checked while playing: "Once per turn" (never offered again that turn),
// "Cannot be Normal Summoned/Set" against what the engine offers, Lua errors and stalled duels.
//
//   runtime/ai/node.exe tools/randomizer_audit/engine.mjs <cards.json> <records.json> [--only id,id | --play ids.json] [--shard 2/8]
//   runtime/ai/node.exe tools/randomizer_audit/checks.mjs <records.json...> [--report out.json]
// cards.json from tools/randomizer_audit/cards.py. Run several shards at once: a card takes 5-30 s.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { L, M, MobileDuel } from "../../android/web/src/engine/duel.js";
import { parseEffect } from "./checks.mjs";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const PUBLIC = path.join(ROOT, "android/web/public");
const readJson = (file) =>
  JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : fallback;
};
const [cardsFile, recordsFile] = args.filter(
  (arg, at) => !arg.startsWith("--") && !args[at - 1]?.startsWith("--"),
);
// --only id,id or --play ids.json: play only those cards, with every card of the batch loaded (a sample must keep a
// Ritual Monster's Ritual Spell beside it, or that card's script is missing)
const ONLY = new Set([
  ...(option("--only", "") || "").split(",").filter(Boolean).map(Number),
  ...(option("--play")
    ? JSON.parse(fs.readFileSync(option("--play"), "utf8"))
    : []),
]);
const [SHARD, SHARDS] = (option("--shard", "1/1") || "1/1")
  .split("/")
  .map(Number);
const MAX_STEPS = 1500;
const LAST_TURN = 6;
const PROGRESS_EVERY = 25;

const { cards } = readJson(cardsFile);
const meta = readJson(path.join(PUBLIC, "content.json"));
const data = readJson(path.join(PUBLIC, "engine-data.json"));
const scripts = readJson(path.join(PUBLIC, "scripts.json"));
scripts["randomizer.lua"] = fs.readFileSync(
  path.join(ROOT, "assets/data/randomizer/randomizer.lua"),
  "utf8",
);
for (const { card, script } of cards) {
  data[card.id] = card.data;
  scripts[`c${card.id}.lua`] = script;
}
const all = [
  ...meta.cards,
  ...(meta.tokenCards || []),
  ...cards.map((c) => c.card),
];
const duel = await new MobileDuel(all).init([data, scripts]);
const byId = new Map(all.map((c) => [c.id, c]));
const realByName = new Map(meta.cards.map((c) => [c.name, c]));
const batchByName = new Map(cards.map((c) => [c.card.name, c.card]));
const named = (name) => realByName.get(name)?.id;

// ---------------------------------------------------------------- card pools for the boards
const T = {
  MONSTER: 1,
  SPELL: 2,
  TRAP: 4,
  NORMAL: 0x10,
  EFFECT: 0x20,
  FUSION: 0x40,
  RITUAL: 0x80,
  FLIP: 0x200000,
  TOON: 0x400000,
  QUICK: 0x10000,
  CONT: 0x20000,
  EQUIP: 0x40000,
  FIELD: 0x80000,
  COUNTER: 0x100000,
  TOKEN: 0x4000,
};
const real = meta.cards.filter((c) => c.data && !(c.data.type & T.TOKEN));
const isMonster = (c) => c.data.type & T.MONSTER;
const plainNormal = real.filter(
  (c) =>
    isMonster(c) &&
    c.data.type & T.NORMAL &&
    !(c.data.type & (T.FUSION | T.RITUAL)) &&
    c.atk >= 0,
);
const RACES = {},
  ATTRS = {};
for (const c of real)
  if (isMonster(c)) {
    RACES[c.race] = Number(c.data.race);
    ATTRS[c.attribute] = c.data.attribute;
  }
const RACE_WORD = Object.keys(RACES).sort((a, b) => b.length - a.length);
const ATTR_WORD = Object.keys(ATTRS);
const lowNormal = (race, attr, max = 4) =>
  plainNormal
    .filter(
      (c) =>
        (!race || c.race === race) &&
        (!attr || c.attribute === attr) &&
        c.level <= max,
    )
    .sort((a, b) => a.atk - b.atk || a.id - b.id);
const pickNormal = (race, attr, max = 4) =>
  lowNormal(race, attr, max)[0] ||
  lowNormal(race, null, 12)[0] ||
  lowNormal(null, attr, 12)[0];
const highNormal = plainNormal
  .filter((c) => c.level >= 7)
  .sort((a, b) => a.id - b.id);
// Fusion Monsters that can be revived: XY-Dragon Cannon ("Cannot be Special Summoned from the GY") in the GY left every
// "target 1 Fusion Monster in your GY; Special Summon it" unusable (second audit, Dec 26)
const fusions = real
  .filter(
    (c) =>
      isMonster(c) &&
      c.data.type & T.FUSION &&
      !/Must (?:first )?be Special Summoned|Cannot be Special Summoned/i.test(
        c.desc || "",
      ),
  )
  .sort((a, b) => a.id - b.id);
const rituals = real
  .filter((c) => isMonster(c) && c.data.type & T.RITUAL)
  .sort((a, b) => a.id - b.id);
const toons = real.filter((c) => isMonster(c) && c.data.type & T.TOON);
const flips = real.filter((c) => isMonster(c) && c.data.type & T.FLIP);
const ofType = (mask) => real.filter((c) => (c.data.type & mask) === mask);
const firstOf = (list) => list.sort((a, b) => a.id - b.id)[0];
const S = {
  cont: named("Toon World"),
  // a real Continuous Trap that changes little (both hands shown): "Infinite Cards" is a Continuous Spell here, and no
  // "face-up Continuous Trap" effect could ever be used (second audit, Dec 26)
  contTrap: named("Respect Play") ?? firstOf(ofType(T.TRAP | T.CONT))?.id,
  equip: named("Axe of Despair"),
  field: named("Umi"),
  quick: named("Mystical Space Typhoon"),
  normalSpell: named("Monster Reborn"),
  ritualSpell: named("Black Luster Ritual"),
  trap: named("Reinforcements"),
  counter: firstOf(ofType(T.TRAP | T.COUNTER))?.id,
  poly: named("Polymerization"),
  fissure: named("Fissure"),
  hinotama: named("Hinotama"),
  trapHole: named("Trap Hole"),
};
const fusionLight = fusions.find((c) => c.attribute === "LIGHT") || fusions[0];
const fusionDark = fusions.find((c) => c.attribute === "DARK") || fusions[1];
const flameSwordsman = named("Flame Swordsman");

// Words of an effect text that ask for certain cards on the board.
function wanted(text) {
  const races = RACE_WORD.filter((word) =>
    new RegExp(`\\b${word.replace(/[-]/g, "\\-")}(?:s)?\\b`).test(text),
  );
  const attrs = ATTR_WORD.filter((word) =>
    new RegExp(`\\b${word}\\b`).test(text),
  );
  const names = [];
  for (const m of text.matchAll(/"([^"]+)"/g)) {
    const id = batchByName.get(m[1])?.id ?? named(m[1]);
    if (id && !names.includes(id)) names.push(id);
  }
  const levels = [...text.matchAll(/Level (\d+)/g)].map((m) => +m[1]);
  return { races, attrs, names, levels };
}

// ---------------------------------------------------------------- the prepared duels
const add = (code, p, loc, pos, seq = 0) =>
  `Debug.AddCard(${code},${p},${p},LOCATION_${loc},${seq},POS_${pos},true)\n`;
const NEUTRAL = "-- SHADOW_RUN_RNG 2\n";
const LOW_LP = 1500;
const MID_LP = 2500;
const START_LP = 8000;
const ZONES = [0, 1, 2, 3, 4];
const FREE_ZONE = 4;
function board(entry, place, variant) {
  const { card } = entry,
    id = card.id,
    t = card.data.type,
    texts = (entry.texts || []).map((x) => x[0]).join(" ");
  // "You can only use this effect of "X" once per turn" names the card itself: no copy of it on the board (a copy took
  // the Monster Zone kept free, and the card could not be Normal Summoned)
  const w = wanted(
    (texts + " " + (card.desc || "")).replace(
      /You can only (?:use|activate)[^.]*\./g,
      "",
    ),
  );
  const lp0 = variant === 1 ? LOW_LP : START_LP,
    lp1 = variant === 2 ? MID_LP : START_LP;
  let s = `Debug.ReloadFieldBegin(DUEL_MODE_MR1,1)\nDebug.SetPlayerInfo(0,${lp0},0,0)\nDebug.SetPlayerInfo(1,${lp1},0,0)\n`;
  const zones = [
    [[], []],
    [[], []],
  ]; // [player][mzone, szone] used sequences
  const put = (code, p, loc, pos) => {
    if (!code) return;
    if (loc === "MZONE" || loc === "SZONE") {
      const z = zones[p][loc === "MZONE" ? 0 : 1];
      // the owner keeps a Monster Zone free, so the card can always be Summoned
      const seq = ZONES.find(
        (i) =>
          !z.includes(i) &&
          !(p === 0 && loc === "MZONE" && i === FREE_ZONE && code !== id),
      );
      if (seq === undefined) return;
      z.push(seq);
      s += add(code, p, loc, pos, seq);
    } else s += add(code, p, loc, pos);
  };
  const typed = [
    ...new Set(
      [
        ...w.races.map((r) => pickNormal(r, null)?.id),
        ...w.attrs.map((a) => pickNormal(null, a)?.id),
      ].filter(Boolean),
    ),
  ];
  const levelled = w.levels
    .map((n) => plainNormal.find((c) => c.level === n)?.id)
    .filter(Boolean);
  const needsFusion = /Fusion/.test(texts),
    needsRitual = /Ritual/.test(texts),
    needsToon = /Toon/.test(texts),
    needsFlip = /Flip|FLIP/.test(texts);
  for (const p of [0, 1]) {
    const mine = p === 0;
    if (mine) placeCard();
    // monsters on the field: the Types/Attributes the text names, then plain ones in each position
    for (const c of mine ? typed.slice(0, 2) : typed.slice(0, 1))
      put(c, p, "MZONE", "FACEUP_ATTACK");
    put(
      pickNormal(mine ? "Warrior" : "Beast-Warrior", mine ? "EARTH" : "DARK")
        ?.id,
      p,
      "MZONE",
      "FACEUP_ATTACK",
    );
    put(
      pickNormal(mine ? "Spellcaster" : "Dragon", "LIGHT")?.id,
      p,
      "MZONE",
      "FACEUP_DEFENSE",
    );
    put(
      (mine ? flips[0] : pickNormal("Zombie"))?.id,
      p,
      "MZONE",
      "FACEDOWN_DEFENSE",
    );
    if (!mine && needsFusion) put(fusionLight?.id, 1, "MZONE", "FACEUP_ATTACK");
    // Spell & Trap Zones
    put(mine ? S.trap : S.trapHole, p, "SZONE", "FACEDOWN");
    put(S.cont, p, "SZONE", "FACEUP");
    put(S.contTrap, p, "SZONE", "FACEUP");
    // names the text asks for: on the field, in the hand, GY and Deck (own side)
    if (mine)
      for (const n of w.names) {
        const c = byId.get(n);
        if (!c?.data) continue;
        if (c.data.type & T.MONSTER && !(c.data.type & T.FUSION))
          put(n, 0, "MZONE", "FACEUP_ATTACK");
        else if (c.data.type & T.FIELD) s += add(n, 0, "FZONE", "FACEUP", 0);
        else if (!(c.data.type & T.FUSION)) put(n, 0, "SZONE", "FACEUP");
        if (c.data.type & T.FUSION) put(n, 0, "EXTRA", "FACEDOWN");
        else {
          put(n, 0, "HAND", "FACEDOWN");
          put(n, 0, "DECK", "FACEDOWN");
        }
        put(n, 0, "GRAVE", "FACEUP");
      }
    // hand
    put(pickNormal(mine ? "Machine" : "Fiend")?.id, p, "HAND", "FACEDOWN");
    put(highNormal[p]?.id, p, "HAND", "FACEDOWN");
    if (mine) {
      put(typed[0] || pickNormal("Dragon")?.id, 0, "HAND", "FACEDOWN");
      put(S.normalSpell, 0, "HAND", "FACEDOWN");
      put(S.trap, 0, "HAND", "FACEDOWN");
    } else
      for (const c of [S.fissure, S.quick, S.hinotama, pickNormal("Pyro")?.id])
        put(c, 1, "HAND", "FACEDOWN");
    // GY: Types, Attributes, a Fusion and a Ritual Monster, each kind of Spell/Trap
    for (const c of [
      ...typed,
      ...levelled,
      pickNormal("Dragon", "DARK")?.id,
      pickNormal("Warrior", "LIGHT")?.id,
      pickNormal("Fiend", "DARK")?.id,
      pickNormal("Aqua", "WATER")?.id,
      pickNormal("Insect", "EARTH")?.id,
      pickNormal(null, "FIRE")?.id,
      pickNormal(null, "WIND")?.id,
      (mine ? fusionLight : fusionDark)?.id,
      rituals[p]?.id,
      needsToon ? toons[0]?.id : null,
      S.cont,
      S.equip,
      S.quick,
      S.field,
      S.contTrap,
      S.trap,
      S.counter,
    ])
      put(c, p, "GRAVE", "FACEUP");
    // banished
    for (const c of [
      pickNormal("Zombie", "DARK")?.id,
      pickNormal(null, "LIGHT")?.id,
      pickNormal("Machine")?.id,
      pickNormal("Fish")?.id,
      pickNormal("Aqua")?.id,
      pickNormal("Sea Serpent")?.id,
      S.normalSpell,
    ])
      put(c, p, "REMOVED", "FACEUP");
    // Extra Deck
    for (const c of [
      flameSwordsman,
      fusionLight?.id,
      fusionDark?.id,
      ...fusions.slice(0, 4).map((f) => f.id),
    ])
      put(c, p, "EXTRA", "FACEDOWN");
    // Deck: every Type at Level 4 or lower, high Levels, the named Types/Attributes, each Spell/Trap kind, Toons, Flips
    const deck = [
      ...typed,
      ...typed,
      ...levelled,
      ...RACE_WORD.map((r) => pickNormal(r)?.id),
      ...ATTR_WORD.map((a) => pickNormal(null, a)?.id),
      highNormal[2]?.id,
      highNormal[3]?.id,
      plainNormal.find((c) => c.level === 5)?.id,
      plainNormal.find((c) => c.level === 6)?.id,
      toons[1]?.id,
      flips[1]?.id,
      S.cont,
      S.equip,
      S.quick,
      S.field,
      S.ritualSpell,
      S.contTrap,
      S.trap,
      S.counter,
      S.normalSpell,
      named("Masaki the Legendary Swordsman"),
      named("Flame Manipulator"),
    ].filter(Boolean);
    for (const c of deck) put(c, p, "DECK", "FACEDOWN");
    if (needsRitual && mine) put(rituals[2]?.id, 0, "HAND", "FACEDOWN");
    if (needsFlip && !mine) put(flips[2]?.id, 1, "HAND", "FACEDOWN");
  }
  return s + "Debug.ReloadFieldEnd()\n";

  // The card itself, and what it needs beside it: a Ritual Monster's Ritual Spell, a Ritual Spell's monster, a Fusion
  // Monster's Polymerization and materials.
  function placeCard() {
    if (place === "hand")
      put(id, 0, t & T.FUSION ? "EXTRA" : "HAND", "FACEDOWN");
    if (place === "field") {
      if (t & T.MONSTER) put(id, 0, "MZONE", "FACEUP_ATTACK");
      else if (t & T.FIELD) s += add(id, 0, "FZONE", "FACEUP", 0);
      else put(id, 0, "SZONE", t & T.TRAP ? "FACEDOWN" : "FACEUP");
    }
    if (place === "set")
      put(
        id,
        0,
        t & T.MONSTER ? "MZONE" : "SZONE",
        t & T.MONSTER ? "FACEDOWN_DEFENSE" : "FACEDOWN",
      );
    if (place === "grave") put(id, 0, "GRAVE", "FACEUP");
    if (place === "defense") put(id, 0, "MZONE", "FACEUP_DEFENSE");
    const ritualSpell = card.randomized?.ritual_spell,
      ritualFor = card.randomized?.ritual_for;
    if (ritualSpell && place !== "field")
      put(ritualSpell, 0, "HAND", "FACEDOWN");
    if (ritualFor) put(ritualFor, 0, "HAND", "FACEDOWN");
    if (t & T.FUSION && place === "hand") {
      put(S.poly, 0, "HAND", "FACEDOWN");
      for (const mat of card.randomized?.materials || [])
        put(materialFor(mat), 0, "HAND", "FACEDOWN");
    }
  }
}

/** A plain Normal Monster that fits one Fusion Material of a randomized Fusion Monster. */
function materialFor(mat) {
  if (mat.k === "code") return mat.v;
  if (mat.k === "race")
    return pickNormal(Object.keys(RACES).find((r) => RACES[r] === mat.v))?.id;
  if (mat.k === "attr")
    return pickNormal(
      null,
      Object.keys(ATTRS).find((a) => ATTRS[a] === mat.v),
    )?.id;
  if (mat.k === "high") return highNormal[0]?.id;
  return pickNormal()?.id;
}

// ---------------------------------------------------------------- what happened
const REASON = { DESTROY: 0x1, RELEASE: 0x2, MATERIAL: 0x8, DISCARD: 0x4000 };
const REASON_OFFSET = 25;
const MOVE_WIRE_LENGTH = 29;
const moveReason = (m) => {
  if (m.reason !== undefined) return Number(m.reason) >>> 0;
  if (!m.wire || m.wire.length < MOVE_WIRE_LENGTH) return 0;
  return (
    new DataView(Uint8Array.from(m.wire).buffer).getUint32(
      REASON_OFFSET,
      true,
    ) >>> 0
  );
};
function classifyMove(m) {
  const r = moveReason(m),
    from = m.from?.location || 0,
    to = m.to?.location || 0;
  const o = {
    kind: "move",
    card: m.card,
    name: byId.get(m.card)?.name,
    fromLoc: from,
    toLoc: to,
    fromCtl: m.from?.controller,
    toCtl: m.to?.controller,
    reason: r,
  };
  if (from === to && from !== L.DECK) return { ...o, kind: "shift" };
  if (to & L.OVERLAY || from & L.OVERLAY) return { ...o, kind: "material" };
  // a card arriving on the field keeps the reason it last moved with (destroyed, used as material): not this move's
  if (to & L.MZONE) return { ...o, kind: from === 0 ? "token" : "tofield" };
  if (to & (L.SZONE | L.FZONE)) return { ...o, kind: "place" };
  if (r & REASON.MATERIAL) return { ...o, kind: "material" };
  if (r & REASON.DESTROY) return { ...o, kind: "destroy" };
  if (r & REASON.RELEASE) return { ...o, kind: "tribute" };
  if (to === L.REMOVED) return { ...o, kind: "banish" };
  if (to === L.HAND)
    return {
      ...o,
      kind: from & (L.MZONE | L.SZONE | L.FZONE) ? "bounce" : "tohand",
    };
  if (to === L.DECK) return { ...o, kind: "todeck" };
  if (to === L.EXTRA) return { ...o, kind: "toextra" }; // a Fusion Monster returned to the hand or Deck goes here
  if (to === L.GRAVE)
    return {
      ...o,
      kind:
        r & REASON.DISCARD || from === L.HAND
          ? "discard"
          : from === L.DECK
            ? "mill"
            : "togy",
    };
  if (to === 0) return { ...o, kind: "gone" };
  return o;
}

/** One logged message as an event of a cost or a resolution, or null. */
function eventOf(m) {
  switch (m.type) {
    case M.MOVE:
      return classifyMove(m);
    case M.PAY_LPCOST:
      return { kind: "lp", player: m.player, amount: m.amount };
    case M.DAMAGE:
      return { kind: "damage", player: m.player, amount: m.amount };
    case M.RECOVER:
      return { kind: "recover", player: m.player, amount: m.amount };
    case M.DRAW:
      return {
        kind: "draw",
        player: m.player,
        amount: m.cards?.length ?? m.count,
      };
    case M.SPSUMMONING:
      return { kind: "ss", code: m.code, controller: m.controller };
    case M.SUMMONING:
      return { kind: "summon", code: m.code, controller: m.controller };
    case M.POS_CHANGE:
      return { kind: "position", code: m.code, controller: m.controller };
    case M.EQUIP:
      return { kind: "equip" };
    case M.TOSS_COIN:
      return { kind: "coin", player: m.player };
    case M.TOSS_DICE:
      return { kind: "dice", player: m.player };
    case M.ADD_COUNTER:
      return { kind: "counter", amount: m.count };
    case M.REMOVE_COUNTER:
      return { kind: "counter-", amount: m.count };
    case M.CONFIRM_CARDS:
    case M.CONFIRM_DECKTOP:
      return { kind: "reveal" };
    case M.SET:
      return { kind: "set" };
    case M.LPUPDATE:
      return { kind: "lpset", player: m.player, lp: m.lp };
    default:
      return null;
  }
}

/** The counts the condition checks need, per player, at a prompt. */
function snapshotOf() {
  const cardsAt = (p, l) => (duel.query(p, l) || []).filter(Boolean);
  return [0, 1].map((p) => ({
    lp: duel.lp[p],
    hand: cardsAt(p, L.HAND).length,
    mzone: (duel.query(p, L.MZONE) || []).slice(0, 5).filter(Boolean).length,
    grave: cardsAt(p, L.GRAVE).length,
  }));
}

const LASTING = new Set(["s_cont", "t_cont", "s_field", "s_equip"]);
// Effects that are the card's own activation on a lasting card: "Activate this card by ...", "When this card is
// activated", an Equip Spell (equipping is its activation)
// ("Activate this card only while X is on the field." is a condition on an always-on card, not what its activation does)
const IS_ACTIVATION =
  /^(?:Activate this card(?! only while)|When this card is activated|Equip only|Activate only(?! while))|^[^.:]*\bwhen this card is activated\b/i;
const EFFECT_DESCRIPTION_MASK = 0xfffffn;
const FIRST_EFFECT_STRING = 2;
const LAST_EFFECT_STRING = 15;
// The effect a chain link's description names: 0 the first, -1 none of the texts.
const effectOf = (desc) => {
  const n = Number(BigInt(desc) & EFFECT_DESCRIPTION_MASK);
  if (n === 0) return 0;
  return n >= FIRST_EFFECT_STRING && n <= LAST_EFFECT_STRING ? n - 1 : -1;
};
const RECENT_MESSAGES = 60;
const RESPONSE = {
  idle: 1,
  chain: 8,
  effectYesNo: 3,
  yesNo: 4,
};
const IDLE = {
  summon: 0,
  specialSummon: 1,
  flipSummon: 2,
  monsterSet: 3,
  spellSet: 4,
  activate: 5,
};
const FLIP_SUMMON_TURN = 3;

function playCard(entry) {
  const { card } = entry,
    id = card.id,
    t = card.data.type;
  const lasting = LASTING.has(entry.slot);
  const effects = (entry.texts || []).map((x, i) => ({
    i,
    text: x[0],
    kind: x[2],
    parsed: parseEffect(x[0]),
    acts: [],
  }));
  // The first effect that is used rather than always on.
  const ownEffect = () => {
    const used = effects.findIndex((e) => e.kind !== "rule");
    return used >= 0 ? used : 0;
  };
  // Of the card's offered effects, the one used least so far in all its duels (a card used once per duel, Cold Wave's
  // second effect, was never tried while the first was always picked): its index in the list, or -1.
  const leastUsed = (list, fits) => {
    let best = -1;
    list.forEach((c, at) => {
      if (!fits(c)) return;
      const uses = effects[effectOf(c.description)]?.acts.length ?? 0;
      const bestUses =
        best >= 0
          ? (effects[effectOf(list[best].description)]?.acts.length ?? 0)
          : Infinity;
      if (uses < bestUses) best = at;
    });
    return best;
  };
  const flags = [];
  const flag = (eff, kind, detail) => {
    if (
      !flags.some(
        (f) => f.eff === eff && f.kind === kind && f.detail === detail,
      )
    )
      flags.push({ eff, kind, detail });
  };
  const places =
    t & T.MONSTER
      ? t & T.FUSION
        ? ["field", "hand", "grave"]
        : ["hand", "field", "set", "grave", "defense"]
      : ["hand", "field", "grave"];
  let summonChecked = false;
  let cardActivations = 0;
  for (const place of places)
    for (const variant of [0, 1, 2]) {
      if (variant && place !== "hand" && place !== "field" && place !== "set")
        continue;
      const links = new Map(); // chain link -> record
      let current = null,
        solving = null,
        lastSnap = null,
        lastPromptChoice = null,
        lastUse = null;
      const recent = [];
      const usedThisTurn = new Map(); // effect -> uses
      duel.errors = [];
      const previous = duel.onMessage;
      duel.onMessage = (m) => {
        // Debug.SetPlayerInfo sets the LP without an LP message: the field reload carries them
        if (m.type === M.RELOAD_FIELD)
          m.players?.forEach((player, p) => {
            if (player?.lp !== undefined) duel.lp[p] = player.lp;
          });
        const before = recent.at(-1);
        recent.push(m);
        if (recent.length > RECENT_MESSAGES) recent.shift();
        if (m.type === M.NEW_TURN) usedThisTurn.clear();
        // a card that leaves its place or is turned face-down is a new card: its soft "Once per turn" starts again
        if (
          (m.type === M.MOVE &&
            m.card === id &&
            m.from?.location !== m.to?.location) ||
          (m.type === M.POS_CHANGE &&
            m.code === id &&
            m.position & 0xa &&
            !(m.prev_position & 0xa))
        )
          for (const e of effects)
            if (e.parsed.opt && !e.parsed.hopt) usedThisTurn.delete(e.i);
        if (m.type === M.CHAINING) {
          if (m.code === id) {
            let e = effectOf(m.description);
            // the plain activation of a lasting card (no description, or right after it was placed or flipped face-up)
            const placed =
              before &&
              ((before.type === M.MOVE &&
                before.card === id &&
                before.to?.location & (L.SZONE | L.FZONE)) ||
                (before.type === M.POS_CHANGE && before.code === id));
            if (
              lasting &&
              (BigInt(m.description) === 0n || placed) &&
              !(effects[e] && IS_ACTIVATION.test(effects[e].text))
            )
              e = "card";
            // no description on a card that does not last: an effect one of its effects made ("send this card to the GY
            // during the End Phase" waits for the End Phase), part of that use and not a use of its own. Before any use it is
            // the card's own effect, registered without a description (R.Rule blocks: Level Conversion Lab, Dec 26)
            else if (!lasting && BigInt(m.description) === 0n)
              e = lastUse ? "sub" : ownEffect();
            const record = {
              eff: e,
              place: `${place}/${variant}`,
              turn: duel.turn,
              phase: duel.phase,
              turnPlayer: duel.player,
              controller: m.controller,
              location: m.location,
              cost: [],
              res: [],
              negated: false,
              snap: lastSnap,
              chosen: lastPromptChoice,
            };
            if (e === "sub" && lastUse)
              record.res = lastUse.res; // what it does is the earlier use's
            else if (typeof e === "number") lastUse = record;
            links.set(m.chain_size, record);
            current = record;
            if (e === "card") cardActivations++;
            else if (e !== "sub")
              usedThisTurn.set(e, (usedThisTurn.get(e) || 0) + 1);
            if (effects[e] && e !== "sub") effects[e].acts.push(record);
            if (
              e >= 0 &&
              effects[e] &&
              (effects[e].parsed.opt || effects[e].parsed.hopt) &&
              usedThisTurn.get(e) > 1
            )
              flag(
                e,
                "once",
                `activated ${usedThisTurn.get(e)} times in turn ${duel.turn}`,
              );
          } else current = null;
        } else if (m.type === M.CHAINED) current = null;
        else if (m.type === M.CHAIN_SOLVING) {
          // a later link resolved first (the opponent's Trap Hole destroyed the card): what this one does is not its own
          for (const [n, record] of links)
            if (n < m.chain_size) record.disrupted = true;
          solving = links.get(m.chain_size) || null;
        } else if (m.type === M.CHAIN_SOLVED) {
          if (solving) solving.solved = true;
          solving = null;
        } else if (m.type === M.CHAIN_NEGATED || m.type === M.CHAIN_DISABLED) {
          const record = links.get(m.chain_size);
          if (record) record.negated = true;
          else if (solving) solving.res.push({ kind: "negate" });
        } else if (m.type === M.CHAIN_END) {
          links.clear();
          solving = null;
          current = null;
        }
        const into = current || solving;
        if (into && m.type !== M.CHAINING) {
          const o = eventOf(m);
          if (o) (current ? current.cost : solving.res).push(o);
        }
        return previous?.call(duel, m);
      };
      let steps = 0;
      try {
        duel.start(
          [],
          [],
          START_LP,
          START_LP,
          0,
          7 + variant,
          [],
          [],
          NEUTRAL + board(entry, place, variant),
          0,
        );
        duel.core.startDuel(duel.h);
        duel.advance();
        while (
          duel.pending &&
          !duel.finished &&
          steps < MAX_STEPS &&
          duel.turn <= LAST_TURN
        ) {
          const m = duel.pending;
          if (
            [
              M.SELECT_IDLECMD,
              M.SELECT_CHAIN,
              M.SELECT_EFFECTYN,
              M.SELECT_YESNO,
              M.SELECT_BATTLECMD,
            ].includes(m.type)
          )
            lastSnap = { state: snapshotOf(), turn: duel.turn };
          let response = null;
          if (m.player === 0) {
            if (m.type === M.SELECT_IDLECMD)
              response = idleChoice(m, place, variant, steps);
            else if (m.type === M.SELECT_CHAIN) {
              const i = leastUsed(m.selects, (c) => c.code === id);
              if (i >= 0) response = { type: RESPONSE.chain, index: i };
              else if (!m.forced)
                response = { type: RESPONSE.chain, index: null };
            } else if (
              (m.type === M.SELECT_EFFECTYN || m.type === M.SELECT_YESNO) &&
              (m.code === id || m.card?.code === id)
            )
              response = {
                type:
                  m.type === M.SELECT_YESNO
                    ? RESPONSE.yesNo
                    : RESPONSE.effectYesNo,
                yes: true,
              };
            lastPromptChoice = response ? "self" : "auto";
          }
          try {
            duel.respond(response || duel.auto());
          } catch {
            duel.respond(duel.auto());
          }
          steps++;
        }
        if (steps >= MAX_STEPS)
          flag(
            -1,
            "stall",
            `${place}/${variant}: duel stalled at turn ${duel.turn}`,
          );
      } catch (error) {
        flag(
          -1,
          "crash",
          `${place}/${variant}: ${String(error.message || error).slice(0, 200)}`,
        );
      } finally {
        duel.onMessage = previous;
        for (const e of duel.errors || [])
          // "c191004338.lua:12: ..." or "(c191004338.initial_effect): ..."
          if (/c19\d{7}\b|randomizer\.lua/.test(e))
            flag(-1, "lua", String(e).slice(0, 240));
        try {
          duel.destroy();
        } catch {
          // a duel that failed to start has nothing to free
        }
      }

      // What the owner does at its main prompt: the card's effects first, then Summoning, Setting or activating it.
      function idleChoice(m, place, variant, steps) {
        // "Cannot be Normal Summoned/Set" against what the engine offers, the first time the card is in the hand (still
        // there: a Standby Phase effect "discard this card from your hand" may have used it already, Dec 26)
        if (
          place === "hand" &&
          !summonChecked &&
          duel.turn === 1 &&
          (duel.query(0, L.HAND) || []).some((c) => c?.code === id) &&
          t & T.MONSTER &&
          !(t & (T.FUSION | T.RITUAL))
        ) {
          summonChecked = true;
          checkSummoning(m);
        }
        // once per turn: the effect must not be offered again in the turn it was used
        for (const a of m.activates)
          if (a.code === id) {
            const e = effectOf(a.description);
            if (
              effects[e] &&
              (effects[e].parsed.opt || effects[e].parsed.hopt) &&
              (usedThisTurn.get(e) || 0) >= 1
            )
              flag(
                e,
                "once",
                `offered again in turn ${duel.turn} after it was used`,
              );
          }
        const used = (c) => usedThisTurn.get(effectOf(c.description)) || 0;
        const act = m.activates.findIndex(
          (c) =>
            c.code === id &&
            !(used(c) >= 1 && effects[effectOf(c.description)]?.parsed.opt),
        );
        const fresh = leastUsed(m.activates, (c) => c.code === id && !used(c));
        const sp = m.special_summons.findIndex((c) => c.code === id);
        const sm = m.summons.findIndex((c) => c.code === id);
        const set =
          t & T.TRAP ||
          t & T.FLIP ||
          /FLIP:|flipped face-up|is flipped/i.test(card.desc)
            ? m.monster_sets.findIndex((c) => c.code === id)
            : -1;
        const spellSet =
          t & T.TRAP ? m.spell_sets.findIndex((c) => c.code === id) : -1;
        const ritual = card.randomized?.ritual_spell
          ? m.activates.findIndex(
              (c) => c.code === card.randomized.ritual_spell,
            )
          : -1;
        const poly =
          t & T.FUSION ? m.activates.findIndex((c) => c.code === S.poly) : -1;
        const flipSummon = m.pos_changes?.findIndex(
          (c) => c.code === id && /FLIP|flipped|Flip Summoned/i.test(card.desc),
        );
        const idle = (action, index) => ({
          type: RESPONSE.idle,
          action,
          index,
        });
        // in the hand: two duels try its hand effects first, one Summons it first (a step-based skip Summoned it before
        // its hand effect was ever offered)
        if (fresh >= 0 && (place === "hand" ? variant !== 1 : steps % 3 !== 2))
          return idle(IDLE.activate, fresh);
        if (act >= 0 && steps % 4 === 0) return idle(IDLE.activate, act);
        if (sp >= 0) return idle(IDLE.specialSummon, sp);
        if (sm >= 0 && place === "hand" && variant === 1)
          return idle(IDLE.summon, sm); // one duel Normal Summons a card the others Set
        if (set >= 0 && !(t & T.TRAP)) return idle(IDLE.monsterSet, set);
        if (spellSet >= 0) return idle(IDLE.spellSet, spellSet);
        if (sm >= 0) return idle(IDLE.summon, sm);
        if (ritual >= 0) return idle(IDLE.activate, ritual);
        if (poly >= 0) return idle(IDLE.activate, poly);
        if (flipSummon >= 0 && duel.turn >= FLIP_SUMMON_TURN)
          return idle(IDLE.flipSummon, flipSummon);
        return null;
      }
    }
  return {
    id,
    name: card.name,
    slot: entry.slot,
    cardActivations,
    effects: effects.map(({ text, kind, acts }) => ({ text, kind, acts })),
    flags,
  };

  function checkSummoning(m) {
    // "Cannot be Normal Summoned, but can be Normal Set": only the Summon is refused (second audit, Dec 14)
    const setOk = /but can be Normal Set/i.test(card.desc);
    const offered =
      m.summons.some((c) => c.code === id) ||
      (!setOk && m.monster_sets.some((c) => c.code === id));
    const says =
      /Cannot be (?:Normal )?Summoned|cannot be Normal Summoned|Must be Special Summoned|Cannot be Summoned unless|cannot be Normal Set|Requires \d+ Tributes|Can only be (?:Tribute |Normal )?Summoned/i.test(
        card.desc,
      );
    const unless = /unless|Requires|Can only be/i.test(card.desc);
    if (!offered && !says && card.level <= 10)
      flag(
        -1,
        "summoning",
        "cannot be Normal Summoned/Set, but the text does not say so",
      );
    if (offered && says && !unless)
      flag(
        -1,
        "summoning",
        "text says it cannot be Normal Summoned/Set, but the engine allows it",
      );
  }
}

// shards split the cards to play, not the batch: a sample of every 5th card would fill only some of them
const chosen = cards
  .filter(
    (entry) => entry.texts?.length && (!ONLY.size || ONLY.has(entry.card.id)),
  )
  .filter((_, at) => at % SHARDS === SHARD - 1);
const rows = [];
for (const entry of chosen) {
  rows.push({ ...playCard(entry), desc: entry.card.desc });
  if (rows.length % PROGRESS_EVERY === 0) {
    process.stderr.write(`${rows.length}/${chosen.length} cards\n`);
    fs.writeFileSync(recordsFile, JSON.stringify({ rows }));
  }
}
fs.writeFileSync(recordsFile, JSON.stringify({ rows }));
console.log(`${rows.length} cards played -> ${recordsFile}`);
