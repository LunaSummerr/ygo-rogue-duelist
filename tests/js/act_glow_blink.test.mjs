// Activation glow blink (perf, smoke test 2026-12-25): one "act-dim" class on <html> switched once per state replaces
// a box-shadow animation that restyled every glowing element on every frame. It runs only while a duel, an Ultra shop
// product or a spinning reward slot is on screen, and stays still under Reduce Motion.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const classes = new Set();
let duelOnScreen = true;
let reducedMotion = false;
globalThis.matchMedia = () => ({ matches: reducedMotion });
// The few document parts act-glow-blink.js reads.
globalThis.document = {
  hidden: false,
  documentElement: {
    classList: {
      contains: (name) => classes.has(name),
      remove: (name) => classes.delete(name),
      toggle: (name) =>
        classes.has(name) ? classes.delete(name) : classes.add(name),
    },
  },
  querySelector: (selector) =>
    selector.split(", ").includes(".duel") && duelOnScreen ? {} : null,
};
const { wakeActGlowBlink } =
  await import("../../android/web/src/duel/act-glow-blink.js");

describe("activation glow blink", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    classes.clear();
    duelOnScreen = true;
    globalThis.presentationScale = 1.2;
  });
  afterEach(() => {
    duelOnScreen = false;
    vi.advanceTimersByTime(5000);
    vi.useRealTimers();
  });

  it("swaps the state every second times the presentation scale", () => {
    wakeActGlowBlink();
    vi.advanceTimersByTime(1199);
    expect(classes.has("act-dim")).toBe(false);
    vi.advanceTimersByTime(1);
    expect(classes.has("act-dim")).toBe(true);
    vi.advanceTimersByTime(1200);
    expect(classes.has("act-dim")).toBe(false);
  });

  it("starts one timer however often a duel renders", () => {
    for (let i = 0; i < 5; i++) wakeActGlowBlink();
    expect(vi.getTimerCount()).toBe(1);
  });

  it("stops and clears the class once no duel is on screen", () => {
    wakeActGlowBlink();
    vi.advanceTimersByTime(1200);
    expect(classes.has("act-dim")).toBe(true);
    duelOnScreen = false;
    vi.advanceTimersByTime(1200);
    expect(classes.has("act-dim")).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not switch while the page is hidden", () => {
    document.hidden = true;
    wakeActGlowBlink();
    vi.advanceTimersByTime(3600);
    expect(classes.has("act-dim")).toBe(false);
    document.hidden = false;
  });

  it("stays in the strong state under Reduce Motion", () => {
    reducedMotion = true;
    wakeActGlowBlink();
    vi.advanceTimersByTime(3600);
    expect(classes.has("act-dim")).toBe(false);
    reducedMotion = false;
  });
});
