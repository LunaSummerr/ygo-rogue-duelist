// Compares what each randomized card did in the duel engine (records from engine.mjs) with its text (2026-12-13,
// moved from _legacy/tests/frontend/test_randomizer_audit.mjs and fixed on 2026-12-26):
//   cost        the text's cost verbs (pay N LP, discard, Tribute, send/banish ...) against what was paid, both ways
//   result      each thing the resolution did (damage, LP, draw, destroy, banish, hand, Deck, GY, Summon, position,
//               control, equip, counters, coin/dice) must be in the text; amounts, sides and zones must agree
//   missing     a text verb the resolution never did in any activation (when it resolved)
//   timing      "During your Standby Phase", "if it is your turn", "Main Phase 1" ... hold at activation
//   condition   LP, hand, GY, field counts the text asks for hold at activation
//   never       an effect that was never activated in any duel (a note, not a failure)
// engine.mjs adds what it saw while playing: once, summoning, stall, crash, lua.
//
//   runtime/ai/node.exe tools/randomizer_audit/checks.mjs <records.json...> [--report out.json] [--quiet]
// Exit code 1 when any card has a mismatch.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

// Locations and reasons of the engine (ocgcore).
export const LOCATION = {
  DECK: 0x01,
  HAND: 0x02,
  MZONE: 0x04,
  SZONE: 0x08,
  GRAVE: 0x10,
  REMOVED: 0x20,
  EXTRA: 0x40,
  FZONE: 0x100,
};
const FIELD = LOCATION.MZONE | LOCATION.SZONE | LOCATION.FZONE;
const REASON_COST = 0x80;
const PHASE = {
  DRAW: 1,
  STANDBY: 2,
  MAIN1: 4,
  BATTLE_START: 8,
  BATTLE_STEP: 0x10,
  DAMAGE: 0x20,
  DAMAGE_CAL: 0x40,
  BATTLE: 0x80,
  MAIN2: 0x100,
  END: 0x200,
};
const BATTLE_PHASE =
  PHASE.BATTLE_START |
  PHASE.BATTLE_STEP |
  PHASE.DAMAGE |
  PHASE.DAMAGE_CAL |
  PHASE.BATTLE;
// Events that say nothing the text has to name.
const QUIET_EVENTS = new Set([
  "shift",
  "material",
  "reveal",
  "set",
  "lpset",
  "move",
  "place",
]);

// ---------------------------------------------------------------- reading an effect's text
// The words that must be in a text for each thing its resolution did.
const VERBS = {
  damage: /\bdamage\b/i,
  recover:
    /\bgains? (?:\d+ |LP|that much|LP equal)|\bLP\b.*\bgain|\bgain\b[^.;]*\bLP\b|recover/i,
  draw: /\bdraws?\b|\bdrew\b/i,
  destroy: /\bdestroy|\bdestroyed\b/i,
  banish: /\bbanish|remove[sd]? from play/i,
  tohand: /\bhand\b/i,
  bounce: /\bhand\b/i,
  todeck: /\bDecks?\b|Extra Deck/i,
  toextra: /\bhand\b|\bDecks?\b|Extra Deck/i,
  mill: /\bGY\b|Graveyard|\bsend|\bmill/i,
  discard: /\bdiscard|\bGY\b|\bsend/i,
  togy: /\bGY\b|\bsend|Graveyard|\bTribute/i,
  tribute: /\bTribute/i,
  ss: /Special Summon|\bSummon/i,
  summon: /\bNormal Summon|\bSummon|\bSet\b/i,
  token: /\bToken/i,
  position: /\bposition|face-down|face-up|\bflip|\bSet\b|\bchange\b/i,
  control: /\bcontrol\b/i,
  equip: /\bequip/i,
  negate: /\bnegate|\bdestroy/i,
  coin: /\bcoins?\b/i,
  // a die is rolled as "a six-sided die", "a die" or "dice"; "roll" alone counts too ("roll a 6")
  dice: /\bdie\b|\bdice\b|\broll/i,
  counter: /\bcounters?\b/i,
  tofield: /Special Summon|\bSummon|\bplace|\breturn|\bfield|\bcontrol/i,
};
// Cost words (the part before the first ";").
const COST_VERBS = {
  lp: /\bpay\b[^;]*\bLP\b/i,
  discard: /\bdiscard/i,
  tribute: /\bTribute/i,
  togy: /\bsend\b[^;]*\b(GY|Graveyard)\b|\bdiscard/i,
  banish: /\bbanish|\bremove[^;]*from play/i,
  bounce: /\breturn\b[^;]*\bhand\b/i,
  tohand: /\bhand\b/i,
  todeck: /\bDeck\b/i,
  counter: /\bremove\b[^;]*\bCounters?\b/i,
  destroy: /\bdestroy/i,
  mill: /\bsend\b[^;]*\bDeck\b/i,
  place: /\bplace|\bactivate/i,
  reveal: /\breveal|\bshow/i,
  position: /\bposition|face-down|\bSet\b/i,
};
// The costs a text names that must have been paid at least once.
const COSTS_PAID = {
  lp: /\bpay\b[^;]*\bLP\b/i,
  discard: /\bdiscard/i,
  tribute: /\bTribute\b/i,
  banish: /\bbanish/i,
  counter: /\bremove\b[^;]*\bCounters?\b/i,
};
// An LP payment written inside the effect instead of before a ";": "by paying 1000 LP", "you can pay 500 LP to ...",
// "pay LP equal to ...", "pay half your LP" (Mausoleum of the Emperor, Mystik Wok, keep-up costs).
const LP_PAYMENT =
  /\bpa(?:y|ys|ying|id)\b[^.]*?\bLP\b|\bhalf (?:of )?your LP\b/i;
