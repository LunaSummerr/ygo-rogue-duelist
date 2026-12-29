// Clauses of randomized cards that are put together from other clauses (2026-12-26). randomizer.py joins conditions
// ("if A and B:"), costs ("Discard 1 card and pay 500 LP;") and actions ("destroy it, draw 1 card, then") freely, so
// their combinations have no end and a table never holds them all. Their parts are in the table: this cuts a clause the
// table lacks into those parts and joins their translations the way the language does.
// The joining words come from data/i18n/random/grammar.json (docs/i18n/README.md, "Randomized cards"), shipped as
// table.grammar. No DOM here: random-text.js calls it in the game, the tools and the tests.

const CONDITION = /^(Activate only if|If|if) (.+)([.:,])$/;
const CONDITIONAL_EFFECT = /^(?:While|If) (.+)$/;
const COIN_CALL = /^If you call it (right|wrong), (.+)$/;
const YOU_CAN = "You can ";
const THEN = ", then";
const IF_YOU_DO = ", and if you do,";
// How a clause closes, the longer ways first.
const CLOSINGS = [IF_YOU_DO, THEN, ";", ".", ":", ","];
// A sentence about something ("it gains 500 ATK"), not an order ("destroy it"): German joins the two differently.
const STATEMENT =
  /^(?:it|its|this|that|the|your|you|each|both|all|they|neither|either|monsters)\b/i;

const flipCase = (text) => {
  const first = text.charAt(0);
  const flipped =
    first === first.toLowerCase() ? first.toUpperCase() : first.toLowerCase();
  return flipped + text.slice(1);
};
const startsUpper = (text) => /^[A-Z]/.test(text);

// Every way to cut a text in two at a separator: [[before, after], …], the longest first part first.
function cuts(text, separator) {
  const found = [];
  let at = text.lastIndexOf(separator);
  while (at > 0) {
    found.push([text.slice(0, at), text.slice(at + separator.length)]);
    at = text.lastIndexOf(separator, at - 1);
  }
  return found;
}

