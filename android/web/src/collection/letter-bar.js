// The A-Z strip at the right edge of Collection › Cards (user, 2026-12-25: "a letter bar to jump"). Tap a letter, or
// slide a finger along the strip and let go: the letter under it shows large beside the strip. The letters are one stop
// for the Tab key, and the arrow keys move between them.

// Two columns of letters on low screens (phones held sideways), see .letter-bar in _26-shared-look.scss.
const LOW_SCREEN_COLUMNS = 2;
// A strip with a single letter has nowhere to jump to.
const FEWEST_LETTERS = 2;

// Markup of the strip; empty when the list has too few letters.
export const letterBar = (letters) =>
  letters.length < FEWEST_LETTERS
    ? ""
    : `<nav class="letter-bar" aria-label="Jump to a letter" style="--letters:${letters.length};--letters-low:${Math.ceil(letters.length / LOW_SCREEN_COLUMNS)}"><div data-no-i18n>${letters
        .map(
          (letter, index) =>
            `<button type="button" data-letter="${letter}" tabindex="${index ? -1 : 0}">${letter}</button>`,
        )
        .join(
          "",
        )}</div><b class="letter-bubble" data-no-i18n aria-hidden="true" hidden></b></nav>`;

const buttons = (bar) => [...bar.querySelectorAll("[data-letter]")];

// Highlights the letter whose cards are on show (none when the list is not in name order).
export function markLetter(bar, letter) {
  if (!bar) return;
  for (const button of buttons(bar)) {
    const current = button.dataset.letter === letter;
    button.classList.toggle("active", current);
    if (current) {
      button.setAttribute("aria-current", "true");
      for (const other of buttons(bar)) other.tabIndex = -1;
      button.tabIndex = 0;
    } else button.removeAttribute("aria-current");
  }
}

// Starts a strip that was just drawn. pick(letter) runs once per tap, slide or key press.
export function watchLetterBar(bar, pick) {
  if (!bar) return;
  const bubble = bar.querySelector(".letter-bubble");
  let places = null,
    under = null;
  // Where every letter sits, read once when the finger comes down: moving it needs no layout.
  const letterAt = ({ clientX, clientY }) => {
    const distance = ({ box }) =>
      Math.hypot(
        Math.max(box.left - clientX, 0, clientX - box.right),
        Math.max(box.top - clientY, 0, clientY - box.bottom),
      );
    return places.reduce((best, place) =>
      distance(place) < distance(best) ? place : best,
    ).letter;
  };
  const show = (letter) => {
    under = letter;
    bubble.textContent = letter;
    bubble.hidden = false;
  };
  const end = () => {
    places = under = null;
    bubble.hidden = true;
  };
  bar.onpointerdown = (event) => {
    if (event.button) return;
    places = buttons(bar).map((button) => ({
      letter: button.dataset.letter,
      box: button.getBoundingClientRect(),
    }));
    bar.setPointerCapture?.(event.pointerId);
    show(letterAt(event));
  };
  bar.onpointermove = (event) => {
    if (places) show(letterAt(event));
  };
  bar.onpointerup = () => {
    const letter = under;
    end();
    if (letter) pick(letter);
  };
  bar.onpointercancel = end;
  bar.onclick = (event) => {
    // A pointer already picked its letter; a click without one comes from the keyboard or a controller.
    const letter = event.target.closest("[data-letter]")?.dataset.letter;
    if (letter && !event.detail) pick(letter);
  };
  bar.onkeydown = (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
      event.key
    ];
    if (!step) return;
    const all = buttons(bar),
      next = all[all.indexOf(document.activeElement) + step];
    event.preventDefault();
    event.stopPropagation();
    next?.focus({ preventScroll: true });
  };
}
