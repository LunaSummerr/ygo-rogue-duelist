// Review Dec 25 (content): the deck editor's minimum Main Deck size against Python's (approved_relics.minimum), which is
// what the next duel checks. Qetali (Discord) saw 20/20 while the duel wanted 30 cards: on Copycat's Randomizer loadout
// the editor always showed 20, and a relic whose effect a mod replaced still counted in the editor only.
import { describe, expect, it } from "vitest";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  deckMinimum,
  fixedDeck,
} from "../../android/web/src/deck/deck-minimum.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
// Every mix of duelist, loadout, progress and deck relic, with the minimum Python asks for. One pass has Deck Thinning's
// effect replaced by a mod; mod_deck_rules.attach then tells the client.
const PYTHON_CASES = `
import itertools, json, sys
sys.path.insert(0, "game")
import game_path
game_path.install()
import approved_relics, content, mod_deck_rules
fields = ("copycat", "engine_deck", "alternate")
index = {c["name"]: i for i, c in reversed(list(enumerate(content.CHARACTERS)))}
relics = (
    [], ["deck_thinning"], ["deck_thinning"] * 2, ["cursed_collectors_burden"],
    ["cursed_collectors_burden", "deck_thinning"], ["cursed_singleton_pact"],
)
rows = []
for replaced in (False, True):
    if replaced:
        approved_relics.REPLACED.add("deck_thinning")
    for name, variant, played, loop, level, artifacts in itertools.product(
        ("Yami Yugi", "Copycat", "Dueling Engine"), (0, 1), (0, 2, 3, 6), (0, 1), (-1, 0), relics
    ):
        run = dict(character=index[name], variant=variant, round=played, loop=loop,
                   challenge_level=level, artifacts=artifacts, pool=[])
        mod_deck_rules.attach(run)
        character = content.CHARACTERS[index[name]]
        rows.append(dict(run=run, name=name, minimum=approved_relics.minimum(run),
                         fixed=content.fixed_deck(run),
                         character={k: character[k] for k in fields if k in character}))
print(json.dumps(rows))
`;
const cases = JSON.parse(
  execFileSync(
    path.join(ROOT, "python/python.exe"),
    ["-B", "-c", PYTHON_CASES],
    {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 1 << 26,
    },
  ),
);

describe("minimum Main Deck size in the deck editor", () => {
  it("agrees with Python for every duelist, loadout, round and deck relic", () => {
    const wrong = cases.filter(
      ({ run, character, minimum, fixed }) =>
        deckMinimum(run, character) !== minimum ||
        fixedDeck(run, character) !== fixed,
    );
    expect(wrong).toEqual([]);
  });

  it("asks Copycat's Randomizer for 30 cards from duel 7 with Deck Thinning", () => {
    const found = cases.find(
      ({ run, name }) =>
        name === "Copycat" &&
        run.variant === 1 &&
        run.round === 6 &&
        run.loop === 0 &&
        run.challenge_level === 0 &&
        !run.deck_rules &&
        run.artifacts.join() === "deck_thinning",
    );
    expect(found.minimum).toBe(30);
    expect(deckMinimum(found.run, found.character)).toBe(30);
  });
});