// text: one English clause with its values and closing mark. grammar: the language's joining words. lookup(text): the
// table's translation of a whole clause, values filled in, or undefined. Returns undefined when a part is unknown.
export function composeClause(text, grammar, lookup) {
  const { locale } = grammar;
  const keepsCapital = new Set(grammar.capitals);
  const upperFirst = (local) =>
    local.charAt(0).toLocaleUpperCase(locale) + local.slice(1);
  const lowerFirst = (local) => {
    const [word] = local.match(/^\p{L}+/u) ?? [""];
    const isAbbreviation = word.length > 1 && word === word.toUpperCase();
    return isAbbreviation || keepsCapital.has(word)
      ? local
      : local.charAt(0).toLocaleLowerCase(locale) + local.slice(1);
  };
  const strip = (local, patterns) => {
    for (const pattern of patterns) {
      const shorter = local.replace(new RegExp(pattern, "u"), "");
      if (shorter !== local) return shorter;
    }
    return local;
  };

  // A whole clause, also when the table has it with the other case of its first letter.
  const whole = (clause) => {
    const local = lookup(clause);
    if (local !== undefined) return local;
    const flipped = lookup(flipCase(clause));
    if (flipped === undefined) return undefined;
    return startsUpper(clause) ? upperFirst(flipped) : lowerFirst(flipped);
  };

  // A clause without its closing, ready for another one to follow it. Japanese, Korean and Chinese change the verb for
  // that, so only their ", then" wording will do, or a whole sentence.
  const phrase = (body) => {
    for (const closing of grammar.phraseFrom) {
      const local = whole(body + closing);
      if (local !== undefined) return strip(local, grammar.strip[closing]);
    }
    return undefined;
  };
  const close = (body, closing) => {
    const local = whole(body + closing);
    if (local !== undefined) return local;
    if (closing === ":" || closing === ",") {
      const other = whole(body + (closing === ":" ? "," : ":"));
      return other && strip(other, ["[,:،，、]$"]) + grammar.close[closing];
    }
    const sentence = whole(body + ".");
    if (sentence !== undefined && grammar.afterSentence[closing] !== undefined)
      return strip(sentence, ["[.。]$"]) + grammar.afterSentence[closing];
    if (grammar.close[closing] === undefined) return undefined;
    const open = phrase(body);
    return open === undefined ? undefined : open + grammar.close[closing];
  };

  // The later parts of a "You can …" clause: the same wording without a second "you can".
  const laterPart = (part, youCan, translate) => {
    const able = youCan ? translate(YOU_CAN + part) : undefined;
    const local =
      able === undefined ? translate(part) : strip(able, [grammar.youCan]);
    return local === undefined ? undefined : lowerFirst(local);
  };
  // Parts joined by ", " and " and ": each one but the last as a phrase, the last with the closing.
  const list = (body, closing, youCan, isFirst = true) => {
    const translatePart = (part, translate) =>
      isFirst
        ? translate(youCan ? YOU_CAN + part : part)
        : laterPart(part, youCan, translate);
    const last = isFirst
      ? undefined
      : translatePart(body, (part) => close(part, closing));
    if (last !== undefined) return last;
    for (const separator of [" and ", ", "]) {
      for (const [before, after] of cuts(body, separator)) {
        const isCost = separator === " and ";
        const first = translatePart(before, phrase);
        if (first === undefined) continue;
        const rest = list(after, closing, youCan, false);
        if (rest === undefined) continue;
        const opening =
          isCost && youCan ? strip(first, grammar.youCanBeforeAnd) : first;
        return isCost
          ? joinAnd(opening, rest, grammar.and)
          : opening + grammar.comma + rest;
      }
    }
    return undefined;
  };

  // "y" becomes "e" before an i sound, "que il" becomes "qu'il": [pattern of what follows, joining word], first match.
  const joinAnd = (before, after, words) => {
    const [, word] = words.find(([pattern]) =>
      new RegExp(pattern, "iu").test(after),
    );
    return before + word + after;
  };

  // A condition without its frame: "if you control a monster:" -> "du ein Monster kontrollierst".
  const bareCondition = (condition) => {
    const local = whole(`if ${condition}:`);
    return local === undefined
      ? undefined
      : lowerFirst(strip(strip(local, grammar.if.end), grammar.if.start));
  };
  const beforeAnotherCondition = (bare) => {
    for (const [pattern, ending] of grammar.conditionBeforeAnd)
      if (new RegExp(pattern, "u").test(bare))
        return bare.replace(new RegExp(pattern, "u"), ending);
    return bare;
  };
  const conditions = (body) => {
    const single = bareCondition(body);
    if (single !== undefined) return single;
    for (const separator of [" and ", ", "]) {
      for (const [before, after] of cuts(body, separator)) {
        const first = bareCondition(before);
        const rest = first === undefined ? undefined : conditions(after);
        if (rest !== undefined)
          return joinAnd(
            beforeAnotherCondition(first),
            rest,
            grammar.andCondition,
          );
      }
    }
    return undefined;
  };
  const frame = (bare, name) => {
    const [, pattern] = grammar.frames[name].find(([start]) =>
      new RegExp(start, "iu").test(bare),
    );
    return pattern.replace("{c}", () => bare);
  };

  const effectAfter = (lead, effect, local) =>
    STATEMENT.test(effect)
      ? lead + grammar.beforeStatement + upperOrLower(local)
      : lead + grammar.beforeOrder + lowerFirst(local);
  const upperOrLower = (local) =>
    grammar.beforeStatement.startsWith(":")
      ? upperFirst(local)
      : lowerFirst(local);

  const fromCondition = () => {
    const match = CONDITION.exec(text);
    if (!match) return undefined;
    const [, opening, body, closing] = match;
    const isActivation = opening === "Activate only if";
    if (isActivation !== (closing === ".")) return undefined;
    const bare = conditions(body);
    if (bare === undefined) return undefined;
    if (isActivation) return frame(bare, "onlyIf");
    const local = frame(bare, "if") + grammar.close[closing];
    return opening === "If" ? upperFirst(local) : local;
  };
  // "While A, B." and "If A, you can B.": the condition, then a sentence of its own.
  const fromConditionalEffect = () => {
    const match = CONDITIONAL_EFFECT.exec(text);
    if (!match) return undefined;
    for (const [condition, effect] of cuts(match[1], ", ")) {
      const bare = conditions(condition);
      const local = bare === undefined ? undefined : whole(flipCase(effect));
      if (local !== undefined)
        return effectAfter(upperFirst(frame(bare, "if")), effect, local);
    }
    return undefined;
  };
  const fromCoinCall = () => {
    const match = COIN_CALL.exec(text);
    if (!match) return undefined;
    const [, side, effect] = match;
    const local = whole(effect) ?? fromList(effect);
    return local && effectAfter(grammar.coinCall[side], effect, local);
  };
  const fromList = (clause = text) => {
    const closing = CLOSINGS.find((mark) => clause.endsWith(mark));
    if (!closing) return undefined;
    const body = clause.slice(0, -closing.length);
    const local = close(body, closing);
    if (local !== undefined) return local;
    const youCan = body.startsWith(YOU_CAN);
    return list(youCan ? body.slice(YOU_CAN.length) : body, closing, youCan);
  };
  // The last resort for "You can …" when only the order is known: "You can apply this effect: Destroy it."
  const fromOrder = () => {
    if (!text.startsWith(YOU_CAN)) return undefined;
    const order = upperFirst(text.slice(YOU_CAN.length));
    if (STATEMENT.test(order) || !/[.,]|then$/.test(order)) return undefined;
    const local = whole(order) ?? fromList(order);
    return local && grammar.youCanApply.replace("{e}", () => upperFirst(local));
  };
  // Fusion Materials: "1 Dragon monster + 2 Normal Monsters".
  const fromMaterials = () => {
    const parts = text.split(" + ");
    if (parts.length < 2) return undefined;
    const locals = parts.map((part) => lookup(part));
    return locals.includes(undefined) ? undefined : locals.join(grammar.plus);
  };

  return (
    fromMaterials() ??
    fromCoinCall() ??
    fromCondition() ??
    fromList() ??
    fromConditionalEffect() ??
    fromOrder()
  );
}
