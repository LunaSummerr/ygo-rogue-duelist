// Tag trade screen search (TheLarvi, Discord Dec 25; user, 2026-12-27): tag-ui.js renderTrade shows the shared search
// button next to the filter tabs and keeps only the cards that match the search.
import { describe, expect, it } from "vitest";

const el = () => ({
  style: {},
  classList: { add() {}, remove() {}, toggle() {} },
  setAttribute() {},
  append() {},
  remove() {},
  addEventListener() {},
  querySelector: () => null,
  querySelectorAll: () => [],
});
globalThis.document ??= {
  documentElement: el(),
  body: el(),
  head: el(),
  createElement: el,
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
  removeEventListener() {},
};
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.localStorage ??= {
  getItem: () => null,
  setItem() {},
  removeItem() {},
};
globalThis.Audio ??= class {
  play() {
    return Promise.resolve();
  }
  load() {}
  addEventListener() {}
};
const { TagUI } = await import("../../android/web/src/multiplayer/tag-ui.js");
const { searches } = await import("../../android/web/src/cards/card-search.js");

const MONSTER = 1;
const SPELL = 2;
const cards = {
  10: { id: 10, name: "Dark Magician", desc: "", data: { type: MONSTER } },
  20: {
    id: 20,
    name: "Dark Hole",
    desc: "Destroy all monsters.",
    data: { type: SPELL },
  },
  30: { id: 30, name: "Kuriboh", desc: "", data: { type: MONSTER } },
};

// A TagUI with only what renderTrade reads; root.innerHTML holds the drawn screen.
function tradeScreen() {
  const ui = Object.create(TagUI.prototype);
  Object.assign(ui, {
    root: { innerHTML: "", querySelector: () => null },
    session: { connected: true },
    view: {
      seat: 0,
      paused: false,
      run: { pool: [10, 20, 30], selected: [] },
      trade: {
        id: "t1",
        status: "picking",
        sent: [false, false],
        ack: [false, false],
        selected: [],
        requested: [],
      },
    },
    cardById: (id) => cards[id],
    image: (id) => `card-${id}.jpg`,
    header: (body) => body,
  });
  return ui;
}

const shown = (html) =>
  [...html.matchAll(/data-tag="trade-card" data-id="(\d+)"/g)].map(
    (m) => +m[1],
  );

describe("Tag trade search", () => {
  it("shows the search button beside the filter tabs", () => {
    const ui = tradeScreen();
    ui.renderTrade();
    expect(ui.root.innerHTML).toContain('data-effect-search="tag-trade"');
    expect(shown(ui.root.innerHTML)).toEqual([10, 20, 30]);
  });

  it("keeps only the cards that match, together with the filter tabs", () => {
    const ui = tradeScreen();
    ui.renderTrade();
    searches["tag-trade"] = { q: "dark", effects: [] };
    ui.renderTrade();
    expect(shown(ui.root.innerHTML)).toEqual([10, 20]);
    ui.tradeFilter = "Monster";
    ui.renderTrade();
    expect(shown(ui.root.innerHTML)).toEqual([10]);
  });

  it("starts each new trade without a search", () => {
    const ui = tradeScreen();
    searches["tag-trade"] = { q: "kuriboh", effects: [] };
    ui.renderTrade();
    expect(shown(ui.root.innerHTML)).toEqual([10, 20, 30]);
    expect(searches["tag-trade"]).toBeUndefined();
  });
});
