// View deck and View collection at the top right of a window that must stay open until a choice is made: the Relic
// Picker, the Card Picker, the Name Changer, the weighted relics and DNA Rewrite's Type choice (mobile.js).
//
// The cards show inside that window in place of the choice, and the same button (or Esc) goes back to it with
// everything as it was. Tapping a card opens its card window; Close there returns here.

const LABELS = { deck: "View deck", collection: "View collection" };

const peekButton = (kind, count) =>
  `<button type="button" data-choice-peek="${kind}" aria-expanded="false"><span>${LABELS[kind]}</span> <small>${count}</small></button>`;

// Shows one kind of cards in the window, or the choice again (kind null).
function show(head, kind) {
  const panel = head.nextElementSibling,
    modal = head.parentElement;
  if (!head.dataset.peeking) head.choiceScroll = modal.scrollTop;
  if (kind) head.dataset.peeking = kind;
  else delete head.dataset.peeking;
  for (const button of head.querySelectorAll("[data-choice-peek]")) {
    const open = button.dataset.choicePeek === kind;
    button.setAttribute("aria-expanded", String(open));
    button.querySelector("span").textContent = open
      ? "Back"
      : LABELS[button.dataset.choicePeek];
    button.querySelector("small").hidden = open;
  }
  panel.hidden = !kind;
  panel.innerHTML = kind ? head.drawCards(kind) : "";
  modal.scrollTop = kind ? 0 : head.choiceScroll;
}

// Adds the buttons to the open window. draw(kind) returns the cards' markup and runs only when they are asked for.
export function addChoicePeek(modal, run, draw, { collection = false } = {}) {
  const head = modal.querySelector(".modal-head"),
    deck = run?.selected?.length || 0,
    rest = (run?.pool?.length || 0) - deck;
  const buttons =
    (collection && rest > 0 ? peekButton("collection", rest) : "") +
    (deck ? peekButton("deck", deck) : "");
  if (!head || !buttons) return;
  head.insertAdjacentHTML(
    "beforeend",
    `<div class="choice-peek-buttons">${buttons}</div>`,
  );
  head.insertAdjacentHTML(
    "afterend",
    '<section class="choice-peek" hidden></section>',
  );
  head.drawCards = draw;
}

// Back from the cards to the choice. False when no cards were showing.
export function closeChoicePeek(modal) {
  const head = modal.querySelector(".modal-head[data-peeking]");
  if (!head) return false;
  show(head, null);
  return true;
}

document.addEventListener("click", (event) => {
  const button = event.target.closest?.("[data-choice-peek]");
  if (!button) return;
  const head = button.closest(".modal-head"),
    kind = button.dataset.choicePeek;
  show(head, head.dataset.peeking === kind ? null : kind);
});
