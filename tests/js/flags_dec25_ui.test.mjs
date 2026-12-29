// Review Dec 25, UI items: Blindfold leaks, the opponent screen's hover card at 200% UI Scale, equip Traps asking too
// often, and card marks shared by every character.
//   runtime/ai/node.exe node_modules/vitest/vitest.mjs run tests/js/flags_dec25_ui.test.mjs
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { M, L } from "../../android/web/src/engine/duel.js";
import { effectMessageCue } from "../../android/web/src/duel/effect-feedback.js";
import { MaskedMonsters } from "../../android/web/src/duel/masked-monsters.js";
import { duelProjection } from "../../android/web/src/dual-screen/dual-screen-model.js";
import { chainWindowAllowed } from "../../android/web/src/duel/duel-presentation.js";
import { OcgHintTiming as Timing } from "../../android/web/vendor/package/dist/index.js";
import {
  characterPane,
  characterSettings,
  keepsRunMarks,
  marksKey,
  setSavedMark,
  setSharedMarks,
  SHARED_MARKS,
} from "../../android/web/src/campaign/character-settings.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );

afterEach(() => vi.unstubAllGlobals());

const NINJA = 101,
  SHURIKEN = 202,
  FACE_UP_ATTACK = 1;
const ninjaAt = { controller: 1, location: L.MZONE, sequence: 2 },
  shurikenAt = { controller: 1, location: L.SZONE, sequence: 2 };
// An opponent's equipped monster that Blindfold shows face-down (masked) or not.
function equippedDuel(masked) {
  const maskedMonsters = new MaskedMonsters(masked ? 1 : 0, 1);
  maskedMonsters.message(
    {
      type: M.MOVE,
      card: NINJA,
      from: { controller: 1, location: L.HAND, sequence: 0 },
      to: ninjaAt,
    },
    M,
    L,
  );
  return {
    maskedMonsters,
    query: (_, location) => [
      null,
      null,
      {
        code: location === L.MZONE ? NINJA : SHURIKEN,
        position: FACE_UP_ATTACK,
      },
    ],
  };
}

describe("Blindfold keeps the monster hidden", () => {
  const messages = {
    equip: { type: M.EQUIP, card: shurikenAt, target: ninjaAt },
    target: { type: M.BECOME_TARGET, cards: [ninjaAt] },
    counter: { type: M.ADD_COUNTER, count: 1, ...ninjaAt },
  };
  for (const [name, message] of Object.entries(messages))
    it(`in the ${name} popup`, () => {
      const codes = (masked) =>
        effectMessageCue(equippedDuel(masked), message, M, L).cards.map(
          (c) => c.code,
        );
      expect(codes(true)).not.toContain(NINJA);
      expect(codes(false)).toContain(NINJA);
      if (name === "equip") expect(codes(true)).toContain(SHURIKEN);
    });

  it("on the second screen", () => {
    const side = (monsters) => ({
      monsters,
      spells: [],
      hand: [],
      grave: [],
    });
    const project = (masked) =>
      duelProjection(
        {
          players: [
            side([]),
            side([{ code: NINJA, position: FACE_UP_ATTACK, masked }]),
          ],
        },
        { describe: (code) => ({ name: String(code), type: "" }) },
      );
    expect(project(true).enemyField).toEqual([]);
    expect(project(true).enemyFacedown).toBe(1);
    expect(project(false).enemyField).toHaveLength(1);
  });
});

describe("opponent screen hover card at 200% UI Scale", () => {
  const ZOOM = 2,
    WINDOW = { width: 1700, height: 956 };
  // A zoomed page as Chromium reports it: rects in window pixels, styles in page pixels.
  async function placed(chip, card) {
    vi.resetModules();
    const listeners = {};
    let tip;
    const windowRect = (r) => ({
      ...r,
      right: r.left + r.width,
      bottom: r.top + r.height,
    });
    vi.stubGlobal("innerWidth", WINDOW.width);
    vi.stubGlobal("innerHeight", WINDOW.height);
    vi.stubGlobal("addEventListener", () => {});
    vi.stubGlobal("document", {
      documentElement: { style: { zoom: String(ZOOM) } },
      addEventListener: (name, fn) => (listeners[name] = fn),
      createElement: () => ({
        style: {},
        classList: { toggle() {} },
        setAttribute() {},
        addEventListener() {},
        remove() {},
        // The zoom probe (ui-zoom.js) is 100 page pixels wide; the card has its page size.
        getBoundingClientRect() {
          return this.className
            ? { width: card.width * ZOOM, height: card.height * ZOOM }
            : { width: 100 * ZOOM };
        },
      }),
      body: { append: (el) => el.className && (tip = el) },
    });
    const { installRouteRelicHover } =
      await import("../../android/web/src/campaign/route-relic-hover.js");
    installRouteRelicHover({ active: () => true, detail: () => "relic" });
    listeners.pointerover({
      pointerType: "mouse",
      target: {
        closest: () => ({
          dataset: { relic: "x" },
          getBoundingClientRect: () => windowRect(chip),
        }),
      },
    });
    const scale = Number(/scale\((.+)\)/.exec(tip.style.transform)?.[1] ?? 1);
    const left = parseFloat(tip.style.left),
      top = parseFloat(tip.style.top);
    return {
      left,
      top,
      right: left + card.width * scale,
      bottom: top + card.height * scale,
    };
  }
  const inside = (r) => {
    expect(r.left).toBeGreaterThanOrEqual(0);
    expect(r.top).toBeGreaterThanOrEqual(0);
    expect(r.right).toBeLessThanOrEqual(WINDOW.width / ZOOM);
    expect(r.bottom).toBeLessThanOrEqual(WINDOW.height / ZOOM);
  };
  const chipAt = (top) => ({ left: 100, top, width: 92, height: 92 });
  it("stays on the screen for the top and the bottom relic", async () => {
    inside(await placed(chipAt(315), { width: 280, height: 400 }));
    inside(await placed(chipAt(860), { width: 280, height: 400 }));
  });
  it("shrinks a card taller than the window", async () => {
    inside(await placed(chipAt(500), { width: 280, height: 700 }));
  });
});

