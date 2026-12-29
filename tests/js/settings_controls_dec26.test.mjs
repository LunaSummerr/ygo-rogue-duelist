// Dec 26: the Settings tabs' new controls (UI ideas 78.3, 79.3, 80.2, 81.1): volume lines, changed settings, size steps
// and effect presets.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  isSoundLine,
  lineMuted,
  muteLine,
  settleLine,
  shownLevel,
  soundLineMarkup,
} from "../../android/web/src/audio/sound-lines.js";
import {
  EFFECT_PRESETS,
  VISUAL_EFFECTS,
  matchingPreset,
  presetSettings,
} from "../../android/web/src/ui/effect-options.js";
import { SETTINGS_RESET_KEYS } from "../../android/web/src/ui/settings-reset.js";
import {
  TEXT_SIZES,
  slideUiScale,
  textSizesFor,
  uiScaleMarkup,
} from "../../android/web/src/ui/size-steps.js";

// display-options.js works on a real page as soon as it loads; UI Scale only needs its range and what Auto means now.
vi.mock("../../android/web/src/ui/display-options.js", () => ({
  UI_SCALE_MIN: 50,
  UI_SCALE_MAX: 200,
  UI_SCALE_STEP: 5,
  autoUiScale: () => 100,
  uiScaleValue: (value) => (Number(value) >= 50 ? Number(value) : 0),
}));

const DEFAULTS = { master: 100, music: 40, sound: 30, voice: 30, menu: 30 };

describe("muting one volume line", () => {
  it("silences only that line and brings its volume back", () => {
    const settings = { master: 80, music: 65, sound: 20 };
    muteLine(settings, "music", true, DEFAULTS);
    expect(settings).toMatchObject({ master: 80, music: 0, sound: 20 });
    expect(lineMuted(settings, "music")).toBe(true);
    expect(shownLevel(settings, "music", DEFAULTS)).toBe(65);
    muteLine(settings, "music", false, DEFAULTS);
    expect(settings.music).toBe(65);
  });

  it("brings back the default when the line was at 0 before it could be remembered", () => {
    const settings = { menu: 0 };
    muteLine(settings, "menu", false, DEFAULTS);
    expect(settings.menu).toBe(30);
  });

  it("remembers the level a slider had before it was pulled down to 0", () => {
    const row = { dataset: { soundLine: "voice", level: "45" } },
      slider = { closest: () => row },
      settings = { voice: 0 };
    settleLine(slider, settings);
    expect(settings.unmuteVoice).toBe(45);
    settings.voice = 70;
    settleLine(slider, settings);
    expect(row.dataset.level).toBe(70);
  });

  it("draws the speaker as a switch for its line", () => {
    const on = soundLineMarkup({ music: 40 }, "music", "Music", "", DEFAULTS),
      off = soundLineMarkup({ music: 0 }, "music", "Music", "", DEFAULTS);
    expect(on).toContain('aria-pressed="false" aria-label="Mute"');
    expect(off).toContain('aria-pressed="true" aria-label="Unmute"');
    expect(off).toContain("line-muted");
  });

  it("resets the remembered levels with the Sound tab", () => {
    for (const line of Object.keys(DEFAULTS)) {
      expect(isSoundLine(line)).toBe(true);
      const settings = { [line]: 50 };
      muteLine(settings, line, true, DEFAULTS);
      for (const key of Object.keys(settings))
        expect(SETTINGS_RESET_KEYS.sound).toContain(key);
    }
  });
});

describe("text size", () => {
  it("offers five sizes", () => {
    expect(TEXT_SIZES).toHaveLength(5);
    expect(textSizesFor(110)).toEqual([80, 90, 100, 110, 125]);
  });
  it("keeps a size set with the old slider as a button of its own", () => {
    expect(textSizesFor(105)).toEqual([80, 90, 100, 105, 110, 125]);
    expect(textSizesFor(100)).toContain(105); // still there after trying another one
  });
});

describe("UI Scale", () => {
  it("is a slider that says when the game picks the scale", () => {
    expect(uiScaleMarkup(0)).toMatch(/value="100" data-value="0"/);
    expect(uiScaleMarkup(0)).toContain("<output>Auto (100%)</output>");
    expect(uiScaleMarkup(130)).toMatch(/value="130" data-value="130"/);
  });
  it("saves Auto at the slider's left end", () => {
    const slide = (value) => {
      const slider = { value, dataset: {}, nextElementSibling: {} };
      return [slideUiScale(slider), slider.nextElementSibling.textContent];
    };
    expect(slide(uiScaleMarkup(0).match(/min="(\d+)"/)[1])).toEqual([
      0,
      "Auto (100%)",
    ]);
    expect(slide("85")).toEqual([85, "85%"]);
  });
});

describe("effect presets", () => {
  const every = VISUAL_EFFECTS.map(([key]) => key),
    withoutVibration = every.filter((key) => key !== "vibration");
  it("each preset matches the switches it sets", () => {
    for (const [id] of EFFECT_PRESETS)
      for (const offered of [every, withoutVibration])
        expect(matchingPreset(presetSettings(id), offered)).toBe(id);
  });
  it("a single switch leaves no preset chosen", () => {
    expect(
      matchingPreset({ effectsOff: ["shiny"], spinEffects: true }, every),
    ).toBe(null);
    expect(matchingPreset({ effectsOff: [], spinEffects: false }, every)).toBe(
      null,
    );
  });
  it("a switch this device does not show does not count", () => {
    expect(
      matchingPreset({ effectsOff: ["vibration"] }, withoutVibration),
    ).toBe("everything");
  });
  it("Calm only turns off effects that exist", () => {
    for (const key of presetSettings("calm").effectsOff)
      expect(every).toContain(key);
  });
});

describe("changed settings", () => {
  const read = (path) =>
      readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"),
    source = read("android/web/src/ui/setting-defaults.js"),
    client = read("android/web/mobile.js"),
    storage = read("game/core/storage.py");
  const saved = [
    ...source
      .match(/const SAVED_CONTROLS = \{([\s\S]*?)\};/)[1]
      .matchAll(/"([^"]+)": "([^"]+)"/g),
  ];
  it("knows a default for every saved control it lists", () => {
    expect(saved.length).toBeGreaterThan(20);
    for (const [, , key] of saved)
      expect(storage).toMatch(new RegExp(`\\b${key}=`));
  });
  it("lists only controls the Settings screen draws", () => {
    const drawn =
      client +
      read("android/web/src/ui/size-steps.js") +
      read("android/web/src/audio/sound-lines.js");
    for (const [, selector] of saved) {
      const name = selector.replace(/^#|^\[|\]$/g, "");
      expect(drawn, selector).toMatch(new RegExp(`["\\s]${name}["\\s$=]`));
    }
  });
});
