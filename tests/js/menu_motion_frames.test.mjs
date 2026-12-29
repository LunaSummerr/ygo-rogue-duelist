// Main menu carousel (menu-motion.js), mobile stutter of Dec 27: while the cards move, a frame must not write the
// cards' styles, read the card size again or ask the cards for their animations. Each makes the browser work the
// page's styles out again. The cards ride paused animations (tracks) whose time is set, the size is measured once
// per movement, and the idle drift is put back on the shared clock once the carousel comes to rest.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountMenuMotion } from "../../android/web/src/ui/menu-motion.js";

const CARD_COUNT = 7;
const TRACK_MS = 1000; // menu-motion.js TRACK_MS

// A paused animation that keeps its keyframes and time.
function fakeTrack(keyframes) {
  const track = {
    keyframes,
    currentTime: null,
    paused: false,
    pause() {
      track.paused = true;
    },
    effect: {
      setKeyframes(next) {
        track.keyframes = next;
      },
    },
  };
  return track;
}

// A carousel root with seven cards whose size reads and animation lookups are counted.
function carousel() {
  const counts = { sizeReads: 0, animationLookups: 0 };
  const listeners = new Map();
  const cards = Array.from({ length: CARD_COUNT }, (_, i) => ({
    dataset: { menu: String(i) },
    style: {},
    hidden: false,
    get offsetHeight() {
      counts.sizeReads++;
      return 300;
    },
    get offsetWidth() {
      counts.sizeReads++;
      return 200;
    },
    getAnimations() {
      counts.animationLookups++;
      return [];
    },
    animate(keyframes) {
      this.track = fakeTrack(keyframes);
      return this.track;
    },
  }));
  const root = {
    clientWidth: 900,
    classList: { add() {}, remove() {} },
    querySelectorAll: () => cards,
    closest: () => null,
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: (name) => listeners.delete(name),
  };
  return { root, cards, counts };
}

describe("menu carousel frames", () => {
  let frames;
  beforeEach(() => {
    frames = [];
    let clock = 0;
    vi.stubGlobal("matchMedia", (query) => ({
      matches: query.includes("portrait"),
    }));
    vi.stubGlobal("requestAnimationFrame", (callback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.stubGlobal("performance", { now: () => clock });
    vi.stubGlobal("window", {
      addEventListener() {},
      removeEventListener() {},
    });
    vi.stubGlobal("document", {
      timeline: {},
      documentElement: { classList: { contains: () => false } },
      querySelector: () => null,
    });
    // Runs queued frames 16 ms apart until the carousel rests; returns how many ran.
    frames.runAll = () => {
      let ran = 0;
      while (frames.length && ran < 1000) {
        clock += 16;
        frames.shift()(clock);
        ran++;
      }
      return ran;
    };
  });
  afterEach(() => vi.unstubAllGlobals());

  it("measures the cards once per movement and looks up their animations only at rest", () => {
    const { root, cards, counts } = carousel();
    const motion = mountMenuMotion(root, CARD_COUNT, 2, () => {});
    counts.sizeReads = 0;
    counts.animationLookups = 0;
    motion.step(1);
    const ran = frames.runAll();
    expect(ran).toBeGreaterThan(10);
    expect(counts.sizeReads).toBe(1);
    // One lookup per card, from the rest at the end of the movement.
    expect(counts.animationLookups).toBe(CARD_COUNT);
    // Nothing is written to the cards' styles; the centred card is halfway along its paused track.
    expect(cards[3].style.transform).toBeUndefined();
    expect(cards[3].track.paused).toBe(true);
    expect(cards[3].track.currentTime).toBeCloseTo(TRACK_MS / 2, 6);
    motion.destroy();
  });

  it("measures again for the next movement", () => {
    const { root, counts } = carousel();
    const motion = mountMenuMotion(root, CARD_COUNT, 2, () => {});
    motion.step(1);
    frames.runAll();
    counts.sizeReads = 0;
    motion.step(-1);
    frames.runAll();
    expect(counts.sizeReads).toBe(1);
    motion.destroy();
  });

  it("gives the tracks the look of the old per-frame styles at their keyframes", () => {
    const { root, cards } = carousel();
    const motion = mountMenuMotion(root, CARD_COUNT, 2, () => {});
    const frames = cards[0].track.keyframes;
    const centre = frames.find((frame) => frame.offset === 0.5);
    expect(centre.transform).toBe(
      "translate(calc(-50% + 0px),calc(-50% + 0px)) scale(1)",
    );
    expect(centre.filter).toBe("brightness(1)");
    expect(centre.opacity).toBe(1);
    expect(centre.zIndex).toBe(100);
    // One slot below the centre in portrait: 300 px cards, 0.72 + 0.14 of a card plus the -22% overlap.
    const below = frames.find(
      (frame) => Math.abs(frame.offset - 3.6 / 5.2) < 1e-9,
    );
    expect(below.transform).toBe(
      `translate(calc(-50% + 0px),calc(-50% + ${300 * 0.86 - 300 * 0.22}px)) scale(0.72)`,
    );
    expect(below.filter).toBe(`brightness(${1 - 0.42})`);
    expect(below.zIndex).toBe(90);
    // The last keyframes fade the card out where it is hidden.
    expect(frames.at(-1).opacity).toBeCloseTo(0, 9);
    motion.destroy();
  });
});
