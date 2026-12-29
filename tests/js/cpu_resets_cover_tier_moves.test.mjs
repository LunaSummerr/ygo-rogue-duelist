// Every tier move gets its CPU Stats reset (user, 2026-12-27: "whenever a deck goes from one tier to another reset that
// tiers stats"): each move in assets/data/tier-moves-*.json needs an entry in multiplayer/global-stats/cpu-resets.mjs
// for its opponent and new tier, or a `skipped` one saying why. Reset ids never repeat.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resets, skipped } from "../../multiplayer/global-stats/cpu-resets.mjs";

const DATA = new URL("../../assets/data/", import.meta.url);
const MOVE_FILE = /^tier-moves-.*\.json$/;

// [{file, opponent, name, tier}] for every move of every tier-moves file, both batches.
function tierMoves() {
  const moves = [];
  for (const file of readdirSync(DATA).filter((f) => MOVE_FILE.test(f))) {
    const record = JSON.parse(readFileSync(new URL(file, DATA), "utf8"));
    for (const entry of [
      ...(record.moved || []),
      ...(record.second_batch?.moved || []),
    ])
      for (const move of entry.moves)
        moves.push({
          file,
          opponent: entry.opponent,
          name: entry.name,
          tier: move.to_tier,
        });
  }
  return moves;
}

const covers = (list, move) =>
  list.some((r) => r.opponent === move.opponent && r.tier === move.tier);

describe("CPU Stats resets for tier moves", () => {
  it("every recorded move resets its opponent in the new tier", () => {
    const missing = tierMoves().filter(
      (move) => !covers(resets, move) && !covers(skipped, move),
    );
    expect(
      missing.map(
        (m) => `${m.file}: ${m.name} (${m.opponent}) to Tier ${m.tier}`,
      ),
    ).toEqual([]);
  });

  it("reset ids are unique and entries are well formed", () => {
    const ids = resets.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of resets) {
      expect(Number.isInteger(r.opponent)).toBe(true);
      expect([0, 1, 2, 3, 4]).toContain(r.tier);
    }
  });
});
