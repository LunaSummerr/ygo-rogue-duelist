// Favourite booster packs (Discord 2026-11-10, Eriko): a star on shop offers (solo and Tag), on Collection › Packs tiles and in
// the pack details. Favourites go first on the shop's pack shelf and in Collection, and the shelf heading counts those in stock.
// Imported by encounter-reveal.js, mobile.js and tag-ui.js.
// Saved per device in settings.favoritePacks (storage.py). The star sits outside [data-shop-item], so it never selects a pack.
// Pack ids the player starred; filled from settings by loadFavouritePacks.
const favourites = new Set();
// The starred packs every playable character has as a favourite ("Select all" in Collection): their star has its own colour
// (Loyalpeanutbuter, Discord 2026-12-27).
const forEveryone = new Set();
// Escapes text for use inside an HTML attribute.
const escapeAttribute = (text) =>
  String(text ?? "").replace(
    /[&<>"]/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char],
  );
// Replaces the favourites with the saved list (ignores anything that is not a string id); `everyones` lists the ones that
// are every character's.
export function loadFavouritePacks(list, everyones = []) {
  favourites.clear();
  forEveryone.clear();
  for (const id of everyones) forEveryone.add(id);
  for (const id of Array.isArray(list) ? list : [])
    if (typeof id === "string") favourites.add(id);
}
// True when the pack id is starred.
export const isFavouritePack = (id) => favourites.has(id);
// Stars or unstars a pack and returns the new list to save in settings.favoritePacks.
export function toggleFavouritePack(id) {
  if (favourites.has(id)) favourites.delete(id);
  else favourites.add(id);
  return [...favourites];
}
// Stable: favourites first, everything else keeps its order.
export const favouritesFirst = (list, idOf = (x) => x) =>
  list
    .map((x, i) => ({ x, i, f: favourites.has(idOf(x)) ? 1 : 0 }))
    .sort((a, b) => b.f - a.f || a.i - b.i)
    .map((entry) => entry.x);
// The class of a pack every character has as a favourite; mobile.js takes it off again when it redraws a star.
export const EVERYONES_CLASS = "everyones";
const starTitle = (id) =>
  !favourites.has(id)
    ? "Add to favourites"
    : forEveryone.has(id)
      ? "Favourite pack of every character"
      : "Favourite pack";
const starClass = (id) =>
  favourites.has(id) && forEveryone.has(id) ? ` ${EVERYONES_CLASS}` : "";
// Small star button for shop offers and Collection tiles; data-do="pack-favourite" is handled by the screens' click handlers.
export function packStar(id, name, cls = "") {
  const on = favourites.has(id);
  return `<button type="button" class="pack-fav${starClass(id)} ${cls}" data-do="pack-favourite" data-pack="${escapeAttribute(id)}" aria-pressed="${on}" aria-label="${on ? "Remove from favourites" : "Add to favourites"}: ${escapeAttribute(name)}" title="${starTitle(id)}"><span aria-hidden="true">${on ? "★" : "☆"}</span></button>`;
}
// Wider star + text toggle used in the pack details window.
export function packFavouriteToggle(id) {
  const on = favourites.has(id);
  return `<button type="button" class="pack-fav-toggle${starClass(id)}" data-do="pack-favourite" data-pack="${escapeAttribute(id)}" aria-pressed="${on}"><span aria-hidden="true">${on ? "★" : "☆"}</span> <span>${starTitle(id)}</span></button>`;
}
// Shelf heading badge, empty when no favourite pack is in stock.
export const favouritesInStock = (count) =>
  count
    ? `<span class="fav-instock"><span aria-hidden="true">★</span> <span>Favourites in stock: ${count}</span></span>`
    : "";
// One tap clears this duelist's starred packs from the shop shelf (Colonelwheel on Discord, Dec 16; user, Dec 19). The same
// Clear sits in Character settings, which players did not find.
export const favouritesClear = () =>
  favourites.size
    ? `<button type="button" class="fav-clear" data-do="shop-favs-clear" title="Remove every favourite pack of this duelist"><span aria-hidden="true">★</span> Clear favourites</button>`
    : "";
