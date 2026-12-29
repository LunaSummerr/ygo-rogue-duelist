// Parts of the duel setup screen of Watch CPU duel and Free Duels (cpu-viewer.js, sandbox-setup.js): the search field
// above the duelists and Watch CPU duel's match-up poster (user, 2026-12-25, UI ideas 61.1 and 62.1).
import { foldSearch, t } from "../core/i18n.js";
// Escapes text for HTML.
const esc = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
// Whether every word of the query is in the name, in English or as the screen shows it (translated names and the
// original Japanese ones). Case and accents are ignored.
export function nameMatches(name, query) {
  const shown = foldSearch(`${name} ${t(name)}`);
  return foldSearch(query)
    .split(/\s+/)
    .every((word) => shown.includes(word));
}
export const rosterSearchField = (query, label) =>
  `<input type="search" class="roster-search" data-roster-search placeholder="${label}" aria-label="${label}" value="${esc(query)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">`;
// Name of a CPU deck's tab, for decks without a label of their own.
const TIER_NAMES = ["Tier 1", "Tier 2", "Tier 3", "Endless"];
// "50 main deck cards · 3 Extra Deck".
export const deckSize = (deck) =>
  `${deck.main.length} main deck cards${deck.extra.length ? " · " + deck.extra.length + " Extra Deck" : ""}`;
// The tier buttons of a duelist's campaign decks.
export const tierTabs = (records, chosen, side) =>
  `<div class="cpu-tier-tabs">${records.map((record, tier) => `<button data-cpu="tier" data-side="${side}" data-tier="${tier}" class="${chosen === tier ? "active" : ""}" aria-pressed="${chosen === tier}">${esc(record.label || TIER_NAMES[tier] || "Deck")}</button>`).join("")}</div>`;
// The poster: both duelists against each other, each with their own deck below. Tapping a duelist's half makes the
// roster choose for that side. seats: [{side, label, active, character, own, records, tier, deck}] for sides 0 and 1.
export function matchPoster(seats) {
  const half = ({ side, label, active, character, own }) =>
      `<button class="cpu-poster-side ${active ? "active" : ""}" data-cpu="side" data-side="${side}" aria-pressed="${active}" aria-label="${label} · ${esc(own?.title || character.name)}"><img src="assets/${esc(character.sprite)}" alt=""><b class="cpu-seat">${label}</b></button>`,
    decks = ({ side, character, own, records, tier, deck }) =>
      `<section class="cpu-poster-deck"><h3>${esc(character.name)}</h3>${own ? `<p class="cpu-own-title"><strong>${esc(own.title)}</strong></p>` : tierTabs(records, tier, side)}<p>${deckSize(deck)}</p><button data-cpu="deck" data-side="${side}">Inspect deck</button>${own ? `<button data-cpu="clear-own" data-side="${side}">Use campaign deck</button>` : ""}</section>`;
  return `<div class="char-details cpu-match"><div class="cpu-poster">${seats.map(half).join("")}<b class="cpu-poster-vs" aria-hidden="true">VS</b></div><div class="cpu-poster-decks">${seats.map(decks).join("")}</div></div>`;
}
