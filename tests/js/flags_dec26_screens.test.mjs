// Screen fixes from Discord, Dec 26: a randomized card whose picture fails must not ask for the hat loader for ever, and the
// main menu undoes a pinch zoom.
import { afterEach, describe, expect, it, vi } from "vitest";

const DRAFT_CARD = 199000001; // an id in the Draft range, which no run clears

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("a randomized card whose picture cannot be drawn", () => {
  it("is asked for once, then keeps its donor scan", async () => {
    vi.stubGlobal("document", { fonts: { load: async () => {} } });
    vi.stubGlobal(
      "Image",
      class {
        set src(url) {
          this.onerror?.(new Error("missing " + url));
        }
      },
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const cards = await import("../../android/web/src/cards/random-cards.js");
    expect(cards.isRandomCard(DRAFT_CARD)).toBe(true);
    cards.setupRandomCards({
      content: { cards: [] },
      cardsById: new Map(),
      cardImages: new Map(),
    });
    const randomized = { art_from: 1 };
    cards.addDraftRandomCards([
      {
        card: { id: DRAFT_CARD, name: "Test", desc: "", randomized },
        script: "",
      },
    ]);
    expect(cards.needsDrawing([DRAFT_CARD])).toBe(true);
    await cards.drawRandomCards([DRAFT_CARD]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(cards.needsDrawing([DRAFT_CARD])).toBe(false);
  });
});

describe("the zoom reset", () => {
  const page = (scale) => {
    const tag = {
      dataset: {},
      content: "width=device-width",
      getAttribute: () => tag.content,
      setAttribute: (_, value) => (tag.content = value),
    };
    vi.stubGlobal("window", { visualViewport: { scale } });
    vi.stubGlobal("document", { querySelector: () => tag });
    return tag;
  };
  it("locks the scale for a moment on a zoomed page only", async () => {
    vi.useFakeTimers();
    const { resetPageZoom } =
      await import("../../android/web/src/platform/page-zoom.js");
    const normal = page(1);
    resetPageZoom();
    expect(normal.content).toBe("width=device-width");

    const zoomed = page(2);
    resetPageZoom();
    expect(zoomed.content).toContain("maximum-scale=1");
    vi.runAllTimers();
    expect(zoomed.content).toBe("width=device-width");
  });
});
