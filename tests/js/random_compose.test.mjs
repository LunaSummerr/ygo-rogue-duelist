// Clauses of randomized cards put together from their parts (android/web/src/cards/random-compose.js), with the tables
// the game loads: every language joins them, the way it writes them, and an unknown part leaves the clause in English.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  clauses,
  translateLine,
} from "../../android/web/src/cards/random-text.js";
import { ROOT } from "./helpers/block_duel.mjs";

const TABLES = path.join(ROOT, "android/web/public/i18n/random");
const tables = Object.fromEntries(
  fs
    .readdirSync(TABLES)
    .filter((name) => name.endsWith(".json"))
    .map((name) => [
      path.basename(name, ".json"),
      JSON.parse(fs.readFileSync(path.join(TABLES, name), "utf8")),
    ]),
);
const translate = (text, lang) => {
  const missing = [];
  const local = translateLine(text, tables[lang], undefined, (key) =>
    missing.push(key),
  );
  return { local, missing };
};

// One of each kind the randomizer writes, none of them in a table.
const COMPOSED = [
  "if you have at least 5 banished monsters and it is your opponent's turn:",
  "if there are 5 or more monsters in your GY, it is your Main Phase 1 and you control a Spellcaster monster:",
  "Activate only if you have at least 5 banished monsters and your opponent's LP are higher than 3000.",
  "You can Tribute this card and discard 1 random card;",
  "You can take control of it until the End Phase.",
  "Banish up to 2 Monster Cards from your opponent's GY, draw 1 card, then",
  "If you call it right, this card gains 1000 ATK and DEF until the end of the Battle Phase.",
  "1 Beast monster + 1 Normal Monster + 1 Level 5 or higher monster",
];

describe("clauses put together from their parts", () => {
  it("covers all 12 languages", () => {
    expect(Object.keys(tables)).toHaveLength(12);
  });

  for (const text of COMPOSED)
    it(`every language has: ${text}`, () => {
      const [{ key }] = clauses(text);
      for (const lang of Object.keys(tables)) {
        expect(tables[lang].units[key], `${lang} table`).toBeUndefined();
        const { local, missing } = translate(text, lang);
        expect(missing, lang).toEqual([]);
        expect(local, lang).not.toMatch(/undefined|[{}]/);
      }
    });

  it("joins the way each language does", () => {
    const [banishedAndTurn] = COMPOSED;
    expect(translate(banishedAndTurn, "de").local).toBe(
      "falls du mindestens 5 verbannte Monster hast und es der Spielzug deines Gegners ist:",
    );
    expect(translate(banishedAndTurn, "fr").local).toBe(
      "si vous avez au moins 5 monstres bannis et qu'il s'agit du tour de votre adversaire:",
    );
    expect(translate(banishedAndTurn, "it").local).toContain(" ed è il turno ");
    expect(translate(banishedAndTurn, "ja").local).toBe(
      "自分が除外しているモンスターが５体以上で、かつ相手ターンである場合、",
    );
  });

  it("leaves a clause with an unknown part alone", () => {
    const text = "You can Tribute this card and juggle 3 oranges;";
    expect(translate(text, "de").missing).toEqual([
      "You can Tribute this card and juggle {n1} oranges;",
    ]);
  });
});
