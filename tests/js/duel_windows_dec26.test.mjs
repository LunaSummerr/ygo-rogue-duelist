// Dec 26 (UI ideas 34.3, 35.3, 36.1, 37.2, 39.2): the raised hand card, the chain offer's label, the heading of a card
// list, the revealed cards window, and the duel log's "lose" lines with who did it.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { duelLogMarkup } from "../../android/web/src/duel/duel-log-ui.js";
import { raiseHandCard } from "../../android/web/src/duel/hand-raise.js";
import {
  pickHeadingMarkup,
  pickTitle,
} from "../../android/web/src/duel/pick-heading.js";
import { revealedCardsMarkup } from "../../android/web/src/duel/revealed-cards.js";
import {
  promptContext,
  reactionContext,
} from "../../android/web/src/engine/prompt-context.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );

describe("raised hand card", () => {
  const card = (classes, inHand = true) => ({
    offsetHeight: 100,
    matches: () => inHand,
    parentElement: { classList: new Set() },
    classList: Object.assign(new Set(classes), {
      contains: (name) => classes.includes(name),
    }),
    style: { setProperty() {} },
  });
  globalThis.document ??= { querySelector: () => null };
  it("rises, and says how far, only in the hand and not while it is dragged onto the field", () => {
    const tapped = card([]);
    expect(raiseHandCard(tapped)).toBe(16);
    expect(tapped.classList.has("hand-raised")).toBe(true);
    expect(tapped.parentElement.classList.has("has-raised")).toBe(true);
    expect(raiseHandCard(card([], false))).toBe(0);
    expect(raiseHandCard(card(["hand-drag-source"]))).toBe(0);
  });
});

describe("chain offer", () => {
  it("leaves out a phase the phase bar already shows, and keeps the card to chain onto", () => {
    expect(reactionContext({ phase: 4 }, {})).toBe("");
    expect(promptContext({ phase: 4 }, {})).toBe("Main Phase 1");
    expect(reactionContext({ phase: 8 }, { hint_timing: 0x1000 })).toBe(
      "Battle Phase · Attack declaration",
    );
    const engine = {
      phase: 4,
      activeChain: [{ code: 1, link: 1 }],
      name: () => "Raigeki",
    };
    expect(reactionContext(engine, {})).toBe("Chain onto Raigeki · Link 1");
  });
});

describe("heading of a card list", () => {
  it("says what happens to how many cards", () => {
    expect(pickTitle({ hint: 506, text: "x", min: 1, max: 1 })).toBe(
      "Add 1 card to your hand",
    );
    expect(pickTitle({ hint: 506, min: 2, max: 2 })).toBe(
      "Add 2 cards to your hand",
    );
    expect(pickTitle({ hint: 503, min: 1, max: 3 })).toBe("Banish 1–3 cards");
    expect(pickTitle({ hint: NaN, min: 0, max: 5 })).toBe("Choose 0–5 cards");
  });
  it("keeps a card's own wording", () => {
    expect(
      pickTitle({
        hint: 0,
        text: "Select the monster to halve its ATK",
        min: 1,
        max: 1,
      }),
    ).toBe("Select the monster to halve its ATK");
  });
  it("shows the card that asks and the count", () => {
    const html = pickHeadingMarkup({
      title: "T",
      source: { code: 5, name: "Sangan", image: "a.jpg" },
      count: [0, 1],
    });
    expect(html).toContain('data-preview="5" src="a.jpg"');
    expect(html).toContain("<small>Sangan</small>");
    expect(html).toContain(">0 / 1</b>");
    expect(pickHeadingMarkup({ title: "T" })).not.toMatch(
      /<img|<small|pick-count/,
    );
  });
});

describe("revealed cards", () => {
  const ui = {
    image: (c) => c + ".jpg",
    name: (c) => "n" + c,
    details: (c) => "text" + c,
  };
  it("one card: no row, its text beside it", () => {
    const html = revealedCardsMarkup([7], ui);
    expect(html).not.toContain("revealed-row");
    expect(html).toContain('data-inspect="7"');
    expect(html).toContain("text7");
  });
  it("several cards: all in the row, the first chosen", () => {
    const html = revealedCardsMarkup([7, 8, 7], ui);
    expect(html.match(/data-do="revealed-pick"/g).length).toBe(3);
    expect(html.match(/aria-pressed="true"/g).length).toBe(1);
    expect(html).toContain("text7");
    expect(html).not.toContain("text8");
  });
});

describe("duel log", () => {
  const cards = [
    { id: 1, name: "Ookazi" },
    { id: 2, name: "Sangan" },
  ];
  const rows = (logs) =>
    [
      ...duelLogMarkup(logs, cards).matchAll(
        /class="(log-(?:event|action)[^"]*)"/g,
      ),
    ].map((m) => m[1]);
  it("colours lost LP by who did it, not by who lost them", () => {
    expect(
      rows([
        "Opponent loses 300 LP · Battle: Sangan against Ookazi",
        "Turn 3 · Your turn",
        "You lose 800 LP · Ookazi",
        "Opponent activates Ookazi.",
        "You lose 500 LP · Sangan attacks directly",
        "You lose 100 LP",
        "Turn 2 · Opponent’s turn",
      ]),
    ).toEqual([
      "log-event log-loss log-you",
      "log-event log-loss log-opponent",
      "log-action log-opponent",
      "log-event log-loss log-opponent",
      "log-event log-loss",
    ]);
  });
  it("names the attack or the effect in a real duel, and the other seat reads it swapped", async () => {
    const { MobileDuel } = await import("../../android/web/src/engine/duel.js");
    const { seatLogs } =
      await import("../../android/web/src/engine/tag-duel.js");
    const meta = json("android/web/public/content.json");
    const id = (name) => meta.cards.find((c) => c.name === name).id;
    const duel = await new MobileDuel([...meta.cards, ...meta.tokenCards]).init(
      [
        json("android/web/public/engine-data.json"),
        json("android/web/public/scripts.json"),
      ],
    );
    const half = (a, b) =>
      Array.from({ length: 40 }, (_, i) => id(i % 2 ? a : b));
    let state = duel.start(
      half("Gemini Elf", "Ookazi"),
      half("Mystical Elf", "Mystical Elf"),
      8000,
      8000,
      5,
      5,
      [],
      [],
    );
    const seen = new Set();
    for (
      let i = 0;
      i < 400 && !state.finished && duel.pending && duel.turn <= 12;
      i++
    ) {
      state = duel.respond(duel.auto());
      for (const line of duel.logs) if (/ loses? /.test(line)) seen.add(line);
    }
    const lines = [...seen];
    expect(lines).toContain("Opponent loses 800 LP · Ookazi");
    expect(
      lines.some((line) =>
        / attacks directly$|· Battle: .+ against .+/.test(line),
      ),
    ).toBe(true);
    expect(lines.some((line) => /takes?/.test(line))).toBe(false);
    expect(
      seatLogs(["Opponent loses 800 LP · Ookazi", "You activate Ookazi."], 1),
    ).toEqual(["You lose 800 LP · Ookazi", "Opponent activates Ookazi."]);
  }, 60000);
});
