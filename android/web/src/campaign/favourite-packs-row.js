// Character settings' favourite packs as pictures (user, 2026-12-25, UI ideas 12.3): a tap on a picture removes the pack,
// + opens every pack below it to add or remove some on the spot. Imported by character-settings.js and mobile.js, which
// saves what changed (setPackFavourite). The star on shop offers and in Collection is pack-favourites.js.
import { watchPackSearch } from "../packs/pack-inspection.js";

// HTML escaping for the markup built below.
const esc = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const packPicture = (id) =>
  `<img loading="lazy" src="assets/packs/${esc(id)}.jpg" alt="">`;

// The favourites, the + (Done while the packs are open) and Clear.
function stripMarkup(index, packs, packName, open) {
  const pictures = packs.map(
    (id) =>
      `<button type="button" class="char-fav-pack" data-do="char-pack-toggle" data-pack="${esc(id)}" aria-label="Remove from favourites: ${esc(packName(id))}" title="${esc(packName(id))}">${packPicture(id)}<i aria-hidden="true">✕</i></button>`,
  );
  const clear = packs.length
    ? `<button type="button" class="char-packs-clear" data-do="char-packs-clear" data-char-index="${index}">Clear</button>`
    : "";
  return `${pictures.join("")}<button type="button" class="char-packs-add" data-do="char-packs-add" aria-expanded="${open}" aria-label="${open ? "Done" : "Add to favourites"}">${open ? "Done" : "+"}</button>${clear}`;
}

// Without a favourite the + stands beside the text, so the window stays short.
const stripClass = (packs) => `char-fav-packs${packs.length ? "" : " empty"}`;

// The row of the settings window. packs: this character's favourite pack ids; packName: id -> name.
export function favouritePacksRow(index, packs, packName) {
  return `<div class="set-row char-packs-row" data-char-index="${index}"><span class="set-text"><b>Favourite packs</b><small>These packs come first on this character's shop shelf. Tap + to add one.</small></span><div class="${stripClass(packs)}">${stripMarkup(index, packs, packName, false)}</div><div class="char-pack-picker" hidden></div></div>`;
}

// Redraws the pictures and the ticks in an open list after a change; the list keeps its search and place.
export function refreshFavouritePacksRow(row, packs, packName) {
  const picker = row.querySelector(".char-pack-picker"),
    strip = row.querySelector(".char-fav-packs"),
    focused = strip.contains(document.activeElement);
  strip.className = stripClass(packs);
  strip.innerHTML = stripMarkup(
    row.dataset.charIndex,
    packs,
    packName,
    !picker.hidden,
  );
  // The button that was pressed is new or gone; without this a keyboard or controller would start at the top again.
  if (focused)
    strip.querySelector(".char-packs-add").focus({ preventScroll: true });
  for (const tile of picker.querySelectorAll("[data-pack]"))
    tile.setAttribute("aria-pressed", packs.includes(tile.dataset.pack));
}

function packTiles(packs, favourites) {
  return (
    packs
      .map(
        ({ id, name }) =>
          `<button type="button" class="char-pack-tile" data-do="char-pack-toggle" data-pack="${esc(id)}" aria-pressed="${favourites.includes(id)}">${packPicture(id)}<i aria-hidden="true">★</i><span>${esc(name)}</span></button>`,
      )
      .join("") || '<p class="muted">No packs match.</p>'
  );
}

// Opens or closes the list of all packs under the pictures. allPacks: [{id, name}] in the order to show; favourites():
// the character's ids now; holdsCard(id, query): does the pack hold a card with that name.
export function togglePackPicker(
  row,
  { allPacks, favourites, holdsCard, packName },
) {
  const picker = row.querySelector(".char-pack-picker");
  picker.hidden = !picker.hidden;
  picker.innerHTML = picker.hidden
    ? ""
    : `<input type="search" class="deck-bar-search pack-search" placeholder="Search packs or cards" aria-label="Search packs or cards" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><div class="char-pack-grid">${packTiles(allPacks, favourites())}</div>`;
  refreshFavouritePacksRow(row, favourites(), packName);
  if (picker.hidden) return;
  const grid = picker.querySelector(".char-pack-grid");
  watchPackSearch(
    picker.querySelector(".pack-search"),
    (text) => {
      const query = text.trim().toLowerCase();
      const found = allPacks.filter(
        ({ id, name }) =>
          name.toLowerCase().includes(query) || holdsCard(id, query),
      );
      grid.innerHTML = packTiles(found, favourites());
      grid.scrollTop = 0;
    },
    () => grid.isConnected,
  );
  row.scrollIntoView({ block: "start" });
}
