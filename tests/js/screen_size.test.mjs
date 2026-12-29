// The opponent list's layout follows the room left at the current UI Scale (screen-size.js, user 2026-12-25).
import { describe, expect, it } from "vitest";
import { screenSizeClasses } from "../../android/web/src/ui/screen-size.js";

const classes = (...size) =>
  Object.entries(screenSizeClasses(...size))
    .filter(([, on]) => on)
    .map(([name]) => name);

describe("html classes for the room left", () => {
  it("treats a zoomed window like a smaller one", () => {
    expect(classes(1700, 956, 1)).toEqual(["wide-rows"]);
    expect(classes(1700, 956, 2)).toEqual(classes(850, 478, 1));
    expect(classes(1280, 720, 2)).toContain("very-short-screen");
  });
  it("uses the phone rows on narrow or zoomed portrait screens only", () => {
    expect(classes(900, 1400, 1)).toContain("wide-rows");
    expect(classes(900, 1400, 2)).not.toContain("wide-rows");
    expect(classes(360, 780, 1)).toEqual([]);
    expect(classes(640, 360, 2)).toContain("wide-rows");
  });
  it("does not change a phone's layout below 100%", () => {
    expect(classes(360, 780, 0.5)).toEqual(classes(360, 780, 1));
  });
});
