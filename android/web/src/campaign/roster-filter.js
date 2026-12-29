// Filter row and search field over the duelists on New Run's character screen (user, 2026-12-25, UI ideas 9.3), for
// players whose mods add duelists (user, 2026-12-26). A filter keeps the asked duelists bright and dims the others a
// little; a search hides the ones whose name does not match. Imported by mobile.js.
// CSS does the dimming: .roster[data-filter] against .portrait[data-standing] (styles/mobile/_04-character-select.scss).
import { nameMatches, rosterSearchField } from "../replays/cpu-setup-view.js";
import { hasReliclessClear } from "./difficulty-preference.js";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "open", label: "Not cleared" },
  { id: "cleared", label: "Cleared" },
  { id: "locked", label: "Locked" },
];

// Whether a mod added a duelist to the character screen; without one the page has neither filters nor a search field.
export const hasModDuelists = (content) =>
  content.playable.some((id) => content.characters[id].mod_key);

// Which filter a duelist belongs to: "locked", "cleared" (a full run won on any Challenge Level) or "open".
export function duelistStanding(profile, character) {
  if (!profile.unlocked.includes(character)) return "locked";
  const beaten = profile.character_levels?.[character] ?? -1;
  return beaten >= 0 || hasReliclessClear(profile, character)
    ? "cleared"
    : "open";
}

// The row: the filters, each with how many duelists it keeps, and the search field.
export function rosterFilterMarkup(profile, characters) {
  const standings = characters.map((id) => duelistStanding(profile, id)),
    count = (filter) =>
      filter === "all"
        ? standings.length
        : standings.filter((standing) => standing === filter).length;
  return `<div class="roster-tools"><div class="roster-filters" role="group" aria-label="Filter duelists">${FILTERS.map(
    ({ id, label }) =>
      `<button type="button" data-do="roster-filter" data-filter="${id}" aria-pressed="${id === "all"}">${label} <small>${count(id)}</small></button>`,
  ).join("")}</div>${rosterSearchField("", "Search duelists")}</div>`;
}

// Below the portraits; shown by searchRosterDuelists when no name matches.
export const ROSTER_EMPTY =
  '<p class="roster-empty" hidden>Nothing matches this search.</p>';

// Shows the filter of the pressed button on its roster.
export function applyRosterFilter(button) {
  const { filter } = button.dataset,
    layout = button.closest(".char-layout");
  for (const other of layout.querySelectorAll(".roster-filters button"))
    other.setAttribute("aria-pressed", String(other === button));
  layout.querySelector(".roster").dataset.filter = filter;
}

// Hides the duelists whose name does not match what the search field says.
export function searchRosterDuelists(field, content) {
  const roster = field.closest(".char-layout").querySelector(".roster"),
    query = field.value.trim();
  let found = 0;
  for (const tile of roster.querySelectorAll(".portrait")) {
    const { name } = content.characters[tile.dataset.character];
    tile.hidden = !!query && !nameMatches(name, query);
    if (!tile.hidden) found++;
  }
  roster.querySelector(".roster-empty").hidden = found > 0;
  roster.scrollTop = 0;
}
