// Duel log (smoke test 2026-12-25): the engine keeps the log newest first and writes "Turn N" when a turn starts, so
// each turn's heading must be drawn above that turn's own actions, not below them.
import { describe, expect, it } from "vitest";
import { duelLogMarkup } from "../../android/web/src/duel/duel-log-ui.js";

const CARDS = [{ id: 46986414, name: "Dark Magician" }];
// The visible text of each heading and row, in order.
const lines = (html) =>
  [
    ...html.matchAll(
      /<(h4|button|p) class="(log-(?:turn|action|event))[^"]*"[^>]*>(.*?)<\/\1>/g,
    ),
  ].map(
    ([, , kind, inner]) =>
      `${kind === "log-turn" ? "#" : "-"} ${inner.replace(/<[^>]+>/g, "").replace("›", "")}`,
  );

describe("duel log turn headings", () => {
  it("puts every turn's heading above its own actions", () => {
    const html = duelLogMarkup(
      [
        "You Normal Summon Dark Magician.",
        "Turn 3 · Your turn",
        "Opponent recovers 400 LP.",
        "Turn 2 · Opponent’s turn",
        "You draw 1 card.",
        "Turn 1 · Your turn",
      ],
      CARDS,
    );
    expect(lines(html)).toEqual([
      "# Turn 3 · Your turn",
      "- You Normal Summon Dark Magician.",
      "# Turn 2 · Opponent’s turn",
      "- Opponent recovers 400 LP.",
      "# Turn 1 · Your turn",
      "- You draw 1 card.",
    ]);
  });

  it("keeps lines older than the first turn heading at the end", () => {
    const html = duelLogMarkup(["Turn 1 · Your turn", "Coin toss: heads."], []);
    expect(lines(html)).toEqual([
      "# Turn 1 · Your turn",
      "- Coin toss: heads.",
    ]);
  });

  it("says so when nothing happened yet", () => {
    expect(duelLogMarkup([], CARDS)).toContain("No actions yet.");
  });
});
