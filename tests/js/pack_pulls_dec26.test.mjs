// Pack opening (2026-12-26): the pulled cards are drawn as large as the stage allows (src/packs/pull-layout.js).
import { describe, expect, it } from "vitest";
import { pullLayout } from "../../android/web/src/packs/pull-layout.js";

const DESKTOP = { width: 1248, height: 564, gap: 12, frame: 16, name: 22 };
const PHONE = { width: 400, height: 770, gap: 8, frame: 8, name: 22 };

// Height of all rows of a layout, to check that they fit the stage.
const usedHeight = (stage, { columns, cardWidth }) => {
  const rows = Math.ceil(stage.count / columns);
  const tile = (cardWidth * 86) / 59 + stage.frame + stage.name;
  return rows * tile + (rows - 1) * stage.gap;
};
const usedWidth = (stage, { columns, cardWidth }) =>
  columns * (cardWidth + stage.frame) + (columns - 1) * stage.gap;

describe("pulled cards fill the stage", () => {
  it.each([
    ["a desktop window", DESKTOP, 9, 5],
    ["an upright phone", PHONE, 9, 3],
    ["an upright phone, five cards", PHONE, 5, 2],
    ["an ultrawide window, five cards", { ...DESKTOP, width: 2500 }, 5, 5],
  ])("fits a booster on %s", (_, size, count, columns) => {
    const stage = { ...size, count };
    const layout = pullLayout(stage);
    expect(layout.columns).toBe(columns);
    expect(usedWidth(stage, layout)).toBeLessThanOrEqual(stage.width);
    expect(usedHeight(stage, layout)).toBeLessThanOrEqual(stage.height);
  });

  it("draws nine cards at least 1.5 times as wide as before on a desktop", () => {
    const widthBefore = 98;
    expect(
      pullLayout({ ...DESKTOP, count: 9 }).cardWidth,
    ).toBeGreaterThanOrEqual(widthBefore * 1.5);
  });

  it("never blows a single card up beyond its picture's quality", () => {
    const { cardWidth } = pullLayout({
      ...DESKTOP,
      height: 2000,
      width: 3000,
      count: 1,
    });
    expect(cardWidth).toBe(340);
  });

  it("scrolls a large mod pack instead of shrinking its cards", () => {
    const stage = { ...PHONE, count: 30 };
    const layout = pullLayout(stage);
    expect(layout.cardWidth).toBeGreaterThanOrEqual(96);
    expect(usedWidth(stage, layout)).toBeLessThanOrEqual(stage.width);
    expect(usedHeight(stage, layout)).toBeGreaterThan(stage.height);
  });
});
