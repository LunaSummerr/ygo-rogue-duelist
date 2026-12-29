// UI ideas 21 (user, 2026-12-25): an unknown opponent's tile asks "Reveal for 10 coins?" on itself before anything is
// paid; the cross, a press elsewhere and Back take the question away, and a double tap pays nothing.
import { beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins for the parts of the page that encounter-reveal.js and the question touch.
const listeners = new Map();
// The opponent's tile; null once another screen is shown.
let tileElement;
globalThis.document = {
  documentElement: {
    classList: { toggle() {}, add() {}, remove() {} },
    style: {},
  },
  querySelector: () => tileElement,
  querySelectorAll: () => [],
  addEventListener() {},
  createElement: () => ({ style: {}, classList: { add() {} } }),
};
globalThis.window ??= globalThis;
globalThis.localStorage ??= {
  getItem: () => null,
  setItem() {},
  removeItem() {},
};
window.addEventListener = (type, handler) => listeners.set(type, handler);
window.removeEventListener = (type, handler) => {
  if (listeners.get(type) === handler) listeners.delete(type);
};

const { encounterPortrait } =
  await import("../../android/web/src/campaign/encounter-reveal.js");
const { acceptReveal, askReveal, closeRevealQuestion, revealAsked } =
  await import("../../android/web/src/campaign/reveal-question.js");

const OPPONENT = 5;
const content = { characters: [] };
const run = { round: 1, gold: 40, artifacts: [], revealed_opponents: [] };
const tile = (change = {}, options) =>
  encounterPortrait(content, { ...run, ...change }, OPPONENT, options);

describe("the question on an unknown opponent's tile", () => {
  const redraw = vi.fn();
  beforeEach(() => {
    tileElement = {
      contains: () => false,
      querySelector: () => null,
      focus() {},
    };
    closeRevealQuestion();
    redraw.mockClear();
    vi.useFakeTimers({ toFake: ["performance"] });
  });

  it("replaces the reveal button with a tick and a cross", () => {
    expect(tile()).toContain("encounter-reveal");
    askReveal(OPPONENT, redraw);
    const markup = tile();
    expect(markup).not.toContain("encounter-reveal");
    expect(markup).toMatch(/<p>Reveal for \d+ coins\?<\/p>/);
    expect(markup).toContain('data-do="reveal-opponent" data-opponent="5"');
    expect(markup).toContain('data-confirmed="1"');
    expect(markup).toContain('aria-label="Cancel"');
  });

  it("asks only on the tile that was tapped", () => {
    askReveal(OPPONENT + 1, redraw);
    expect(tile()).toContain("encounter-reveal");
  });

  it("speaks to Tag Duels' own handler there, and waits while the team cannot pay", () => {
    askReveal(OPPONENT, redraw);
    const markup = tile(
      { gold: 0 },
      { tag: true, revealAttr: "data-id", disabled: false },
    );
    expect(markup).toContain('data-tag="reveal-opponent" data-id="5"');
    expect(markup).toMatch(/reveal-yes"[^>]* disabled/);
  });

  it("goes away with a press elsewhere, once", () => {
    askReveal(OPPONENT, redraw);
    expect(revealAsked()).toBe(true);
    listeners.get("click")({ target: { closest: () => null } });
    expect(revealAsked()).toBe(false);
    expect(redraw).toHaveBeenCalledTimes(2);
    expect(listeners.has("click")).toBe(false);
    expect(closeRevealQuestion()).toBe(false);
  });

  it("does not use up a Back press on another screen", () => {
    askReveal(OPPONENT, redraw);
    tileElement = null;
    expect(revealAsked()).toBe(false);
    expect(closeRevealQuestion()).toBe(false);
  });

  it("does not take the second half of a double tap for a yes", () => {
    askReveal(OPPONENT, redraw);
    vi.advanceTimersByTime(200);
    expect(acceptReveal()).toBe(false);
    expect(revealAsked()).toBe(true);
    vi.advanceTimersByTime(200);
    expect(acceptReveal()).toBe(true);
    expect(revealAsked()).toBe(false);
  });
});
