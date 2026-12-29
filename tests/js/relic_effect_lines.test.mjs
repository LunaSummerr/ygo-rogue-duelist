// Fused relic texts one effect per line (itch SardineBoy; user, review Dec 25b): effect-lines.effectSentences splits a
// relic text into sentences, in English and in the translated scripts (Japanese/Chinese "。").
import { describe, expect, it } from "vitest";
import { effectSentences } from "../../android/web/src/relics/effect-lines.js";

describe("fused relic effect lines", () => {
  it("one line per sentence, decimals and quotes kept whole", () => {
    expect(
      effectSentences(
        'Machine monsters you control gain 600 ATK. Each time it battles: Add 1 "Metalmorph" to your hand. Gain 1.5x LP.',
      ),
    ).toEqual([
      "Machine monsters you control gain 600 ATK.",
      'Each time it battles: Add 1 "Metalmorph" to your hand.',
      "Gain 1.5x LP.",
    ]);
  });

  it("Japanese and Chinese sentences split at 。", () => {
    const english =
      "Your Harpie monsters gain 800 ATK. Each turn, they are not destroyed.";
    expect(
      effectSentences(
        english,
        () =>
          "自分の「ハーピィ」モンスターの攻撃力は800アップする。各ターン、破壊されない。",
      ),
    ).toEqual([
      "自分の「ハーピィ」モンスターの攻撃力は800アップする。",
      "各ターン、破壊されない。",
    ]);
  });

  it("no break after a one-letter abbreviation or inside quotes", () => {
    expect(
      effectSentences(
        'Füge 1 Karte, die „Blauäugiger w. Drache“ nennt, hinzu. Einmal pro Spielzug: Ziehe 1. Add "Mr. Volcano". Gain 500 LP.',
      ),
    ).toEqual([
      "Füge 1 Karte, die „Blauäugiger w. Drache“ nennt, hinzu.",
      "Einmal pro Spielzug: Ziehe 1.",
      'Add "Mr. Volcano".',
      "Gain 500 LP.",
    ]);
  });

  it("a translation with more sentences keeps the English lines", () => {
    const english =
        "Monsters you control gain 100 ATK for each banished card. Each time it inflicts battle damage: You can target 1 card in either GY; banish it.",
      chinese =
        "自己场上的怪兽的攻击力上升除外的卡数量×100。自己怪兽给与对方战斗伤害时，可以以双方墓地1张卡为对象发动。那张卡除外。";
    expect(effectSentences(english, () => chinese)).toEqual([
      "自己场上的怪兽的攻击力上升除外的卡数量×100。",
      "自己怪兽给与对方战斗伤害时，可以以双方墓地1张卡为对象发动。那张卡除外。",
    ]);
  });

  it("no break inside brackets", () => {
    expect(effectSentences("Lose 500 LP (e.g. 1000. 1500). Draw 1.")).toEqual([
      "Lose 500 LP (e.g. 1000. 1500).",
      "Draw 1.",
    ]);
  });

  it("a one-sentence text stays one line", () => {
    expect(
      effectSentences("Zombie monsters you control gain 1200 ATK."),
    ).toHaveLength(1);
  });
});
