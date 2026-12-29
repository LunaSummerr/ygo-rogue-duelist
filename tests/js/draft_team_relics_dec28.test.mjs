// 2v2 Draft Duels: a relic both partners drafted, or one drafted twice, counts every time, as in a 1v1 duel (Matt on
// Discord, 2026-12-28: three relics that heal 200 LP healed 200).
import { describe, expect, it } from "vitest";
import { teamRelics } from "../../android/web/src/collector/collector-rules.js";

const relics = [["heal", "heal"], ["axe"], ["heal", "shield"], []];

describe("team relics", () => {
  it("keep every copy of both partners", () => {
    const room = { size: 4, teams: [0, 1, 0, 1], relics };
    expect(teamRelics(room, 0)).toEqual(["heal", "heal", "heal", "shield"]);
    expect(teamRelics(room, 1)).toEqual(["axe"]);
  });

  it("are the seat's own in a 1v1 room", () => {
    expect(teamRelics({ size: 2, relics }, 1)).toEqual(["axe"]);
    expect(teamRelics({ size: 2 }, 0)).toEqual([]);
  });
});
