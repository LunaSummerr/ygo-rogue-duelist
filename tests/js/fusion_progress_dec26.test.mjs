// Dec 26 (UI idea 25.3): the fusions a run has started, closest first (src/relics/fusion-progress.js).
import { beforeAll, describe, expect, it, vi } from "vitest";

const content = {
  artifacts: {
    a: ["Piece A"],
    b: ["Piece B"],
    c: ["Piece C"],
    d: ["Piece D"],
    pair: ["Pair Relic"],
    trio: ["Trio Relic"],
    choice: ["Choice Relic"],
  },
  artifactInfo: {},
  fusionMaterials: {
    trio: { pieces: ["a", "b", "c"], needed: 3 },
    pair: { pieces: ["a", "d"], needed: 2 },
    choice: { pieces: ["b", "c", "d"], needed: 2, required: ["d"] },
  },
};
let progress;
beforeAll(async () => {
  vi.stubGlobal("document", { addEventListener() {} });
  progress = await import("../../android/web/src/relics/fusion-progress.js");
});

describe("started fusions", () => {
  it("lists only fusions with an owned piece, the closest one first", () => {
    const rows = progress.startedFusions(content, ["a", "b"]);
    expect(rows.map((row) => [row.key, row.owned.length, row.needed])).toEqual([
      ["trio", 2, 3],
      ["pair", 1, 2],
      ["choice", 1, 2],
    ]);
  });

  it("leaves out a fusion the run has made", () => {
    const rows = progress.startedFusions(content, ["a", "pair"]);
    expect(rows.map((row) => row.key)).toEqual(["trio"]);
  });

  it("counts optional pieces only up to the slots the required ones leave", () => {
    const { owned, needed } = progress.fusionProgress(
      content.fusionMaterials.choice,
      ["b", "c"],
    );
    expect(owned).toEqual(["b"]);
    expect(needed).toBe(2);
  });

  it("never names a missing piece or the result of an unknown fusion", () => {
    const html = progress.startedFusionsMarkup(content, ["a"], []);
    expect(html).toContain("Piece A");
    for (const secret of ["Piece B", "Piece C", "Piece D", "Pair", "Trio"])
      expect(html).not.toContain(secret);
  });

  it("shows the result and the missing pieces of a known fusion", () => {
    const html = progress.startedFusionsMarkup(content, ["a"], ["pair"]);
    expect(html).toContain("Pair Relic");
    expect(html).toContain("Piece D");
    expect(html).not.toContain("Piece B");
  });

  it("shows nothing when no fusion is started", () => {
    expect(progress.startedFusionsMarkup(content, [], [])).toBe("");
  });
});
