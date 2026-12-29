// Settings › Gameplay › Legacy Chain Sometimes (user, 2026-12-27): "Chain sometimes" as it was up to 0.2.69, before every
// card got its own moments (chain-moments.js). These are the rules it had for cards by name; the wording rules in
// duel-presentation.js answer for the rest, as they did then. Kept as it was: change chain-moments.js instead.
import { OcgHintTiming as Timing } from "../../vendor/package/dist/index.js";
const ANY_SUMMON = Timing.SUMMON | Timing.SPSUMMON | Timing.FLIPSUMMON;
const PHASE_MAIN1 = 4;
// Phase bits 0x08-0x80: the Battle Phase's steps, from its start to its end.
const BATTLE_PHASE_STEPS = 0xf8;
// Only listed right after their event, and no wording rule matched them (Discord, Nov 3 to Dec 11).
const ALWAYS_ASK = new Set([
  "Pinch Hopper",
  "Hannibal Necromancer",
  "Dark Scorpion - Cliff",
  "Hydrogeddon",
  "Spell Shield Type-8",
  "Michizure",
  "Numinous Healer",
  "Drop Off",
  "Attack and Receive",
  "Appropriate",
]);
// Traps that equip themselves to a monster: your own Summons and effects are no reason to ask (Dec 25).
const EQUIP_TRAPS = new Set([
  "Blast with Chain",
  "Kunai with Chain",
  "Metalmorph",
  "Plant Food Chain",
]);
// Answer a Summon, an attack or a chain (Discord, Oct 29 and Nov 29).
const EVENT_ONLY = new Set(["Kunai with Chain", "De-Fusion"]);
// Only matter once an attack is declared (Discord, Nov 3).
const ATTACK_ONLY = new Set(["Fairy Box", "Half or Nothing"]);
// Matter around a battle, or in answer to a chain (Discord, Nov 11 to Nov 29).
const BATTLE_BOOSTS = new Set([
  "Limiter Removal",
  "Juragedo",
  "Blast with Chain",
  "Plant Food Chain",
]);
// Stop attacks, so they also ask at the end of the opponent's Main Phase 1 (user, Nov 25).
const BEFORE_ATTACKS = new Set(["Threatening Roar", "Shadow Spell"]);

// True when the window answers only your own moves, outside the Battle Phase, and none of them targets the Set card.
function onlyOwnMove(prompt, choice, activeChain, context) {
  if (
    context.turnPlayer !== prompt.player ||
    Number(context.phase || 0) & BATTLE_PHASE_STEPS
  )
    return false;
  const isChoice = (target) =>
    target.controller === prompt.player &&
    target.location === choice.location &&
    target.sequence === choice.sequence;
  return activeChain.every(
    (link) =>
      (link.controller ?? link.player) === prompt.player &&
      !link.targets?.some(isChoice),
  );
}
// Did the old rules ask about this card by its name? true or false; null for a card they had no rule for.
export function legacyCardAnswer(prompt, activeChain, context) {
  const choice = prompt.selects[0],
    name = context.card?.(choice.code)?.name,
    timing =
      Number(prompt.hint_timing || 0) | Number(prompt.hint_timing_other || 0),
    chained = activeChain.length > 0,
    theirTurn =
      context.turnPlayer !== undefined && context.turnPlayer !== prompt.player;
  if (
    EQUIP_TRAPS.has(name) &&
    onlyOwnMove(prompt, choice, activeChain, context)
  )
    return false;
  if (ALWAYS_ASK.has(name)) return true;
  if (EVENT_ONLY.has(name))
    return !!(timing & (ANY_SUMMON | Timing.ATTACK)) || chained;
  if (ATTACK_ONLY.has(name)) return !!(timing & Timing.ATTACK);
  if (BATTLE_BOOSTS.has(name))
    return !!(timing & (Timing.ATTACK | Timing.DAMAGE_STEP)) || chained;
  // Only during the opponent's Battle Phase (user, Nov 4).
  if (name === "A Feint Plan")
    return theirTurn && !!(Number(context.phase || 0) & BATTLE_PHASE_STEPS);
  if (
    BEFORE_ATTACKS.has(name) &&
    theirTurn &&
    context.phase === PHASE_MAIN1 &&
    context.attackers !== 0 &&
    timing & Timing.MAIN_END
  )
    return true;
  return null;
}
