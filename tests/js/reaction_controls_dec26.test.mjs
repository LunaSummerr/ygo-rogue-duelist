// The confirm and cancel buttons of a chain offer follow the board when it changes size, such as on a turned phone (user,
// 2026-12-26: on phones they stood outside the screen).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Just enough of an element: a box on the page and the styles it was given.
const element = (left, top, width, height) => ({
  box: { left, top, width, height },
  style: {
    setProperty(name, value) {
      this[name] = value;
    },
  },
  getBoundingClientRect() {
    return this.box;
  },
});

describe("chain offer buttons", () => {
  let page, observers;
  beforeEach(() => {
    vi.resetModules();
    observers = [];
    page = {
      ".phases": element(300, 200, 400, 20),
      ".mat [data-zone]": element(0, 0, 60, 80),
      ".field-reaction": element(0, 0, 100, 30),
    };
    page[".field-reaction"].offsetParent = element(100, 50, 800, 600);
    vi.stubGlobal("document", {
      documentElement: { style: {} },
      querySelector: (selector) => page[selector] ?? null,
    });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(resized) {
          this.resized = resized;
          this.watched = new Set();
          observers.push(this);
        }
        observe(target) {
          this.watched.add(target);
        }
        disconnect() {
          this.watched.clear();
        }
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());
  const load = () =>
    import("../../android/web/src/duel/reaction-controls.js").then(
      (module) => module.placeReactionControls,
    );

  it("stand on the middle of the phase strip", async () => {
    (await load())();
    const { style } = page[".field-reaction"];
    expect([style.left, style.top]).toEqual(["400px", "160px"]);
    expect(style["--reaction-spacing"]).toBe("65px");
  });

  it("move with the strip when the field changes size", async () => {
    (await load())();
    page[".phases"].box = { left: 120, top: 400, width: 300, height: 20 };
    observers[0].resized();
    const { style } = page[".field-reaction"];
    expect([style.left, style.top]).toEqual(["170px", "360px"]);
  });

  it("stop watching once the offer is answered", async () => {
    const place = await load();
    place();
    expect(observers[0].watched.size).toBe(1);
    page[".field-reaction"] = null;
    place();
    expect(observers[0].watched.size).toBe(0);
  });
});
