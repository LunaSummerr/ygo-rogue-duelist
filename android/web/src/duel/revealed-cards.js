// The window that shows cards revealed in a duel (user, 2026-12-25, UI idea 37.2): the card large with its text beside
// it, so nothing has to be opened to read it. Several cards stand in a row above; a tap on one shows it large, the
// first is shown at the start. mobile.js opens it (the "reveal" cue) and switches cards ("revealed-pick"); the look is
// in _12-inspection.scss.

// A small card of the row. ui is what mobile.js draws cards with: image(code), name(code) and details(code).
const smallCard = (code, chosen, ui) =>
  `<button class="revealed-pick" data-do="revealed-pick" data-card="${code}" aria-pressed="${chosen}" aria-label="${ui.name(code)}"><img src="${ui.image(code)}" alt="" loading="lazy" decoding="async"></button>`;
// The large card and its text; a tap on the picture opens the card's own window.
const largeCard = (code, ui) =>
  `<button class="revealed-picture" data-inspect="${code}" aria-label="${ui.name(code)}"><img src="${ui.image(code)}" alt=""></button><div class="revealed-text">${ui.details(code)}</div>`;

/** The window's content for the revealed card codes. */
export function revealedCardsMarkup(codes, ui) {
  const row =
    codes.length > 1
      ? `<div class="revealed-row">${codes.map((code, i) => smallCard(code, i === 0, ui)).join("")}</div>`
      : "";
  return `<div class="revealed-window">${row}<div class="revealed-large">${largeCard(codes[0], ui)}</div></div>`;
}

/** Shows the tapped small card large. */
export function pickRevealedCard(button, ui) {
  for (const other of button.parentElement.children)
    other.setAttribute("aria-pressed", String(other === button));
  const box = button
    .closest(".revealed-window")
    .querySelector(".revealed-large");
  box.innerHTML = largeCard(Number(button.dataset.card), ui);
  box.scrollTop = 0;
}
