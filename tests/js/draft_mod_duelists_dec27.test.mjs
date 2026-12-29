// Mod duelists in Draft Duels (user, 2026-12-27; Discord Dec 25): the official rooms Worker deals Draft pools from its
// base-game catalog, so a duelist a mod adds is greyed out there (draft-character-select.js draftBlocked).
import { describe, expect, it, vi } from "vitest";

globalThis.localStorage ??= {
  getItem: () => null,
  setItem() {},
  removeItem() {},
};
const select = "../../android/web/src/draft/draft-character-select.js";
const build = "../../android/web/src/generated/official-build.js";
const yugi = { name: "Yugi" };
const patchouli = { name: "Patchouli", mod_key: "patchouli" };

describe("mod duelists in Draft Duels", () => {
  it("are greyed out on the official servers", async () => {
    const { draftBlocked, draftCharacterOpen } = await import(select);
    expect(draftBlocked(patchouli)).toBe(true);
    expect(draftBlocked(patchouli, 1)).toBe(true);
    expect(draftCharacterOpen(patchouli, true)).toBe(false);
    expect(draftBlocked(yugi)).toBe(false);
    expect(draftCharacterOpen(yugi, false)).toBe(true);
  });

  it("stay open on a build with its own servers (no official signature)", async () => {
    vi.resetModules();
    vi.doMock(build, () => ({
      officialBuild: { id: "fork", sig: "" },
      servers: {},
    }));
    const { draftBlocked, draftCharacterOpen } = await import(select);
    expect(draftBlocked(patchouli)).toBe(false);
    expect(draftCharacterOpen(patchouli, false)).toBe(true);
    vi.doUnmock(build);
  });
});
