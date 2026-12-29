// How much of a batch of randomized cards the translation tables of randomized cards cover (2026-12-26). A card whose
// text has a clause missing from a language's table shows that sentence in English (android/web/src/cards/random-text.js).
//   runtime/ai/node.exe tools/i18n/random_coverage.mjs <cards.json> [--out missing.json] [--top 40]
// cards.json: tools/randomizer_audit/cards.py output ({cards: [{card: {desc}}]}) or tools/i18n/random_corpus.py output
// ([{desc, normal}]). Prints, per language, the share of cards with at least one missing clause, then the missing
// clauses most cards need. --out writes every missing clause with its count, the languages it is missing from and an
// example line.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const TABLES = path.join(ROOT, "android/web/public/i18n/random");
const { clauses, translateText } = await import(
  pathToFileURL(path.join(ROOT, "android/web/src/cards/random-text.js")).href
);
const DEFAULT_TOP = 40;
const EXAMPLE_LENGTH = 300;

const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};
const input = args.find(
  (arg, at) => !arg.startsWith("--") && !args[at - 1]?.startsWith("--"),
);
const top = Number(option("--top") ?? DEFAULT_TOP);

/** The English texts of the batch, Normal Monsters left out (their text is a real card's own, translated whole). */
function textsOf(file) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const list = Array.isArray(data)
    ? data
    : data.cards.map((entry) => entry.card);
  return list
    .filter((card) => !card.normal && /[A-Za-z]/.test(card.desc || ""))
    .filter((card) => !(card.data && card.data.type === NORMAL_MONSTER))
    .map((card) => card.desc);
}
const NORMAL_MONSTER = 0x11;

const languages = fs
  .readdirSync(TABLES)
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replace(/\.json$/, ""))
  .sort();
const texts = textsOf(input);
const missing = new Map(); // key -> {key, cards: Set of text indices, languages: Set, example}
const perLanguage = {};
for (const language of languages) {
  const table = JSON.parse(
    fs.readFileSync(path.join(TABLES, `${language}.json`), "utf8"),
  );
  let cardsMissing = 0;
  for (const [index, text] of texts.entries()) {
    const keys = new Set();
    translateText(
      text,
      table,
      () => undefined,
      (key) => keys.add(key),
    );
    if (keys.size) cardsMissing++;
    for (const key of keys) {
      const entry = missing.get(key) || {
        key,
        cards: new Set(),
        languages: new Set(),
        example: exampleLine(text, key),
      };
      entry.languages.add(language);
      entry.cards.add(index);
      missing.set(key, entry);
    }
  }
  perLanguage[language] = cardsMissing;
}

/** The line of a text that holds a clause. */
function exampleLine(text, key) {
  const line =
    text
      .split("\n")
      .find((candidate) => clauses(candidate).some((c) => c.key === key)) ||
    text;
  return line.length > EXAMPLE_LENGTH
    ? line.slice(0, EXAMPLE_LENGTH) + "…"
    : line;
}

// cards: the cards that need the clause, in any language
const list = [...missing.values()]
  .map((entry) => ({
    ...entry,
    cards: entry.cards.size,
    languages: [...entry.languages].sort(),
  }))
  .sort((a, b) => b.cards - a.cards || a.key.localeCompare(b.key));
console.log(`${texts.length} randomized texts (Normal Monsters left out)`);
for (const language of languages)
  console.log(
    `  ${language.padEnd(6)} ${perLanguage[language]} cards with a missing clause (${(
      (100 * perLanguage[language]) /
      Math.max(1, texts.length)
    ).toFixed(1)}%)`,
  );
console.log(`${list.length} different missing clauses; most needed:`);
for (const entry of list.slice(0, top))
  console.log(
    `  ${String(entry.cards).padStart(4)}  [${entry.languages.length === languages.length ? "all" : entry.languages.join(",")}] ${entry.key}`,
  );
const out = option("--out");
if (out) fs.writeFileSync(out, JSON.stringify(list, null, 1));
