// Old Android WebView fallbacks (pending input 2026-12-27, item 58): webview-fallbacks.js adds the built-ins the game
// calls only when they are missing, and tools/build_styles.mjs gives dvh/svh/lvh sizes a vh/vw copy. The fallbacks are
// tested as functions; Node has every built-in, so importing the module must leave them as they are.
import { describe, expect, it } from "vitest";

const nativeAt = Array.prototype.at,
  nativeHasOwn = Object.hasOwn;
const { at, cloneData, findLast, findLastIndex, randomUUID } =
  await import("../../android/web/src/platform/webview-fallbacks.js");

describe("old WebView fallbacks", () => {
  it("at() counts from either end", () => {
    expect(at.call([1, 2, 3], -1)).toBe(3);
    expect(at.call([1, 2, 3], 0)).toBe(1);
    expect(at.call([1, 2, 3], 3)).toBe(undefined);
    expect(at.call("abc", -2)).toBe("b");
  });

  it("findLast and findLastIndex search from the end", () => {
    const list = [1, 4, 2, 5];
    expect(findLast.call(list, (n) => n % 2 === 0)).toBe(2);
    expect(findLastIndex.call(list, (n) => n > 3)).toBe(3);
    expect(findLastIndex.call(list, (n) => n > 9)).toBe(-1);
  });

  it("cloneData deep-copies plain data", () => {
    const run = { deck: [1, 2], relics: { a: true } };
    const copy = cloneData(run);
    expect(copy).toEqual(run);
    expect(copy.deck).not.toBe(run.deck);
    expect(cloneData(undefined)).toBe(undefined);
  });

  it("randomUUID makes version 4 UUIDs", () => {
    expect(randomUUID()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("leaves built-ins that exist as they are", () => {
    expect(Array.prototype.at).toBe(nativeAt);
    expect(Object.hasOwn).toBe(nativeHasOwn);
  });
});

describe("viewport units in the built CSS", () => {
  it("puts a vh/vw copy before each dvh/svh/lvh declaration", async () => {
    const { withViewportFallbacks } =
      await import("../../tools/build_styles.mjs");
    const css = ".a {\n  max-height: calc(88dvh - 2px);\n  width: 90svw;\n}\n";
    expect(withViewportFallbacks(css)).toBe(
      ".a {\n  max-height: calc(88vh - 2px);\n  max-height: calc(88dvh - 2px);\n" +
        "  width: 90vw;\n  width: 90svw;\n}\n",
    );
    expect(withViewportFallbacks(".b { height: 50vh; }")).toBe(
      ".b { height: 50vh; }",
    );
  });
});
