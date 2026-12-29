// The Tournament page before the start (Watch CPU duel and Free Duels; user, 2026-12-25, UI idea 63.3 "everything on one
// page"): size, mode, line-up, deck tier, the first round's duelists and Start tournament. It opens with a line-up
// already drawn, so one tap starts it. cpu-viewer.js handles the buttons; the bracket (cpu-tournament.js) takes over once
// the tournament has started.
import {
  DECK_TIERS,
  TOURNAMENT_SIZES,
  playerSizes,
  faceMarkup,
  filled,
  gearButton,
  isTag,
  isYou,
  pickerMarkup,
  settingsOf,
} from "./cpu-tournament.js";

// One settings row. Every button sets the setting `name` to its value ([value, text] pairs).
function row(label, name, options, chosen) {
  const button = ([value, text]) =>
    `<button type="button" data-cpu="t-set" data-set="${name}" data-value="${value}" class="${value === chosen ? "active" : ""}" aria-pressed="${value === chosen}">${text}</button>`;
  return `<div class="t-setup-row" role="group" aria-label="${label}"><b>${label}</b><span>${options.map(button).join("")}</span></div>`;
}
// Free Duels keeps its opponents drawn at random from every tier (user, Dec 13), so it has no line-up or tier row.
function settingRows(tournament, player) {
  const settings = settingsOf(tournament),
    sizes = player ? playerSizes : TOURNAMENT_SIZES;
  const rows = [
    row(
      settings.tag ? "Teams" : "Duelists",
      "size",
      sizes.map((size) => [size, size]),
      tournament.size,
    ),
    row(
      "Mode",
      "tag",
      [
        [false, "Single"],
        [true, "Tag Duel"],
      ],
      settings.tag,
    ),
  ];
  if (!player)
    rows.push(
      row(
        "Line-up",
        "lineup",
        [
          ["random", "Random"],
          ["choose", "Choose myself"],
        ],
        settings.lineup,
      ),
      row(
        "Deck tier",
        "deckTier",
        [...DECK_TIERS.map((tier) => [tier, tier]), ["", "Mixed"]],
        settings.deckTier,
      ),
    );
  return rows.join("");
}
// The first round, match by match: a tap on a slot chooses its duelist (in Free Duels only the player's own slot).
function lineup(tournament, content, player) {
  const face = (slot) =>
    faceMarkup(tournament, content, tournament.slots[slot], {
      slot: !player || isYou(tournament.slots[slot]) ? slot : null,
    });
  return Array.from(
    { length: tournament.size / 2 },
    (_, match) =>
      `<div class="t-pair">${face(2 * match)}<b aria-hidden="true">VS</b>${face(2 * match + 1)}</div>`,
  ).join("");
}
function lineupNote(tournament, player) {
  if (player)
    return isTag(tournament)
      ? "Tap your own slot to change your deck or your partner."
      : "Tap your own slot to change your deck, saved decks from My decks included.";
  return filled(tournament)
    ? "Tap a duelist to choose another one."
    : "<span>Tap a slot to choose a duelist.</span> <span>Empty slots are drawn at random at the start.</span>";
}
// player: player mode (Free Duels), where the player holds one slot.
export function tournamentSetupMarkup(tournament, content, player = false) {
  const choosing = settingsOf(tournament).lineup === "choose",
    draw = player
      ? "New opponents"
      : choosing
        ? "Fill empty slots"
        : "New line-up";
  return `<section class="page cpu-tournament${player ? " t-player-mode" : ""}"><header><button data-cpu="t-close">Back</button><h2>Tournament</h2>${gearButton}</header><div class="t-setup"><div class="t-setup-rows">${settingRows(tournament, player)}</div><div class="t-lineup" data-size="${tournament.size}"><header><p>${lineupNote(tournament, player)}</p><button type="button" data-cpu="t-random"${choosing && filled(tournament) ? " disabled" : ""}>${draw}</button></header><div class="t-pairs">${lineup(tournament, content, player)}</div></div><button type="button" class="main-action t-setup-start" data-cpu="t-start">Start tournament</button></div>${tournament.picking != null ? pickerMarkup(tournament, content) : ""}</section>`;
}
