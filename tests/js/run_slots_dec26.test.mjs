// The solo save slots as wide rows (user, 2026-12-25, UI ideas 7.1) and level badges in their own colours (UI ideas 11).
import { describe, expect, it } from "vitest";
import { levelBadge } from "../../android/web/src/campaign/challenge-level.js";

// The motion helpers behind run-slots.js touch the page when loaded; stand-ins are enough here.
globalThis.document ??= {
  documentElement: { classList: { toggle() {}, add() {}, remove() {} } },
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
};
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.localStorage ??= {
  getItem: () => null,
  setItem() {},
  removeItem() {},
};
const { runSlotsMarkup } =
  await import("../../android/web/src/campaign/run-slots.js");

const content = {
  characters: [{ name: "Yami Yugi", sprite: "characters/yugi.png" }],
};
const run = {
  character: 0,
  round: 5,
  loop: 2,
  stage: "shop",
  lp: 6200,
  gold: 1186,
  challenge_level: 3,
  last_played_at: 1798241320,
};
const slots = [
  { slot: 1, run, occupied: true },
  { slot: 2, run: null, occupied: false },
  { slot: 3, run: { ...run, character: 99, easy: true }, occupied: true },
];
// One row's markup by slot number.
const row = (markup, slot) =>
  markup.split("<button").find((part) => part.includes(`data-slot="${slot}"`));

describe("save slot rows", () => {
  it("shows how far a saved run is", () => {
    const first = row(runSlotsMarkup(slots, { content }), 1);
    expect(first).toContain("Yami Yugi");
    expect(first).toContain("Loop 3 · Duel 6/9");
    expect(first).toContain("run-strip");
    expect(first).toMatch(/6.200 LP · 1.186 coins/);
    expect(first).toContain('data-challenge-level="3"');
    expect(first).toContain('data-do="load-slot"');
    expect(first).toContain("Resume");
  });

  it("keeps empty slots closed when resuming and open for a new run", () => {
    const resume = row(runSlotsMarkup(slots, { content }), 2),
      start = row(runSlotsMarkup(slots, { content, newRun: true }), 2);
    expect(resume).toContain("disabled");
    expect(resume).not.toContain("slot-action");
    expect(start).not.toContain("disabled");
    expect(start).toContain('data-do="new-slot"');
    expect(start).toContain("Start here");
  });

  it("warns that a new run replaces a saved one", () => {
    const first = row(runSlotsMarkup(slots, { content, newRun: true }), 1);
    expect(first).toContain("Replace this run");
    expect(first).toContain('data-do="new-slot"');
  });

  it("draws a run whose duelist is gone (a removed mod), and an Easy run", () => {
    const third = row(runSlotsMarkup(slots, { content }), 3);
    expect(third).toContain("Unknown duelist");
    expect(third).not.toContain("<img");
    expect(third).toContain("Easy");
    expect(third).not.toContain("data-challenge-level");
  });

  it("uses a mod timeline's own length", () => {
    const journey = {
      duels: [{ boss: false }, { boss: true }, { boss: true }],
    };
    const modded = { ...run, round: 1, length: 3, journey };
    const first = row(
      runSlotsMarkup([{ slot: 1, run: modded, occupied: true }], { content }),
      1,
    );
    expect(first).toContain("Duel 2/3");
    expect(first).toContain("1 / 3");
  });
});

describe("level badges", () => {
  it("always carry their level's colour", () => {
    expect(levelBadge(0)).toContain('data-challenge-level="0"');
    expect(levelBadge(-1)).toContain('data-challenge-level="-1"');
  });
  it("give levels a mod adds the top colour", () => {
    expect(levelBadge(9)).toContain('data-challenge-level="6"');
    expect(levelBadge(9)).toContain("<strong>9</strong>");
  });
});