// A random result: what follows it happens only on some results, so a missing action proves nothing.
const CHANCE =
  /\bHeads\b|\bTails\b|\bresults?\b|\broll|\btoss|\bcoin|\bdie\b|\bdice\b|\bcall it\b|\bguess|\bdeclare|\bcorrect|\bright\b|\bwrong\b|\b\d:/i;

const TOSS = /\btoss|\broll|\bcall a coin|\bcoins?\b|\bdie\b|\bdice\b/i;

/** An effect text cut into its condition (before the first ":"), cost (before the first ";"), target and resolution. */
export function parseEffect(text) {
  const t = text || "";
  const hopt =
    /You can only (?:use|activate) [^.]*once per turn/i.test(t) ||
    /You can only activate 1 "/i.test(t);
  const opt = /^Once per turn\b/i.test(t) || /\bOnce per turn[,:]/i.test(t);
  // the trigger/condition part ends at the first ":" outside quotes, not the ":" of a die result or coin side ("1: Nothing
  // happens.", "Heads: ...", "If you call it right: ...")
  let cond = "",
    body = t;
  let colon = -1;
  for (const m of t.matchAll(/:/g)) {
    const before = t.slice(0, m.index);
    if ((before.match(/"/g) || []).length % 2) continue;
    if (
      /(?:\d|Heads|Tails|Otherwise|either result|both results?|If you call it right|If you call it wrong|If you guess right|If you guess wrong)\s*$/i.test(
        before,
      ) ||
      /\.\s*[^.]*(?:Heads|Tails)$/.test(before)
    )
      continue;
    colon = m.index;
    break;
  }
  if (colon >= 0 && colon < t.length - 1) {
    cond = t.slice(0, colon);
    body = t.slice(colon + 1);
  }
  // "Activate only if ..." sentences are conditions too
  for (const only of body.match(
    /Activate (?:this card )?only (?:if|during|while)[^.]*\./g,
  ) || []) {
    cond += " " + only;
    body = body.replace(only, "");
  }
  let cost = "";
  const semi = body.indexOf(";");
  // "Toss a coin; ...", "Roll a six-sided die; ...", "Each player tosses a coin; ...": the toss is what the effect does
  // when it resolves, not a cost (real-card wording puts a ";" after it)
  if (semi >= 0 && !TOSS.test(body.slice(0, semi))) {
    cost = body.slice(0, semi);
    body = body.slice(semi + 1);
  }
  // "then target ..." is the target clause, not a cost
  const costOnly = cost
    .replace(/,? (?:then )?target[^;]*$/i, "")
    .replace(/^\s*(?:You can )?target[^;]*$/i, "")
    .replace(/^\s*You can activate this effect\s*$/i, "");
  body = body.replace(
    /You can only (?:use|activate)[^.]*once per turn\.?/gi,
    "",
  );
  return {
    cond,
    cost: costOnly,
    target: cost.slice(costOnly.length),
    body,
    hopt,
    opt,
    all: t,
  };
}

// ---------------------------------------------------------------- the comparisons
/** Mismatches between one effect's text and its activations: [{kind, detail}]. */
export function checkEffect(text, acts, { cardId } = {}) {
  const p = parseEffect(text);
  const fails = [];
  const flag = (kind, detail) => {
    if (!fails.some((f) => f.kind === kind && f.detail === detail))
      fails.push({ kind, detail });
  };
  const resolved = acts.filter((a) => a.solved && !a.negated && !a.disrupted);
  const bodyText = p.body + " " + p.target;
  checkCosts(p, acts, flag);
  for (const a of resolved)
    for (const o of a.res) checkEvent(o, a, p, bodyText, cardId, flag);
  checkSummonZones(resolved, bodyText, cardId, flag);
  if (resolved.length) checkMissing(resolved, bodyText, flag);
  for (const a of acts) {
    checkTiming(a, p, flag);
    checkConditions(a, p, flag);
  }
  return fails;
}

function checkCosts(p, acts, flag) {
  const costText = p.cost;
  const paysLpInText = LP_PAYMENT.test(p.all);
  for (const a of acts)
    for (const o of a.cost) {
      if (o.kind === "lp") {
        if (!/\bLP\b/.test(costText) && !paysLpInText)
          flag(
            "cost",
            `pays ${o.amount} LP as a cost the text does not mention`,
          );
        const says = costText.match(/\bpay (\d+) LP/i);
        if (
          says &&
          +says[1] !== o.amount &&
          !/so that|half your LP|pay \d+ LP\b.*\bpay \d+ LP/.test(costText)
        )
          flag("cost", `text pays ${says[1]} LP, the engine took ${o.amount}`);
        continue;
      }
      if (o.kind === "move" || !o.kind) continue;
      // a move during the cost step that is not itself a cost (an effect that resolves at once, a card sent by a rule)
      if (
        o.reason !== undefined &&
        !(o.reason & REASON_COST) &&
        o.kind !== "counter-"
      )
        continue;
      const k = o.kind === "counter-" ? "counter" : o.kind;
      if (
        COST_VERBS[k] &&
        !COST_VERBS[k].test(costText) &&
        !(k === "togy" && /\bsend|\bTribute|\bdiscard/i.test(costText)) &&
        !(k === "discard" && /\bsend\b[^;]*\bhand|\bdiscard/i.test(costText)) &&
        !(k === "tribute" && /\bTribute|\brelease/i.test(costText))
      )
        flag(
          "cost",
          `cost does ${k} (${o.fromLoc ?? ""}->${o.toLoc ?? ""}) with no such cost in the text`,
        );
    }
  if (!costText.trim() || !acts.some((a) => !a.negated || a.cost.length))
    return;
  const paid = acts.flatMap((a) =>
    a.cost.map((o) => (o.kind === "counter-" ? "counter" : o.kind)),
  );
  // a ";" inside the effect ("banish 1 random card from your opponent's hand face-down; it returns ...", Inferno
  // Tempest): what the text puts before it was done when it resolved
  const done = new Set(acts.flatMap((a) => a.res.map((o) => o.kind)));
  for (const [k, re] of Object.entries(COSTS_PAID))
    if (
      re.test(costText) &&
      !paid.includes(k) &&
      !done.has(k) &&
      !(k === "tribute" && paid.includes("togy")) &&
      !(k === "discard" && paid.includes("togy"))
    )
      flag(
        "cost",
        `text cost "${costText.trim().slice(0, 80)}" but the engine never paid ${k} (${acts.length} activations)`,
      );
}

// "each player", "both players", "the player who ..." and coin/die callers: either side can be the one hit.
const EITHER_PLAYER =
  /each player|both players|the turn player|its controller|its owner|that player|the player who|whoever|the loser|the winner|the other player|either player/i;

// An effect that applies another card's effect ("use it as your own card and apply its effect"): it can do anything.
const COPIES =
  /\bapply (?:its|that card's|that|the) effects?\b|\bapply the effects? of\b/i;

function checkEvent(o, a, p, bodyText, cardId, flag) {
  if (QUIET_EVENTS.has(o.kind) || COPIES.test(p.all)) return;
  // what it did may be written before a ";" that is not a cost's: "Destroy that monster; if your opponent owns it, ..."
  // (Mystic Swordsman LV6), "Shuffle this card face-up into your Deck; when you draw it, ..." (Pharaoh's Treasure),
  // "..., then each player draws 1 card, ...; they cannot change their battle positions this turn." (Falling Down)
  bodyText = p.cost + " " + bodyText;
  const ctl = a.controller;
  const re = VERBS[o.kind];
  const own =
    o.kind === "damage" || o.kind === "recover" || o.kind === "draw"
      ? o.player === ctl
      : null;
  if (
    o.kind === "damage" &&
    /\bbattle|damage calculation|\battack/i.test(bodyText)
  )
    return;
  if (
    re &&
    !re.test(bodyText) &&
    !(o.kind === "togy" && /\bdestroy|\bTribute|\bsend/i.test(bodyText)) &&
    !(
      o.kind === "damage" &&
      /\bLP\b/.test(bodyText) &&
      /\bbecome|\bhalve|\blose/i.test(bodyText)
    )
  )
    flag(
      "extra",
      `resolution does ${o.kind}${own === null ? "" : own ? " (to its controller)" : " (to the opponent)"} with no such words in the text`,
    );
  if (o.kind === "damage") checkDamage(o, ctl, bodyText, p.all, flag);
  if (o.kind === "recover") checkRecover(o, ctl, bodyText, flag);
  if (o.kind === "draw") checkDraw(o, ctl, bodyText, flag);
  if (["destroy", "banish", "bounce"].includes(o.kind) && o.fromLoc & FIELD)
    checkRemovalSide(o, ctl, bodyText, cardId, flag);
  if (o.kind === "tohand") {
    const from = o.fromLoc;
    const zone =
      from === LOCATION.DECK
        ? /\bDeck\b/i
        : from === LOCATION.GRAVE
          ? /\bGY\b|Graveyard/i
          : from === LOCATION.REMOVED
            ? /banish|removed/i
            : null;
    if (
      zone &&
      !zone.test(bodyText) &&
      !/\bit\b|\bthem\b|that card|those cards|\bthe target|this card/i.test(
        bodyText,
      )
    )
      flag(
        "zone",
        `added a card to the hand from ${placeName(from)}; the text does not name that place`,
      );
  }
}

function checkDamage(o, ctl, bodyText, allText, flag) {
  const toOpponent = o.player !== ctl;
  // every damage clause of the text ("inflict 500 damage to your opponent and 300 damage to you"): the event must
  // match one of them in amount and side
  const claims = [
    ...bodyText.matchAll(
      /(\d+) damage to (your opponent|you\b(?!r)|each player|both players|that player|its controller|the loser)|(you|your opponent|each player|both players|the turn player|its controller|its owner|that player|the loser) takes? (\d+) damage/gi,
    ),
  ].map((m) => ({ n: +(m[1] || m[4]), who: (m[2] || m[3]).toLowerCase() }));
  if (!claims.length) return;
  const sideOk = (who) =>
    who === "your opponent" ? toOpponent : who === "you" ? !toOpponent : true;
  // a coin or die decides who takes it ("If you call it wrong, you take 1000 damage")
  const chance = CHANCE.test(bodyText);
  if (claims.some((c) => c.n === o.amount && (sideOk(c.who) || chance))) return;
  const sameAmount = claims.filter((c) => c.n === o.amount);
  if (sameAmount.length)
    flag(
      "side",
      `text gives ${o.amount} damage to ${sameAmount.map((c) => c.who).join("/")}, the engine damaged ${toOpponent ? "the opponent" : "its controller"}`,
    );
  else if (
    !/for each|plus|equal|double|half|\bx\b|times|more damage/i.test(
      bodyText,
    ) &&
    !/fatal|bonus/i.test(allText)
  )
    flag(
      "amount",
      `text inflicts ${claims.map((c) => c.n).join("/")} damage, the engine dealt ${o.amount} to ${toOpponent ? "the opponent" : "its controller"}`,
    );
}

function checkRecover(o, ctl, bodyText, flag) {
  const says =
    bodyText.match(/(?:^|[;:,.]\s*|\bthen\s+|\byou\s+)gain (\d+) LP/i) ||
    bodyText.match(/^\s*Gain (\d+) LP/i);
  if (
    says &&
    o.player === ctl &&
    +says[1] !== o.amount &&
    !/for each|plus|equal|per /i.test(bodyText)
  )
    flag("amount", `text gains ${says[1]} LP, the engine gave ${o.amount}`);
  if (
    o.player !== ctl &&
    !/opponent gains|their opponent|opponent .*gains?/i.test(bodyText) &&
    !EITHER_PLAYER.test(bodyText) &&
    !CHANCE.test(bodyText)
  )
    flag(
      "side",
      `the opponent gained ${o.amount} LP; the text gives LP to you`,
    );
  if (
    o.player === ctl &&
    /your opponent gains/i.test(bodyText) &&
    !/\byou gain|then gain|\bgain \d+ LP/i.test(bodyText) &&
    !EITHER_PLAYER.test(bodyText) &&
    !CHANCE.test(bodyText)
  )
    flag("side", `the controller gained LP; the text gives it to the opponent`);
}

function checkDraw(o, ctl, bodyText, flag) {
  const says = bodyText.match(/\bdraw (\d+) cards?/i);
  if (
    says &&
    o.player === ctl &&
    o.amount > +says[1] &&
    !/each player|both players|until/i.test(bodyText)
  )
    flag("amount", `text draws ${says[1]}, the engine drew ${o.amount}`);
  if (
    o.player !== ctl &&
    !/opponent draws|their opponent|they draw|then draws/i.test(bodyText) &&
    !EITHER_PLAYER.test(bodyText) &&
    !CHANCE.test(bodyText)
  )
    flag("side", `the opponent drew; the text has you draw`);
}

function checkRemovalSide(o, ctl, bodyText, cardId, flag) {
  const mine = o.fromCtl === ctl,
    self = o.card === cardId;
  if (self) return;
  const verb =
    o.kind === "destroy"
      ? "destroy"
      : o.kind === "banish"
        ? "banish"
        : "return";
  // every sentence with the verb: a die or coin picks one ("1-2: Destroy all cards you control. 3-6: Destroy all cards
  // your opponent controls.", Axe of Despair, Dec 26), and the card is wrong only if none of them allows that side
  const sentences = bodyText
    .split(/[.;]/)
    .filter((x) => new RegExp(verb, "i").test(x));
  if (!sentences.length) return;
  const opponentsOnly = (sentence) =>
    /your opponent controls|opponent's (?:monster|card|Spell)/i.test(
      sentence,
    ) &&
    !/you control|on the field|either|both|each|any|your|its controller|\bit\b|\bthem\b|that|this card|those|\btargets?\b|equipped/i.test(
      sentence.replace(/your opponent controls|opponent's/gi, ""),
    );
  const yoursOnly = (sentence) =>
    /\byou control\b/i.test(sentence) &&
    !/opponent|on the field|either|both|each|any|\bit\b|\bthem\b|that|those|\btargets?\b/i.test(
      sentence.replace(/you control/gi, ""),
    );
  if (mine && sentences.every(opponentsOnly))
    flag(
      "side",
      `${verb}ed its controller's own card (${o.name}); the text says the opponent's`,
    );
  if (!mine && sentences.every(yoursOnly))
    flag(
      "side",
      `${verb}ed the opponent's card (${o.name}); the text says yours`,
    );
}

const placeName = (from) =>
  from === LOCATION.DECK
    ? "the Deck"
    : from === LOCATION.GRAVE
      ? "the GY"
      : from === LOCATION.HAND
        ? "the hand"
        : from === LOCATION.EXTRA
          ? "the Extra Deck"
          : "banishment";

// Special Summon zone (SPSUMMONING lacks the source; the MOVE before it has it).
function checkSummonZones(resolved, bodyText, cardId, flag) {
  for (const a of resolved)
    for (const o of a.res) {
      if (o.kind !== "tofield") continue;
      const from = o.fromLoc;
      const zone =
        from === LOCATION.DECK
          ? /\bDeck\b/i
          : from === LOCATION.GRAVE
            ? /\bGY\b|Graveyard/i
            : from === LOCATION.HAND
              ? /\bhand\b/i
              : from === LOCATION.REMOVED
                ? /banish|removed/i
                : from === LOCATION.EXTRA
                  ? /Extra Deck|Fusion/i
                  : null;
      if (
        zone &&
        /Special Summon/i.test(bodyText) &&
        !zone.test(bodyText) &&
        o.card !== cardId &&
        !/\bit\b|\bthem\b|that (?:monster|card|target)|those|the target|its|their|Tributed|destroyed|banished|returned/i.test(
          bodyText,
        )
      )
        flag(
          "zone",
          `Special Summoned ${o.name} from ${placeName(from)}; the text does not name that place`,
        );
    }
}

// Clauses with no code: a verb in the text that no resolution ever did (only plain verbs with amounts).
function checkMissing(resolved, bodyText, flag) {
  const did = (k) => resolved.some((a) => a.res.some((o) => o.kind === k));
  const checks = [
    [/\binflict (\d+) damage to your opponent\b/i, "damage"],
    [/^\s*(?:you )?gain (\d+) LP/i, "recover"],
    [/(?:^|;\s*|, then\s+)draw (\d+) cards?/i, "draw"],
  ];
  for (const [re, k] of checks)
    if (
      re.test(bodyText) &&
      !did(k) &&
      // "if ...", "When it is destroyed by battle, inflict 500 damage": it happens later, or not at all
      !/\bif\b|\bwhen(?:ever)?\b/i.test(bodyText.split(re)[0] || "") &&
      !CHANCE.test(bodyText) &&
      !/\bif\b|for each/i.test(bodyText) // "for each" can count none
    )
      flag(
        "missing",
        `text "${bodyText.match(re)[0]}" but ${resolved.length} resolutions never did it`,
      );
  if (
    resolved.length >= 2 &&
    !resolved.some((a) =>
      a.res.some((o) => !["shift", "reveal", "lpset", "set"].includes(o.kind)),
    ) &&
    !/\ball\b|\bcontrol of\b|that can hold|Normal Summon|until|this turn|cannot|can make|can attack|gains?|loses?|becomes?|\bnegate|\bdeclare|\blook|\breveal|\bconfirm|\bmust|\bskip|\bswap|\bchoose|\bchange|\binstead|\bnext|\bactivate|\bunaffected|piercing|\bdouble|\bhalve|\bdirect|\bswitch|\boriginal ATK/i.test(
      bodyText,
    ) &&
    !CHANCE.test(bodyText)
  )
    flag(
      "missing",
      `the effect resolved ${resolved.length} times and never did anything visible`,
    );
}

function checkTiming(a, p, flag) {
  const own = a.turnPlayer === a.controller;
  const c = p.cond + " " + (p.all.match(/Activate only[^.]*\./)?.[0] || "");
  const phaseName = Object.entries(PHASE).find(([, v]) => v === a.phase)?.[0];
  const bad = (why) =>
    flag(
      "timing",
      `${why} (activated in turn ${a.turn}, ${own ? "own" : "opponent's"} ${phaseName})`,
    );
  const lead = "^\\s*(?:Once per turn, )?";
  const at = (words) => new RegExp(lead + words, "i").test(c);
  if (at("During your Standby Phase") && !(a.phase === PHASE.STANDBY && own))
    bad('"During your Standby Phase"');
  if (
    at("During your opponent's Standby Phase") &&
    !(a.phase === PHASE.STANDBY && !own)
  )
    bad('"During your opponent\'s Standby Phase"');
  if (at("During (?:each|the) Standby Phase") && a.phase !== PHASE.STANDBY)
    bad('"During each Standby Phase"');
  if (at("During (?:each|the) End Phase") && a.phase !== PHASE.END)
    bad('"During the End Phase"');
  if (at("During your End Phase") && !(a.phase === PHASE.END && own))
    bad('"During your End Phase"');
  if (
    at("During your opponent's End Phase") &&
    !(a.phase === PHASE.END && !own)
  )
    bad('"During your opponent\'s End Phase"');
  if (/if it is your turn|Activate only during your turn/i.test(c) && !own)
    bad('"if it is your turn"');
  if (
    /if it is your opponent's turn|during your opponent's turn/i.test(c) &&
    own
  )
    bad('"your opponent\'s turn"');
  if (/Main Phase 1/i.test(c) && a.phase !== PHASE.MAIN1) bad('"Main Phase 1"');
  if (
    /during the Battle Phase|if it is the Battle Phase/i.test(c) &&
    !(a.phase & BATTLE_PHASE)
  )
    bad('"during the Battle Phase"');
  if (/if it is not the Battle Phase/i.test(c) && a.phase & BATTLE_PHASE)
    bad('"not the Battle Phase"');
}

// State conditions, from the board at the prompt where the owner chose to activate it.
function checkConditions(a, p, flag) {
  const snap =
    a.chosen === "self" && a.snap && a.snap.turn === a.turn
      ? a.snap.state
      : null;
  if (!snap) return;
  const c = p.cond + " " + (p.all.match(/Activate only[^.]*\./)?.[0] || "");
  const me = snap[a.controller],
    op = snap[1 - a.controller];
  const fromHand = a.location === LOCATION.HAND ? 1 : 0;
  const cond = (why) =>
    flag(
      "condition",
      `${why} did not hold when it was activated (turn ${a.turn})`,
    );
  let m;
  if (/if you control no monsters/i.test(c) && me.mzone)
    cond('"you control no monsters"');
  if (/if your opponent controls no monsters/i.test(c) && op.mzone)
    cond('"your opponent controls no monsters"');
  if ((m = c.match(/your LP are (\d+) or less/i)) && me.lp > +m[1])
    cond(`"your LP are ${m[1]} or less" (LP ${me.lp})`);
  if (
    (m = c.match(/your opponent's LP are higher than (\d+)/i)) &&
    !(op.lp > +m[1])
  )
    cond(`"opponent's LP higher than ${m[1]}"`);
  if (/if your LP are higher than your opponent's/i.test(c) && !(me.lp > op.lp))
    cond('"your LP are higher than your opponent\'s"');
  if (
    /if your LP are lower than your opponent's|you have less LP/i.test(c) &&
    !(me.lp < op.lp)
  )
    cond('"your LP are lower"');
  if (
    (m = c.match(/if you have (\d+) or (?:fewer|less) cards in your hand/i)) &&
    me.hand > +m[1] + fromHand
  )
    cond(`"${m[0]}"`);
  if (
    (m = c.match(
      /your opponent has (?:at least )?(\d+)(?: or more)? cards in their hand/i,
    )) &&
    op.hand < +m[1]
  )
    cond(`"${m[0]}" (${op.hand})`);
  if (
    (m = c.match(
      /(?:there are|you have) (\d+) or more (?:cards )?(?:in your GY|cards in your GY)/i,
    )) &&
    me.grave < +m[1]
  )
    cond(`"${m[0]}" (${me.grave})`);
  if (/if there are no cards in your GY/i.test(c) && me.grave)
    cond('"no cards in your GY"');
  if (/if you have no cards in your hand/i.test(c) && me.hand > fromHand)
    cond('"no cards in your hand"');
}

// An effect that was never used, though it is one the owner would use.
const USABLE =
  /You can|:|;|^(?:Destroy|Special Summon|Draw|Inflict|Target|Banish|Add|Gain|Send|Return|Pay|Discard|Tribute|Negate|Change|Each|Your opponent|Toss|Roll)/;

/** The report of a set of played cards (engine.mjs rows). */
export function audit(rows) {
  const fails = [],
    never = [];
  for (const row of rows) {
    const cardFails = row.flags.map((f) => ({ ...f }));
    row.effects.forEach((e, i) => {
      if (!e.acts.length) {
        if (e.kind !== "continuous" && e.kind !== "rule" && USABLE.test(e.text))
          never.push({ id: row.id, name: row.name, eff: i, text: e.text });
        return;
      }
      for (const f of checkEffect(e.text, e.acts, { cardId: row.id }))
        cardFails.push({ eff: i, ...f });
    });
    for (const f of cardFails)
      fails.push({
        id: row.id,
        name: row.name,
        ...f,
        text: f.eff >= 0 ? row.effects[f.eff]?.text : row.desc,
      });
  }
  const kinds = {};
  for (const f of fails) kinds[f.kind] = (kinds[f.kind] || 0) + 1;
  const failed = new Set(fails.map((f) => f.id));
  return {
    cards: rows.length,
    passed: rows.length - failed.size,
    failedCards: failed.size,
    kinds,
    fails,
    never,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const at = args.indexOf("--report");
  const files = args.filter(
    (arg, i) => !arg.startsWith("--") && args[i - 1] !== "--report",
  );
  const rows = files.flatMap(
    (file) => JSON.parse(fs.readFileSync(file, "utf8")).rows,
  );
  const report = audit(rows);
  if (!args.includes("--quiet"))
    for (const f of report.fails)
      console.log(`FAIL ${f.id} ${f.name} | ${f.kind}: ${f.detail}`);
  if (at >= 0) fs.writeFileSync(args[at + 1], JSON.stringify(report, null, 1));
  console.log(
    `${report.cards} cards with effects: ${report.passed} match their text, ${report.failedCards} do not (${
      Object.entries(report.kinds)
        .map(([k, v]) => `${k} ${v}`)
        .join(", ") || "none"
    }); ${report.never.length} effects never activated`,
  );
  process.exit(report.failedCards ? 1 : 0);
}