describe("Chain sometimes with several Set cards", () => {
  const meta = json("android/web/public/content.json"),
    scripts = json("android/web/public/scripts.json");
  const byName = new Map(meta.cards.map((c) => [c.name, c])),
    byId = new Map(meta.cards.map((c) => [c.id, c]));
  const asks = (names, timing, phase, chain = [], turnPlayer = 1) =>
    chainWindowAllowed(
      {
        player: 0,
        hint_timing: timing,
        hint_timing_other: timing,
        selects: names.map((name) => ({
          code: byName.get(name).id,
          controller: 0,
          location: L.SZONE,
          sequence: 1,
          position: 10,
          description: "0",
        })),
      },
      "sometimes",
      chain,
      {
        card: (id) => byId.get(id),
        script: (id) => scripts[`c${id}.lua`] || "",
        phase,
        turnPlayer,
        attackers: 1,
      },
    );
  const DRAW = 1,
    STANDBY = 2,
    MAIN = 4,
    BATTLE = 8;
  const equips = ["Kunai with Chain", "Blast with Chain", "Plant Food Chain"];
  it("does not ask for equip Traps in quiet steps", () => {
    expect(asks(equips, Timing.DRAW_PHASE, DRAW)).toBe(false);
    expect(asks(equips, Timing.STANDBY_PHASE, STANDBY)).toBe(false);
    expect(asks(equips, Timing.SSET, MAIN)).toBe(false);
    expect(asks(equips, Timing.BATTLE_START, BATTLE)).toBe(false);
  });
  it("still asks at an attack, in the Damage Step, at a Summon and in a chain", () => {
    expect(asks(equips, Timing.ATTACK, BATTLE)).toBe(true);
    expect(asks(equips, Timing.DAMAGE_STEP, BATTLE)).toBe(true);
    expect(asks(equips, Timing.SUMMON, MAIN)).toBe(true);
    expect(asks(equips, 0, MAIN, [{}])).toBe(true);
  });
  it("answers the opponent's moves on your turn, not your own", () => {
    const all = equips,
      set = { controller: 0, location: L.SZONE, sequence: 1 };
    expect(asks(all, Timing.SUMMON, MAIN, [], 0)).toBe(false);
    expect(asks(all, 0, MAIN, [{ controller: 0 }], 0)).toBe(false);
    expect(asks(all, 0, MAIN, [{ controller: 1 }], 0)).toBe(true);
    expect(asks(all, 0, MAIN, [{ controller: 0, targets: [set] }], 0)).toBe(
      true,
    );
    expect(asks(all, Timing.ATTACK, BATTLE, [], 0)).toBe(true);
  });
  it("still asks when another Set card has its moment", () => {
    const both = ["Blast with Chain", "Mystical Space Typhoon"];
    expect(asks(both, Timing.END_PHASE, 512)).toBe(true);
    expect(asks(both, Timing.STANDBY_PHASE, STANDBY)).toBe(false);
  });
});

describe("card marks shared by every character", () => {
  const settings = () => ({
    characterSettings: {
      0: { marks: { 1: 1, 2: 1 } },
      3: { marks: { 2: -1, 4: -1 }, perLoadout: true },
    },
  });
  it("starts from what the characters saved and leaves their own lists alone", () => {
    const s = settings();
    setSharedMarks(s, true);
    expect(characterSettings(s, SHARED_MARKS).marks).toEqual({ 1: 1, 4: -1 });
    expect(marksKey(s, 3, 1)).toBe(SHARED_MARKS);
    expect(keepsRunMarks(s, 7)).toBe(true);
    setSavedMark(s, marksKey(s, 7, 0), 9, 1);
    expect(characterSettings(s, SHARED_MARKS).marks[9]).toBe(1);
    setSharedMarks(s, false);
    expect(marksKey(s, 3, 1)).toBe("3@1");
    expect(keepsRunMarks(s, 7)).toBe(false);
    expect(characterSettings(s, 0).marks).toEqual({ 1: 1, 2: 1 });
  });
  it("shows the switch and edits the shared list from a character's settings", () => {
    const s = settings();
    expect(characterPane(s, 0, "Yugi")).toContain("data-shared-marks");
    setSharedMarks(s, true);
    const pane = characterPane(s, 0, "Yugi", undefined, undefined, ["A", "B"]);
    expect(pane).toContain(
      `data-do="char-marks-edit" data-char-index="${SHARED_MARKS}"`,
    );
    expect(pane).not.toContain("data-char-keep-marks");
    expect(pane).not.toContain("data-char-per-loadout");
  });
});

describe("the window for picking a number (Roulette Barrel, Divine Gambler)", () => {
  const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
  it("sits below the field and has the larger View field button", () => {
    expect(read("android/web/mobile.js")).toMatch(
      /pending\.type === M\.ANNOUNCE_NUMBER \? " number-prompt" : ""/,
    );
    const css = read("android/web/mobile.css");
    expect(css).toMatch(
      /\.duel-main > \.prompt\.number-prompt \{\s*top: auto;\s*bottom: 2%/,
    );
    expect(css).toMatch(
      /\.prompt\.number-prompt > \.view-field-button \{\s*min-height: 36px/,
    );
  });
});
