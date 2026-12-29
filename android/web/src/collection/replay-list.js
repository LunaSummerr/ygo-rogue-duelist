// Collection > Replays (user, 2026-12-28): every duel kept on this device as a small "duelist vs. duelist" picture with its
// date and time below and a share button in its top right corner. Drawn by mobile.js (renderReplays).
import { t } from "../core/i18n.js";
import { replayTeams } from "../replays/replay-files.js";
const UNKNOWN_SPRITE = "time-wizard.png";
const shareIcon =
  '<svg class="navigation-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="2.8"/><circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="19" r="2.8"/><path d="m8.5 10.6 7-4.1M8.5 13.4l7 4.1"/></svg>';
// One side of the picture: its duelist, or both partners of a Tag Duel.
const sideMarkup = (ids, characters, esc) =>
  `<span class="replay-side">${ids
    .map(
      (id) =>
        `<img loading="lazy" src="assets/${esc(characters[id]?.sprite || UNKNOWN_SPRITE)}" alt="">`,
    )
    .join("")}</span>`;
// rows: replays.js replayRows(). characters: id -> duelist. language: for the date.
export function replayTiles(rows, { characters, esc, language }) {
  const when = new Intl.DateTimeFormat(language || undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return rows
    .map((row) => {
      const teams = replayTeams(row.meta) || [[null], [null]],
        names = teams.map((side) =>
          side
            .map((id) => t(characters[id]?.name || "Unknown duelist"))
            .join(", "),
        ),
        date = when.format(new Date(row.at)),
        label = esc(`${names.join(" vs. ")}, ${date}`),
        id = `data-replay="${esc(row.id)}"`;
      return `<article class="replay-tile"><button class="replay-watch" data-do="watch-replay" ${id} aria-label="${label}" title="${esc(names.join(" vs. "))}"><span class="replay-poster">${teams.map((side) => sideMarkup(side, characters, esc)).join("")}<b aria-hidden="true">VS</b></span><time data-no-i18n datetime="${new Date(row.at).toISOString()}">${esc(date)}</time></button><button class="navigation-icon-button replay-share" data-do="share-replay" ${id} aria-label="Share replay" title="Share replay">${shareIcon}</button></article>`;
    })
    .join("");
}
