// Millennium Puzzlebox (shadow relic, relics_dec26, 2026-12-26): from the moment it is taken until the end of the run,
// the CPU plays the player's campaign Duels. mobile.js asks cpuPlaysForYou before taking the player's answers and lets
// its partner timer (schedulePartner, as for a free Tag partner) answer them instead.
export const PUZZLEBOX = "cursed_millennium_puzzlebox";

/** True when the CPU plays this run's Duels for the player (owned Puzzlebox; not in a Tag, sandbox or tutorial duel). */
export function cpuPlaysForYou(run, { sandbox, tag, lesson } = {}) {
  if (!run || sandbox || tag || lesson || run.challenge_level === -1)
    return false;
  return (run.artifacts || []).includes(PUZZLEBOX);
}

/** True when the CPU, not the player, answers `pending`: every prompt of the player's seat, in either player's turn
 *  (relic stress sim 2026-12-26: the player still answered their own chain prompts in the opponent's turn). */
export function cpuAnswers(run, pending, context) {
  return pending?.player === 0 && cpuPlaysForYou(run, context);
}
