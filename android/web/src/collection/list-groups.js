// Headings and jump buttons for the Packs and Relics pages of the Collection (user, 2026-12-25): the rows are drawn in
// groups, each under its heading, and the shared jump bar on top (src/ui/jump-bar.js) goes to a heading.
import { PACK_DESCRIPTIONS } from "../packs/pack-descriptions.js";
import { jumpBar } from "../ui/jump-bar.js";

// The kinds of packs on Collection › Packs, in the page's order.
export const PACK_KINDS = [
  "Favourite packs",
  "English sets",
  "Japanese sets",
  "Custom packs",
  "Character packs",
  "Video game packs",
  "Starter Decks",
  "Structure Decks",
  "Packs from mods",
];
const REGION_KINDS = {
  EN: "English sets",
  JP: "Japanese sets",
  GAME: "Video game packs",
};
const CHARACTER_PACK = /^DRAFT-/;

// The kind of a booster. Every pack of the game has a description or comes from a video game; any other is a mod's.
export function packKind(pack) {
  if (!PACK_DESCRIPTIONS[pack.id] && pack.region !== "GAME")
    return "Packs from mods";
  return (
    REGION_KINDS[pack.region] ||
    (CHARACTER_PACK.test(pack.id) ? "Character packs" : "Custom packs")
  );
}
export const deckKind = (deck) =>
  deck.name.includes("Structure") ? "Structure Decks" : "Starter Decks";

// Splits rows by row.group into [{name, rows}], in the order of `names`; the rows keep their order.
export const listGroups = (rows, names) =>
  names
    .map((name) => ({ name, rows: rows.filter((row) => row.group === name) }))
    .filter((group) => group.rows.length);

// The groups as one scrolling page: the jump bar (when there is more than one group), then headings and tiles.
export const groupedList = (groups, tile, barName, empty) =>
  `<div class="scroll grouped-list" data-page-list>${
    groups.length > 1
      ? jumpBar(
          groups.map(({ name, rows }) => ({
            id: name,
            label: name,
            count: rows.length,
          })),
          barName,
        )
      : ""
  }<div class="cardgrid">${groups
    .map(
      ({ name, rows }) =>
        `<h3 class="relic-group-heading" data-jump-target="${name}">${name}</h3>${rows.map(tile).join("")}`,
    )
    .join("")}</div>${groups.length ? "" : empty}</div>`;
