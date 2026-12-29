// The hand card whose action menu is open rises out of the row, above the field; the other hand cards dim (user,
// 2026-12-25, UI idea 34.3). mobile.js raises it with the menu and lowers it when the menu closes; the look is in
// _12-inspection.scss.

// How far a card rises, as a share of its height.
const RAISE_SHARE = 0.16;

/** Raises a hand card. Returns how far it rises in px (0 for any other card), so the menu can open above it. */
export function raiseHandCard(card) {
  lowerHandCard();
  const hand = card?.matches?.(".hand > [data-hand]") && card.parentElement;
  // A card dragged onto the field left only its outline in the hand: that stays where it is.
  if (!hand || card.classList.contains("hand-drag-source")) return 0;
  const height = Math.round(card.offsetHeight * RAISE_SHARE);
  card.style.setProperty("--hand-raise", `${height}px`);
  card.classList.add("hand-raised");
  hand.classList.add("has-raised");
  return height;
}

/** Puts the raised hand card back into the row. */
export function lowerHandCard() {
  const card = document.querySelector(".hand > .hand-raised");
  card?.classList.remove("hand-raised");
  card?.style.removeProperty("--hand-raise");
  document.querySelector(".hand.has-raised")?.classList.remove("has-raised");
}
