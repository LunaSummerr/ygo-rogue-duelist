// The Mod Maker's "You can activate 1 of these effects" block (data/randomizer/mod-blocks.lua, section 8): each choice
// has a string id of its own, and the duel's Lua holds its words (Randomizer.ChoiceText) and how much it does
// (Randomizer.ChoiceScore). engine.js shows the words, and the CPU takes the choice that does the most.
import { keepEnglish } from "../core/i18n.js";

const FIRST_CHOICE = 1960010000n; // CHOICE_BASE in mod-blocks.lua
const LAST_CHOICE = FIRST_CHOICE + 100000n;
const MARK = "EFFECT_CHOICE";

export const isEffectChoice = (id) => {
  const number = BigInt(id ?? 0);
  return number >= FIRST_CHOICE && number < LAST_CHOICE;
};

// The Lua that answers with one choice's words and score.
const choiceProbe = (id) =>
  `if Randomizer and Randomizer.ChoiceText then Debug.Message("${MARK}\\t"..tostring(Randomizer.ChoiceScore[${id}] or 0).."\\t"..(Randomizer.ChoiceText[${id}] or "")) end`;

// {text, score} of a choice, asked once per duel (engine: a DuelEngine).
export function effectChoice(engine, id) {
  engine.effectChoices ||= new Map();
  const key = String(id);
  if (!engine.effectChoices.has(key)) {
    const line = engine
      .askLua("effect-choices.lua", choiceProbe(key))
      .find((text) => text.startsWith(MARK));
    const [, score = "0", words = ""] = (line || "").split("\t");
    const text = words.replace(/\s*\n\s*/g, " ");
    keepEnglish(text); // translated like the card's own text, as a whole
    engine.effectChoices.set(key, { text, score: Number(score) || 0 });
  }
  return engine.effectChoices.get(key);
}

// The CPU's pick (an index), or null for any other prompt. The player whose effect it is takes the choice that does the
// most for them; the other player, when they choose, the one that does the least.
export function pickEffectChoice(engine, options, player) {
  if (!options.length || !options.every(isEffectChoice)) return null;
  const scores = options.map((id) => effectChoice(engine, id).score);
  const best =
    (engine.effect?.player ?? player) === player
      ? Math.max(...scores)
      : Math.min(...scores);
  return scores.indexOf(best);
}
