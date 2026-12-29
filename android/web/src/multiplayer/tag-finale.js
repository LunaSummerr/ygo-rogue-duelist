// The optional final duel between the two Tag players: which of its steps a room view is in, and its deck step.
// The host's Python (game/run/tag_campaign.py) owns the steps: available, choosing, resolving, drafting, decks, playing,
// finished or skipped. "decks" (Kietkat on itch.io, user 2026-12-25) lets both players change their deck once they know
// which relics the duel uses; once one of them is ready, the other has READY_SECONDS left (FinaleClock). Used by tag-ui.js and mobile.js. No imports, so the tests can use it alone.

// Steps between "both want to duel" and the duel itself.
const SETUP_STEPS = ["choosing", "resolving", "drafting", "decks"];
// The relic rule's line on the deck step, by finale mode.
const MODE_LINES = {
  none: "No relics in this duel.",
  draft: "Each player uses the relics they drafted.",
  all: "Both players use every relic of the team.",
};

// Time the second player has left once the first one is ready (user, 2026-12-25).
export const READY_SECONDS = 60;
// The host answers for a partner whose own game did not send its deck this long after the time ran out.
const HOST_GRACE_SECONDS = 5;

const finaleStatus = (view) =>
  view?.phase === "complete" ? view.finale?.status : undefined;
export const finaleInSetup = (view) => SETUP_STEPS.includes(finaleStatus(view));
export const finaleDecksOpen = (view) => finaleStatus(view) === "decks";
// Whether this player's Tag deck can be changed now (a locked-in deck unlocks first, see deckLocked).
export const tagDeckEditable = (view) =>
  ["draft", "shop"].includes(view?.phase) || finaleDecksOpen(view);
// Whether this player has locked in their deck: with an opponent, or for the final duel.
export const deckLocked = (view) =>
  !!(view?.phase === "draft"
    ? view.ready?.[view.seat]
    : finaleDecksOpen(view) && view.finale.ready?.[view.seat]);
// The time left to get ready. Each device counts by itself from the moment it sees one player ready; a lost connection or
// a cancelled Ready stops the clock, and it starts again from the full time.
//   show(seconds)   draws the time left, once a second
//   timeUp()        this player's own time ran out: sends their deck
//   partnerLate()   host only: the partner's game did not send its deck
// The last two are called every second until the duel starts, so a request that failed is sent again.
export class FinaleClock {
  constructor({ show, timeUp, partnerLate }) {
    Object.assign(this, { show, timeUp, partnerLate });
  }
  // Seconds left, or null while the clock does not run.
  get left() {
    return this.timer
      ? Math.max(0, Math.ceil((this.deadline - Date.now()) / 1000))
      : null;
  }
  // Called with every new view and connection change.
  update(view, connected) {
    const ready = view?.finale?.ready || [],
      runs = connected && finaleDecksOpen(view) && !!ready[0] !== !!ready[1];
    if (!runs) return this.stop();
    const late = ready[0] ? 1 : 0;
    this.seat = view.seat;
    if (this.timer && this.late === late) return;
    this.stop();
    this.late = late;
    this.deadline = Date.now() + READY_SECONDS * 1000;
    this.timer = setInterval(() => this.tick(), 1000);
  }
  tick() {
    this.show(this.left);
    const over = (Date.now() - this.deadline) / 1000;
    if (over < 0) return;
    if (this.late === this.seat) this.timeUp();
    else if (this.seat === 0 && over >= HOST_GRACE_SECONDS) this.partnerLate();
  }
  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }
}
export const clockText = (seconds) => `The duel starts in ${seconds} s.`;
// The time left; empty while the clock does not run. FinaleClock's show() refreshes it.
export const clockMarkup = (seconds) =>
  `<strong data-finale-clock role="timer">${seconds === null ? "" : clockText(seconds)}</strong>`;

// Where a room's unsent deck edits are kept on this device; a new pool or duel starts with a new key.
export const deckDraftKey = (view, code) =>
  [
    finaleDecksOpen(view) ? "tag-final-draft" : "tag-draft",
    code,
    view.seat,
    ...(finaleDecksOpen(view) ? [view.loop || 0] : []),
    view.run.round,
    JSON.stringify(view.run.pool),
  ].join(":");

// The deck step's body. deck: {count, minimum, legal, fixed}; button(text, action, attributes) draws a Tag button;
// seconds: FinaleClock.left.
export function finaleDecksMarkup(
  view,
  deck,
  { button, disabled, seconds = null },
) {
  const ready = deckLocked(view),
    partnerReady = !!view.finale.ready?.[1 - view.seat];
  const state = ready
    ? "You are ready. Waiting for your opponent…"
    : partnerReady
      ? "Your opponent is ready."
      : "The duel starts when both players are ready.";
  const readyButton = button(
    ready ? "Cancel readiness" : "Ready to duel",
    ready ? "finale-unready" : "finale-ready",
    `class="primary" ${disabled || (!ready && !deck.legal) ? "disabled" : ""}`,
  );
  return `<h1>Prepare your deck</h1><p>${MODE_LINES[view.finale.mode] || ""}</p><p>8,000 LP each</p><div class="tag-finale-offer"><p>Main Deck: <strong>${deck.count}/${deck.minimum}+</strong></p><p role="status">${state}</p>${clockMarkup(seconds)}<div>${button(deck.fixed ? "View deck" : "Edit deck", "deck")}${readyButton}</div></div>`;
}
