// Dec 26 (UI idea 17.3): the first related cards as a strip below the text of the card window (src/cards/related-cards.js).
import { describe, expect, it } from "vitest";
import {
  STRIP_CARDS,
  relatedStripMarkup,
} from "../../android/web/src/cards/related-cards.js";

const opts = {
  card: (id) => ({ id, name: `Card "${id}"` }),
  image: (id) => `art/${id}.jpg`,
};
const shown = (html) =>
  [...html.matchAll(/data-related-inspect="(\d+)"/g)].map((m) => +m[1]);
const range = (from, count) =>
  Array.from({ length: count }, (_, i) => from + i);

describe("related cards strip", () => {
  it("shows nothing for a card without related cards", () => {
    const html = relatedStripMarkup(
      { mentionsThis: [], mentionedByThis: [] },
      opts,
    );
    expect(html).toBe("");
  });

  it("shows both groups once each, without a button when all of them fit", () => {
    const html = relatedStripMarkup(
      { mentionsThis: [1, 2], mentionedByThis: [2, 3] },
      opts,
    );
    expect(shown(html)).toEqual([1, 2, 3]);
    expect(html).not.toContain("data-related-all");
    expect(html).toContain('aria-label="Card &quot;1&quot;"');
  });

  it("stops after the first cards and offers the whole list", () => {
    const html = relatedStripMarkup(
      { mentionsThis: range(1, 10), mentionedByThis: range(20, 4) },
      opts,
    );
    expect(shown(html)).toEqual(range(1, STRIP_CARDS));
    expect(html).toContain("Show all 14</button>");
  });
});
