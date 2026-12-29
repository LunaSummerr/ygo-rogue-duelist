// UI ideas 31 (user, 2026-12-25): one card before a duel instead of a loading screen and a card. A new duel's opponent
// comes in only once the duel is set up, the card stays its time, and a duel that cannot start takes it away.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins for the page: a card remembers its markup and hands out the few parts the module asks for.
const part = () => ({ style: {}, animate: () => ({}) });
function element() {
  const team = () => ({ hidden: true, points: { textContent: "" } });
  const sides = [team(), team()].map((side) => ({
    ...side,
    querySelector: () => side.points,
    points: side.points,
  }));
  const parts = { ".versus-player": part(), ".versus-opponent": part() };
  return {
    style: {},
    classList: { add() {}, toggle() {}, remove() {} },
    isConnected: false,
    sides,
    setAttribute() {},
    append() {},
    querySelector: (selector) => parts[selector],
    querySelectorAll: () => sides,
    animate: () => ({ finished: Promise.resolve() }),
    remove() {
      this.isConnected = false;
    },
  };
}
let cards = [];
globalThis.document = {
  hidden: false,
  documentElement: element(),
  body: {
    append(card) {
      card.isConnected = true;
      cards.push(card);
    },
  },
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
  createElement: element,
};
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.localStorage ??= {
  getItem: () => null,
  setItem() {},
  removeItem() {},
};

const { duelCardMarkup, openDuelCard } =
  await import("../../android/web/src/campaign/duel-loading.js");

const players = [{ name: "Yami Yugi", sprite: "dm01.png" }],
  opponents = [{ name: "Tom & Jerry", sprite: "dm02.png", collector: true }];
const open = (options) =>
  openDuelCard({ players, opponents, tip: false, reduced: false, ...options });
const opponentHidden = () =>
  cards.at(-1).querySelector(".versus-opponent").style.visibility === "hidden";
// Runs the clock, then says whether `promise` is through.
async function doneAfter(promise, ms) {
  let done = false;
  void promise.then(() => (done = true));
  await vi.advanceTimersByTimeAsync(ms);
  return done;
}

describe("the card before a duel", () => {
  beforeEach(() => {
    cards = [];
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("names both sides, the duel and the collector", () => {
    const markup = duelCardMarkup({ players, opponents, label: "Duel 7 / 9" });
    expect(markup).toContain("Yami Yugi");
    expect(markup).toContain("Tom &amp; Jerry");
    expect(markup).toContain("<p>Duel 7 / 9</p>");
    expect(markup.match(/uc-opponent-tag/g)).toHaveLength(1);
    expect(duelCardMarkup({ players, opponents })).not.toContain("<p>");
  });

  it("keeps a new duel's opponent hidden until the duel is set up", async () => {
    const sound = vi.fn(),
      card = open({ entrance: true, sound });
    await vi.advanceTimersByTimeAsync(5000);
    expect(opponentHidden()).toBe(true);
    expect(await doneAfter(card.entered(), 100)).toBe(false);
    card.showLP([6200, 8000]);
    await vi.advanceTimersByTimeAsync(10);
    expect(opponentHidden()).toBe(false);
    expect(sound).toHaveBeenLastCalledWith("specialsummon", 0.3);
    expect(cards[0].sides.map((side) => side.points.textContent)).toEqual([
      (6200).toLocaleString(),
      (8000).toLocaleString(),
    ]);
    // Late as they are, the opponent is still seen for a while.
    expect(await doneAfter(card.ready(), 1000)).toBe(false);
    expect(await doneAfter(card.ready(), 600)).toBe(true);
  });

  it("stays its full time when everything is loaded at once", async () => {
    const card = open({ entrance: true, lp: [8000, 8000] });
    expect(await doneAfter(card.ready(), 2300)).toBe(false);
    expect(await doneAfter(card.ready(), 300)).toBe(true);
  });

  it("does not hold up a resumed duel, and stops waiting when the player left", async () => {
    expect(await doneAfter(open({ lp: [100, 200] }).ready(), 0)).toBe(true);
    expect(opponentHidden()).toBe(false);
    let here = true;
    const card = open({ entrance: true, active: () => here });
    expect(await doneAfter(card.ready(), 100)).toBe(false);
    here = false;
    expect(await doneAfter(card.ready(), 100)).toBe(true);
  });

  it("is one card at a time, and goes away", async () => {
    open({ entrance: true });
    const card = open();
    expect(cards.map((shown) => shown.isConnected)).toEqual([false, true]);
    await card.close();
    expect(cards[1].isConnected).toBe(false);
    card.remove();
  });
});
