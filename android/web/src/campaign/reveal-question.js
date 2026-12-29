// An unknown opponent's tile asks on itself before a reveal is paid: "Reveal for 10 coins?" with a tick and a cross
// (user, 2026-12-25, UI ideas 21; a window over the whole screen asked before). encounter-reveal.js draws the tile,
// mobile.js and tag-ui.js open the question and pay for the tick.

// A double tap on the tile lands on the tick that just appeared under the finger; it must not spend anything.
const DOUBLE_TAP_MS = 350;
// The open question: { opponent, redraw(opponent), askedAt }, or null.
let question = null;

// True while this opponent's tile asks.
export const asksReveal = (opponent) => question?.opponent === opponent;

// The question in full, so it is one text for the translations.
const questionText = ({ amount, unit }) =>
  amount === 0 ? "Reveal for free?" : `Reveal for ${amount} ${unit}?`;

// What stands on the tile while it asks. `attrs` make a button reveal this opponent; `cost` comes from revealCost.
export const revealQuestionMarkup = (cost, attrs, disabled) =>
  `<p>${questionText(cost)}</p><div class="reveal-answers"><button type="button" class="main-action reveal-yes" ${attrs} data-confirmed="1" ${disabled ? "disabled" : ""} aria-label="Reveal">✓</button><button type="button" class="reveal-no" aria-label="Cancel">✕</button></div>`;

// The tile of one opponent on the page.
const tileOf = (opponent) =>
  document.querySelector(`[data-encounter="${opponent}"] .encounter-hero`);

// True while a question is on the screen; one left behind on another screen (a hotkey changed it) does not count.
export const revealAsked = () => !!question && !!tileOf(question.opponent);

// Draws one tile again from fresh markup; nothing happens when the screen was left.
export function redrawTile(opponent, markup) {
  const tile = tileOf(opponent);
  if (tile) tile.outerHTML = markup;
}

// Any press outside the tile, and the cross on it, takes the question back. The press itself still does what it does.
function onPress(event) {
  const tile = question && tileOf(question.opponent);
  if (tile?.contains(event.target) && !event.target.closest(".reveal-no"))
    return;
  closeRevealQuestion({ refocus: !!tile?.contains(event.target) });
}

// Turns the opponent's tile into the question. `redraw` draws that tile again.
export function askReveal(opponent, redraw) {
  closeRevealQuestion();
  question = { opponent, redraw, askedAt: performance.now() };
  redraw(opponent);
  // On the window, before the page's own handlers: Tag Duels stops the clicks it answers.
  window.addEventListener("click", onPress, true);
  tileOf(opponent)
    ?.querySelector(".reveal-yes")
    ?.focus({ preventScroll: true });
}

// Takes the question back; returns false when none was on the screen. `refocus` puts the selection back on the tile, for
// the keyboard and controllers.
export function closeRevealQuestion({ refocus = false } = {}) {
  if (!question) return false;
  const { opponent, redraw } = question,
    onScreen = revealAsked();
  question = null;
  window.removeEventListener("click", onPress, true);
  redraw(opponent);
  if (refocus) tileOf(opponent)?.focus({ preventScroll: true });
  return onScreen;
}

// The tick was pressed: true closes the question so the reveal can run, false for the second half of a double tap.
export function acceptReveal() {
  if (question && performance.now() - question.askedAt < DOUBLE_TAP_MS)
    return false;
  closeRevealQuestion();
  return true;
}
