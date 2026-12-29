// The lookup of core/i18n.js against the real dictionaries of the 12 languages: which rule wins when several match, and
// that no line comes out half in English (Dec 26: the reward screen's "+8 Win without taking damage" did).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { coinScorecardMarkup } from "../../android/web/src/shop/coin-scorecard.js";

const TRANSLATED = [
  "de",
  "es",
  "fr",
  "it",
  "pt",
  "ja",
  "ko",
  "zh",
  "zh-tw",
  "ar",
  "tr",
  "id",
];
// The card named "7"; its Japanese name is the full-width digit, which numbers inside a sentence must not turn into.
const CARD_SEVEN = { id: 67048711, name: "7", desc: "" };

const dictionary = (lang) =>
  JSON.parse(
    readFileSync(
      new URL(`../../assets/data/i18n/ui/${lang}.json`, import.meta.url),
      "utf8",
    ),
  );

let i18n;
beforeAll(async () => {
  globalThis.MutationObserver ??= class {
    observe() {}
    disconnect() {}
  };
  globalThis.document ??= { documentElement: {}, body: null, title: "" };
  // The dictionaries themselves, not the bundles in public/i18n: those are only rebuilt at a release.
  globalThis.fetch = async (url) => ({
    ok: true,
    json: async () => ({
      ui: dictionary(/i18n\/(.+)\.json$/.exec(url)[1]),
      cards: { [CARD_SEVEN.id]: ["７", "", []] },
      setnames: {},
    }),
  });
  i18n = await import("../../android/web/src/core/i18n.js");
  i18n.attachContent({ cards: [CARD_SEVEN] });
});
const speak = (lang) => i18n.setLanguage(lang, { remember: false });

describe("coin bonuses of the reward screen", () => {
  // "{0} damage" and "{0} turns" match these lines too, with the label's first words as the value.
  const labels = [
    "Win without taking damage",
    "Exact lethal damage",
    "Win within 10 total turns",
  ];

  it.each(TRANSLATED)("%s: a label keeps its own translation", async (lang) => {
    await speak(lang);
    for (const label of labels) {
      const translation = dictionary(lang)[label];
      expect(translation, label).toBeTruthy();
      expect(translation).not.toBe(label);
      expect(i18n.t(`+8 ${label}`)).toBe(`+8 ${translation}`);
      expect(i18n.t(`+1,200 ${label}`)).toBe(`+1,200 ${translation}`);
    }
  });

  it("leaves battle text and plain amounts to their patterns", async () => {
    await speak("de");
    expect(i18n.t("+1,200 DAMAGE")).toBe("+1,200 SCHADEN");
    expect(i18n.t("+2 cards")).toBe("+2 Karten");
    // Korean writes the noun first, so a unit cannot simply follow the amount.
    await speak("ko");
    expect(i18n.t("+2 cards")).toBe("카드 +2장");
  });
});

describe("the coin window's note on slow wins", () => {
  // One text run with the three amounts filled in, read from the window itself.
  const note = /<p class="sc-note">(.+?)<\/p>/.exec(
    coinScorecardMarkup([{ label: "Win within 10 total turns", coins: 5 }]),
  )?.[1];

  it.each(TRANSLATED)("%s: is translated to its last word", async (lang) => {
    expect(note).toMatch(/7 after turn 10/);
    await speak(lang);
    const text = i18n.t(note);
    expect(text).not.toMatch(
      /Win by|each extra|costs|after turn|more per|Turns count|slow win/,
    );
    // Amounts and turns: 7 past turn 10, 12 past turn 20, 15 past turn 30.
    for (const number of ["7", "10", "12", "20", "15", "30"])
      expect(text).toContain(number);
  });

  it("names the turn before the amount where the language does, with plain digits", async () => {
    await speak("ja");
    expect(i18n.t(note)).toContain(
      "10ターン以降は7、20ターン以降は12、30ターン以降は15",
    );
  });
});

describe("texts that only some languages had", () => {
  const texts = [
    "Trade",
    "Leave duel",
    "Replays are kept in the game's own storage on this device. The Windows, Linux and Android apps also save each duel as a file in their Replays folder. Clearing the game's data deletes the replays kept in the game. They are only uploaded when you press Upload Replays or send a flag.",
    "{0} MB artwork read",
  ];

  it.each(TRANSLATED)("%s has them all", (lang) => {
    const entries = dictionary(lang);
    for (const text of texts) {
      expect(entries[text], text).toBeTruthy();
      expect(entries[text]).not.toBe(text);
    }
  });
});
