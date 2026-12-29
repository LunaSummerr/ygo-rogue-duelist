// The settings relic blocks gained and the Mod Maker's card blocks in relics (game/modding/relic_options.py), played in
// the duel engine. The duels are in helpers/mod_block_relic_cases.mjs.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildRelics, failures } from "./helpers/block_duel.mjs";
import { RELIC_CASES } from "./helpers/mod_block_relic_cases.mjs";

const PARTS = 3;
const TIMEOUT = 120000;

describe("relic blocks", () => {
  it("has a duel for every moment block a relic can use", () => {
    const conds = JSON.parse(
      readFileSync("assets/data/mod-blocks.json", "utf8"),
    ).blocks.conds;
    const events = Object.keys(conds).filter(
      (key) => conds[key].event && conds[key].relic,
    );
    const played = JSON.stringify(RELIC_CASES.map((one) => one.relic));
    expect(events.filter((key) => !played.includes(`"c:${key}"`))).toEqual([]);
  });
  it.each(Array.from({ length: PARTS }, (_, i) => i))(
    "play in a duel, part %i",
    async (part) =>
      expect(await failures(RELIC_CASES, buildRelics, part, PARTS)).toEqual([]),
    TIMEOUT,
  );
});
