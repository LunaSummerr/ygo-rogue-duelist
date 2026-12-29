// Global stats, relic tables (user, 2026-12-28): fused relics have their own table, and relics used up when gained
// (Relic Picker, Card Picker) are neither listed nor counted.
import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("location", { hostname: "localhost" }); // read when the module loads
const { relicResultGroups, relicResults } =
  await import("../../android/web/src/core/global-stats.js");

const content = {
  artifacts: {
    fusion_time: ["Fusion Time"],
    soul_fusion: ["Soul Fusion"],
    retired: ["Retired"],
    relic_picker: ["Relic Picker"],
    card_picker: ["Card Picker"],
    clown_party: ["Clown Party"],
    cursed_kamikaze_attack: ["Kamikaze Attack"],
    glass_shard: ["Glass Shard"],
  },
  retiredArtifacts: ["retired"],
  fusedRelics: ["clown_party"],
  artifactInfo: { glass_shard: { parts: ["upside", "drawback"] } },
};

describe("relic stats", () => {
  it("lists normal, fused and shadow relics apart, most played first", () => {
    const groups = relicResultGroups(
      {
        "r:soul_fusion:w": 2,
        "r:fusion_time:w": 1,
        "r:fusion_time:l": 3,
        "r:clown_party:w": 9,
        "r:cursed_kamikaze_attack:l": 1,
        "r:glass_shard:w": 5,
        "r:retired:w": 5,
        "r:relic_picker:w": 1,
        "r:card_picker:w": 4,
        "r:unknown_mod_relic:w": 4,
        "3:0:w": 7,
      },
      content,
    );
    expect(groups).toEqual({
      normal: [
        { id: "fusion_time", w: 1, l: 3 },
        { id: "soul_fusion", w: 2, l: 0 },
      ],
      fused: [{ id: "clown_party", w: 9, l: 0 }],
      shadow: [
        { id: "glass_shard", w: 5, l: 0 },
        { id: "cursed_kamikaze_attack", w: 0, l: 1 },
      ],
    });
  });

  it("does not count relics that are used up when gained", () => {
    const run = {
      stage: "complete",
      character: 0,
      challenge_level: 0,
      artifacts: ["fusion_time", "relic_picker", "card_picker"],
    };
    expect(relicResults(run)).toEqual(["r:fusion_time:w"]);
  });
});
