// Disposable Cards (shadow relic, relics_dec26, 2026-12-26): the victory window lists the cards the Duel just took from
// the card pool (run.disposed_cards, written by relics_dec26.after_duel). mobile.js puts it above the coin total.

/** The "Removed from your card pool" line, or "" when this Duel removed nothing. */
export function disposedCardsNotice(run, { esc, cardName }) {
  const removed = run?.disposed_cards || [];
  if (!removed.length) return "";
  const names = removed.map((id) => cardName(id) || String(id)).join(", ");
  return `<p class="disposed-cards" role="status">${esc(`Removed from your card pool: ${names}`)}</p>`;
}
