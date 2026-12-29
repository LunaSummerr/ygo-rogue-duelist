// The blink of the activation glow (perf, smoke test 2026-12-25). Zones, hand cards and the chain orb that can be
// used now glow (styles/mobile/_44-draft-host.scss) and the glow swaps between a strong and a softer state. That
// was a box-shadow CSS animation: box-shadow cannot run on the compositor, so the browser restyled every glowing
// element on every animation frame (about 80 times a second) to show two states, about 650 ms/s of main thread at
// 4x CPU throttling with five glowing zones. Now one class on <html>, "act-dim", is switched once per state, which
// restyles only the glowing elements, once. The look is the same: the old animation (1 s, steps(2), alternate,
// slowed by animation-speed.js) also showed each state for one second times presentationScale.
// The same switch drives the other looping glows (pending input 2026-12-27, item 52): the tutorial's card glow, the
// deck pile warning and the low-LP heartbeat in a duel, the shop's Ultra products and a spinning reward slot.
// renderDuel() and renderShop() in mobile.js and reward-slots.js call wakeActGlowBlink(); the timer stops by itself
// once none of those is on screen.
const DIM_CLASS = "act-dim";
const STATE_MS = 1000;
// What keeps the timer running: a duel, a shop with an Ultra product, a spinning reward slot.
const BLINK_SCOPE = ".duel, .shop-ultra, .reward-slot.spinning";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
let timer = 0;

// One state change; stops when nothing that blinks is left on screen. A hidden page is skipped (nothing is drawn).
function tick() {
  const root = document.documentElement;
  if (!document.querySelector(BLINK_SCOPE)) {
    clearInterval(timer);
    timer = 0;
    root.classList.remove(DIM_CLASS);
    return;
  }
  // Reduce Motion (display-options.js answers this query for the game's own setting too) keeps every glow still.
  if (globalThis.matchMedia?.(REDUCED_MOTION).matches)
    root.classList.remove(DIM_CLASS);
  else if (!document.hidden) root.classList.toggle(DIM_CLASS);
}

// Starts the blink if it is not running. Cheap to call on every render.
export function wakeActGlowBlink() {
  if (timer) return;
  timer = setInterval(
    tick,
    STATE_MS * (Number(globalThis.presentationScale) || 1),
  );
}
