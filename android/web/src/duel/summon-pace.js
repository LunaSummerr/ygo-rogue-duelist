// How long a summon holds the duel when one effect summons several monsters (Scapegoat's Tokens, Cyber Jar). They still
// land one after another, but each one that has another behind it takes only GROUP_SHARE of the usual time (user,
// 2026-12-28); the last lands at the normal pace. Used by mobile.js (playDuelCue).
import { L, M } from "../engine/engine.js";

export const GROUP_SHARE = 0.35;

const isSpecialSummon = (cue) =>
  cue?.kind === "summon" && cue.method === "special";
// A card's flight onto the Monster Zone, which comes before its summon.
const isFlightToField = (cue) =>
  cue?.kind === "move" &&
  cue.to?.location === L.MZONE &&
  cue.from?.location !== L.MZONE;
// The zone and position questions an effect asks for its next monster: that summon is not among the cues yet.
const asksForNextMonster = (pending) =>
  pending?.type === M.SELECT_PLACE || pending?.type === M.SELECT_POSITION;

// The share of its usual time a cue takes: GROUP_SHARE for a Special Summon (or the flight before it) that another
// Special Summon follows at once, else 1. `next` is the cues still to play, `pending` the question the duel waits on.
// Anything between two summons (a new chain link, an attack) ends the group, so separate effects keep their pace.
export function summonShare(cue, next = [], pending = null) {
  if (!isSpecialSummon(cue) && !isFlightToField(cue)) return 1;
  // A flight's own summon still has to land, so one more has to follow it.
  let summonsNeeded = isSpecialSummon(cue) ? 1 : 2;
  for (const following of next) {
    if (isSpecialSummon(following)) summonsNeeded--;
    else if (!isFlightToField(following)) return 1;
    if (!summonsNeeded) return GROUP_SHARE;
  }
  return summonsNeeded === 1 && asksForNextMonster(pending) ? GROUP_SHARE : 1;
}
