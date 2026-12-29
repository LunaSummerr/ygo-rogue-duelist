// Pending input 2026-12-27, items 52 and 54: the duel log names attacks, monsters destroyed by battle and the card a
// search added from the Deck; the other seat of an online duel reads attacks swapped. Item 58: a Fusion named only by
// Type or Attribute ("5 Dragon monsters") is listed under its materials' Related cards.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { attackLine } from "../../android/web/src/engine/log-lines.js";
import { seatLogs } from "../../android/web/src/engine/tag-duel.js";
import { L, M, MobileDuel } from "../../android/web/src/engine/duel.js";
import {
  relatedCards,
  relatedIndex,
} from "../../android/web/src/cards/related-cards.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );

describe("attack lines", () => {
  it("say who attacks what with which monster", () => {
    expect(attackLine(0, "Gemini Elf", "Mystical Elf")).toBe(
      "You attack Mystical Elf with Gemini Elf.",
    );
    expect(attackLine(1, "Mystical Elf", "")).toBe(
      "Opponent attacks directly with Mystical Elf.",
    );
  });
  it("are read swapped by the other seat", () => {
    expect(
      seatLogs(
        [
          "You attack Kuriboh with Gemini Elf.",
          "Opponent attacks directly with Kuriboh.",
        ],
        1,
      ),
    ).toEqual([
      "Opponent attacks Kuriboh with Gemini Elf.",
      "You attack directly with Kuriboh.",
    ]);
  });
});

describe("searched cards", () => {
  // A MobileDuel with only what logOpenHand reads: card names, the hand and the log.
  const duel = () => {
    const stub = Object.create(MobileDuel.prototype);
    stub.logs = [];
    stub.name = (code) =>
      ({ 1: "Sangan", 2: "Kuriboh", 3: "Mystic Tomato" })[code];
    stub.query = () => [];
    stub.addLog = (text) => stub.logs.unshift(text);
    return stub;
  };
  const move = (code, from) => ({
    type: M.MOVE,
    card: code,
    from: { location: from, controller: 1 },
    to: { location: L.HAND, controller: 1, sequence: 0 },
  });
  const confirm = (...codes) => ({
    type: M.CONFIRM_CARDS,
    player: 0,
    cards: codes.map((code, sequence) => ({
      code,
      controller: 1,
      location: L.HAND,
      sequence,
    })),
  });

  it("names the card a search added from the Deck", () => {
    const d = duel();
    d.logOpenHand(move(2, L.DECK));
    d.logOpenHand(confirm(2));
    expect(d.logs).toEqual(["Opponent · Added Kuriboh from the Deck"]);
  });
  it("still says Revealed for a hand card that did not come from the Deck", () => {
    const d = duel();
    d.logOpenHand(move(3, L.GRAVE));
    d.logOpenHand(confirm(3));
    expect(d.logs).toEqual(["Opponent · Revealed Mystic Tomato"]);
  });
  it("forgets an unrevealed search at the next phase", () => {
    const d = duel();
    d.logOpenHand(move(2, L.DECK));
    d.logOpenHand({ type: M.NEW_PHASE, phase: 4 });
    d.logOpenHand(confirm(2));
    expect(d.logs).toEqual(["Opponent · Revealed Kuriboh"]);
  });
});

describe("battles in a real duel", () => {
  it("logs the attacks and what battle destroyed", async () => {
    const meta = json("android/web/public/content.json");
    const id = (name) => meta.cards.find((c) => c.name === name).id;
    const duel = await new MobileDuel([...meta.cards, ...meta.tokenCards]).init(
      [
        json("android/web/public/engine-data.json"),
        json("android/web/public/scripts.json"),
      ],
    );
    const deck = (name) => Array.from({ length: 40 }, () => id(name));
    let state = duel.start(
      deck("Gemini Elf"),
      deck("Celtic Guardian"),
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
      i < 400 && !state.finished && duel.pending && duel.turn <= 8;
      i++
    ) {
      state = duel.respond(duel.auto());
      for (const line of duel.logs) seen.add(line);
    }
    const lines = [...seen];
    expect(
      lines.some((line) =>
        /^(You attack|Opponent attacks) .+ with (Gemini Elf|Celtic Guardian)\.$/.test(
          line,
        ),
      ),
    ).toBe(true);
    expect(
      lines.some((line) =>
        / · Celtic Guardian destroyed by battle$/.test(line),
      ),
    ).toBe(true);
  }, 60000);
});

describe("Fusions in Related cards", () => {
  it("lists a Fusion named by Type under each monster of that Type", () => {
    const meta = json("android/web/public/content.json");
    const id = (name) => meta.cards.find((c) => c.name === name).id;
    const index = relatedIndex(meta.cards, meta.archetypes);
    expect(
      relatedCards(index, id("Blue-Eyes White Dragon")).mentionsThis,
    ).toContain(id("Five-Headed Dragon"));
    expect(relatedCards(index, id("Dark Magician")).mentionsThis).not.toContain(
      id("Five-Headed Dragon"),
    );
  });
});
