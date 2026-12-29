// The Duel log window: turns the engine's text log into tappable rows. A row whose text names cards shows their
// thumbnails and opens those cards. Imported by mobile.js (the "Duel log" dialog) and tested by test_effect_options.mjs.
// Rows are light blue for what the player did and light red for what the opponent did (user, 2026-12-25, UI idea 39.2).
// Classes used by mobile.css: duel-log, log-turn, log-action, log-event, log-loss, log-you, log-opponent, log-thumbs,
// log-text.
import { isBattleCause, lossPart } from "../engine/log-lines.js";
// Resolve only card names already present in the player-visible log text.
// Never consult hidden engine zones to enrich an entry.
// Per card list: the name->id map and the name regex, built once because logs are re-read on every open.
const indexes = new WeakMap();
const MAX_THUMBS = 3;
const TURN = /^Turn \d+ · /;
// Escapes regex characters so a card name can be matched literally.
const escapePattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const esc = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
// `codes`: the line's own cards when one is randomized (engine.js logCodes); they stand in for the real card of that name.
// Ids of the cards whose names appear in one log line. Names match only as whole words (letters/digits around them
// do not count) and the longest name wins, so "Dark Magician Girl" is not read as "Dark Magician".
export function logCards(text, cards, codes = null) {
  let index = indexes.get(cards);
  if (!index) {
    const names = new Map();
    for (const card of cards)
      if (card.name && !names.has(card.name)) names.set(card.name, card.id);
    index = {
      names,
      nameOf: new Map(cards.map((card) => [card.id, card.name])),
      pattern: new RegExp(
        "(^|[^\\p{L}\\p{N}])(" +
          [...names.keys()]
            .sort((a, b) => b.length - a.length)
            .map(escapePattern)
            .join("|") +
          ")(?=$|[^\\p{L}\\p{N}])",
        "gu",
      ),
    };
    indexes.set(cards, index);
  }
  index.pattern.lastIndex = 0;
  return [
    ...new Set(
      [...String(text).matchAll(index.pattern)].map(
        (match) =>
          (codes || []).find((code) => index.nameOf.get(code) === match[2]) ??
          index.names.get(match[2]),
      ),
    ),
  ];
}
// CSS class for who acted, from the line's first word ("You ..." or "Opponent ...").
const side = (text) =>
  /^You\b/.test(text)
    ? " log-you"
    : /^Opponent\b/.test(text)
      ? " log-opponent"
      : "";
// The same for lost LP, where the line starts with who lost them: an attack is the turn player's, an effect belongs to
// whoever activated its card. logs run from new to old, so what happened before line i comes after it. "" when unknown.
function lossSide(logs, i, cause) {
  if (!cause) return "";
  const older = logs.slice(i + 1);
  if (isBattleCause(cause)) {
    const turn = older.find((text) => TURN.test(text));
    return !turn
      ? ""
      : turn.endsWith("Your turn")
        ? " log-you"
        : " log-opponent";
  }
  return side(
    older.find((text) => /activates? /.test(text) && text.includes(cause)) ||
      "",
  );
}
// A row about lost LP: how much, then what did it.
function lossRow(logs, i, loss) {
  const cause = logs[i].slice(loss.length).replace(/^ · /, "");
  return `<p class="log-event log-loss${lossSide(logs, i, cause)}"><b>${esc(loss)}</b>${cause ? ` <span>${esc(cause)}</span>` : ""}</p>`;
}
// Up to three card pictures for a log row.
const thumbs = (ids, image) =>
  `<span class="log-thumbs">${ids
    .slice(0, MAX_THUMBS)
    .map(
      (id) => `<img src="${image(id)}" alt="" loading="lazy" decoding="async">`,
    )
    .join("")}</span>`;
// One log line as a row: a lost-LP line, a button when it names cards, else plain text.
function logRow(logs, i, cards, image, codes) {
  const text = logs[i];
  const loss = lossPart(text);
  if (loss) return lossRow(logs, i, loss);
  const ids = logCards(text, cards, codes?.[i]);
  return ids.length
    ? `<button class="log-action${side(text)}" data-do="log-action" data-cards="${ids.join(",")}">${image ? thumbs(ids, image) : ""}<span class="log-text">${esc(text)}</span><small>›</small></button>`
    : `<p class="log-event${side(text)}">${esc(text)}</p>`;
}
// HTML of the whole log. Lines like "Turn 3 · ..." become headings. `image(id)` gives a card picture URL, or null for
// no thumbnails. `codes[i]`: line i's own cards (engine.js logCodes). Rows with cards are buttons
// (data-do="log-action", data-cards="id,id") handled in mobile.js.
// The engine keeps the log newest first and writes "Turn N" when that turn starts, so in the list the turn's line
// comes after its own actions; each heading is moved above them (smoke test 2026-12-25: actions sat under the next
// turn's heading).
export function duelLogMarkup(logs, cards, image = null, codes = []) {
  let html = "",
    turnRows = "";
  logs.forEach((text, i) => {
    if (TURN.test(text)) {
      html += `<h4 class="log-turn">${esc(text)}</h4>${turnRows}`;
      turnRows = "";
    } else turnRows += logRow(logs, i, cards, image, codes);
  });
  html += turnRows;
  return `<div class="duel-log"><p class="log-help">Tap a highlighted action to read the cards involved.</p>${
    html || "<p>No actions yet.</p>"
  }</div>`;
}
