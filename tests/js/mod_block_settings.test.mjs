// The settings sweep of the Mod Maker blocks: every setting value of data/mod-blocks.json played in the duel engine
// (helpers/mod_block_setting_cases.mjs), and the card text of each duel says what the duel checks.
import { describe, expect, it } from "vitest";
import { SETTING_CASES } from "./helpers/mod_block_setting_cases.mjs";
import { buildCards, failures } from "./helpers/block_duel.mjs";

const PARTS = 4;
const TIMEOUT = 180000;

describe("Mod Maker block settings", () => {
  it(
    "say what they do in the card text",
    () => {
      const built = buildCards(SETTING_CASES);
      // "You can ..." starts a clause the case names from its verb
      const says = (one, i) =>
        built[i].text.toLowerCase().includes(one.says.toLowerCase());
      const wrong = SETTING_CASES.flatMap((one, i) =>
        one.says && !says(one, i) ? [`${one.name}: ${built[i].text}`] : [],
      );
      expect(wrong).toEqual([]);
    },
    TIMEOUT,
  );
  it.each(Array.from({ length: PARTS }, (_, i) => i))(
    "play in a duel, part %i",
    async (part) =>
      expect(await failures(SETTING_CASES, buildCards, part, PARTS)).toEqual(
        [],
      ),
    TIMEOUT,
  );
});
