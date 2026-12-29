// Used by relic-inspect.js. Fused relics (itch SardineBoy; user, review Dec 25b: "Keep it") show each effect on its own
// line; an English sentence is one effect. The text is translated whole (the tables hold whole relic texts), then split.
// Japanese, Chinese and Korean card wording often writes one effect as two sentences ("target 1 card. Banish it."), so a
// translation with more sentences than the English is grouped back into as many lines, each break put at the sentence
// end nearest the English one (by position in the text).
import { t } from "../core/i18n.js";

const SENTENCE_BREAK = /(?<=[.!])\s+(?=\S)|(?<=。)(?=\S)/;
// No break after a one-letter abbreviation (German „Blauäugiger w. Drache“), inside an open straight quote or brackets.
const ABBREVIATION_END = /(?:^|\s)\p{L}\.$/u;
// Japanese, Chinese and Korean: "... can be activated." is followed by what it does, in the same effect.
const ACTIVATION_CLAUSE =
  /(?:才能发动|可以发动|才能發動|可以發動|発動できる|対象にできる|为对象|為對象|발동할 수 있다)[。.]$/;
const count = (text, pattern) => (text.match(pattern) || []).length;
const unfinished = (text) =>
  ABBREVIATION_END.test(text) ||
  ACTIVATION_CLAUSE.test(text) ||
  count(text, /"/g) % 2 === 1 ||
  count(text, /[(（]/g) > count(text, /[)）]/g);
// Joins two pieces of one line: no space after a Japanese/Chinese full stop.
const join = (a, b) => (a.endsWith("。") ? a + b : `${a} ${b}`);

function sentences(text) {
  const lines = [];
  for (const piece of String(text).split(SENTENCE_BREAK)) {
    const last = lines.at(-1);
    if (last !== undefined && unfinished(last))
      lines[lines.length - 1] = join(last, piece);
    else lines.push(piece);
  }
  return lines;
}

// Where each line ends, as a share of the whole text (the last one, 1, left out).
const ends = (parts) => {
  const total = parts.reduce((sum, part) => sum + part.length, 0) || 1;
  let sum = 0;
  return parts.slice(0, -1).map((part) => (sum += part.length) / total);
};

// local's sentences grouped into english.length lines, a break at the sentence end nearest each English break.
function grouped(local, english) {
  const want = ends(english),
    have = ends(local),
    cuts = [];
  let from = 0;
  want.forEach((share, i) => {
    const last = have.length - (want.length - i); // leave room for the breaks still to place
    let best = from;
    for (let j = from; j <= last; j++)
      if (Math.abs(have[j] - share) < Math.abs(have[best] - share)) best = j;
    cuts.push(best);
    from = best + 1;
  });
  const lines = [];
  let start = 0;
  for (const cut of [...cuts, local.length - 1]) {
    lines.push(local.slice(start, cut + 1).reduce(join));
    start = cut + 1;
  }
  return lines;
}

// The relic text in the interface language, one entry per effect.
export function effectSentences(text, translate = t) {
  const english = sentences(text),
    local = sentences(translate(text) ?? text);
  return local.length > english.length ? grouped(local, english) : local;
}
