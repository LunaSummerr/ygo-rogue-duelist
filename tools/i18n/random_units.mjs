// The clauses of randomized card texts, for their translation table (2026-11-29; android/web/src/cards/random-text.js).
//   python/python.exe -B tools/i18n/random_corpus.py 100000 <corpus.json>
//   runtime/ai/node.exe tools/i18n/random_units.mjs <corpus.json> [more corpora...]
//   runtime/ai/node.exe tools/i18n/random_units.mjs --check <corpus.json> [more corpora...]
// Writes data/i18n/random/units.json: [{key, count, example}] most used first, every clause the corpora hold (Normal
// Monsters' texts are left out: they are real cards' own texts, translated whole). A key already in units.json keeps its
// place even when no corpus has it now, so a translation is never orphaned by a smaller run. A new clause that every
// language can already put together from its parts (random-compose.js) is left out: it needs no translation.
// --check writes nothing: it lists the clauses a language cannot show and fails when there are any. It also takes the
// batches of tools/randomizer_audit_cards.py.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);
const { clauses, translateLine } = await import(
  pathToFileURL(path.join(ROOT, "android/web/src/cards/random-text.js")).href
);
const OUT = path.join(ROOT, "assets/data/i18n/random/units.json");
const TABLES = path.join(ROOT, "android/web/public/i18n/random");

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const isCheck = process.argv[2] === "--check";
const corpora = process.argv.slice(isCheck ? 3 : 2);
const tables = fs
  .readdirSync(TABLES)
  .filter((name) => name.endsWith(".json"))
  .map((name) => [
    path.basename(name, ".json"),
    readJson(path.join(TABLES, name)),
  ]);

// Clauses every language has in its table: only a line with another one needs a closer look.
const translated = new Set(
  Object.keys(tables[0][1].units).filter((key) =>
    tables.every(([, table]) => table.units[key]),
  ),
);

// The cards of a corpus (tools/i18n/random_corpus.py) or of an audit batch (tools/randomizer_audit_cards.py).
const cardsOf = (corpus) =>
  corpus.cards?.map(({ card }) => ({
    desc: card.desc,
    normal: card.randomized?.frame === "normal",
  })) ?? corpus;

const missing = new Map(); // clause -> languages that can neither look it up nor put it together
function findMissing(line) {
  for (const [lang, table] of tables)
    translateLine(line, table, undefined, (key) => {
      if (!missing.has(key)) missing.set(key, new Set());
      missing.get(key).add(lang);
    });
}

const units = new Map();
for (const file of corpora) {
  for (const card of cardsOf(readJson(file))) {
    if (card.normal) continue;
    for (const line of String(card.desc || "").split("\n")) {
      if (!/[A-Za-z]/.test(line)) continue;
      const parts = clauses(line);
      if (parts.some((c) => !translated.has(c.key))) findMissing(line);
      for (const c of parts) {
        const u = units.get(c.key);
        if (u) u.count++;
        else
          units.set(c.key, {
            key: c.key,
            count: 1,
            example: line.length > 400 ? line.slice(0, 400) + "…" : line,
          });
      }
    }
  }
}
if (isCheck) {
  for (const [key, langs] of missing) console.log(`${[...langs]}: ${key}`);
  console.log(`${units.size} clauses, ${missing.size} without a translation`);
  process.exit(missing.size ? 1 : 0);
}
for (const key of units.keys())
  if (!translated.has(key) && !missing.has(key)) units.delete(key);
if (fs.existsSync(OUT))
  for (const old of readJson(OUT))
    if (!units.has(old.key)) units.set(old.key, { ...old, count: 0 });
const list = [...units.values()].sort(
  (a, b) => b.count - a.count || a.key.localeCompare(b.key),
);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(
  OUT,
  "[\n" + list.map((u) => JSON.stringify(u)).join(",\n") + "\n]\n",
);
const total = list.reduce((s, u) => s + u.count, 0);
console.log(
  `${list.length} clauses (${total} uses) -> ${path.relative(ROOT, OUT)}`,
);
