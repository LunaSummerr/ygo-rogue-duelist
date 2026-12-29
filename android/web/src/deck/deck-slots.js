// Saved decks within a run (TheLarvi on Discord; design picked by the user 2026-11-27): a floppy icon beside the relics
// icon on the deck screen opens 3 slots with Load and Save. They live in the run (run.deck_slots, checked by
// deck_slots.py) and end with it. A slot is a list of [pool index, card id] pairs, so a misprinted copy loads as the same
// copy; a card whose index moved (a Tag trade renumbers the pool) is found again by its id. Nothing runs while the window
// is closed. Solo: mobile.js; Tag: tag-ui.js.
import { isExtraDeckCard } from "../engine/extra-deck.js";
import { keyCards } from "./key-cards.js";
export const DECK_SLOTS = 3;
// Cards shown of each saved deck.
const SLOT_CARDS = 5;
// SVG path data for the floppy icon beside the relics icon on the deck screen.
export const floppyIcon =
  '<path d="M5.5 4h10.5l3.5 3.5v11a1.5 1.5 0 0 1-1.5 1.5h-12a1.5 1.5 0 0 1-1.5-1.5v-13a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M8 4v4.5h7V4"/><path d="M8 20v-6h8v6"/>';
const esc = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );

// The run's slots as exactly DECK_SLOTS entries, null for an empty or malformed one.
export function deckSlots(run) {
  const slots = Array.isArray(run?.deck_slots) ? run.deck_slots : [];
  return Array.from({ length: DECK_SLOTS }, (_, i) =>
    Array.isArray(slots[i]) && slots[i].length ? slots[i] : null,
  );
}

// A slot from the selected pool indices: [pool index, card id] pairs.
export function slotFromDeck(pool, selected) {
  return selected
    .filter((i) => i >= 0 && i < pool.length)
    .map((i) => [i, pool[i]]);
}

// Pool indices for a slot: the saved copy where it still is, otherwise an unused copy of the same card.
export function deckFromSlot(pool, slot) {
  const used = new Set(),
    out = [],
    moved = [];
  for (const [index, id] of slot || []) {
    if (pool[index] === id && !used.has(index)) {
      used.add(index);
      out.push(index);
    } else moved.push(id);
  }
  for (const id of moved) {
    for (let index = 0; index < pool.length; index++)
      if (pool[index] === id && !used.has(index)) {
        used.add(index);
        out.push(index);
        break;
      }
  }
  return out;
}

// True when the slot, once loaded, is the very deck now selected (ignores order).
export function sameDeck(pool, slot, selected) {
  if (!slot) return false;
  const loaded = deckFromSlot(pool, slot);
  if (loaded.length !== selected.length) return false;
  const chosen = new Set(selected);
  return loaded.every((index) => chosen.has(index));
}

// The slots with one slot replaced, ready to send to the backend.
export function withSlot(run, slotIndex, pairs) {
  const all = deckSlots(run);
  all[slotIndex] = pairs;
  return all;
}

// The window: the slots side by side, each with its deck's best cards (user, 2026-12-25). `action(label, name, attrs)`
// makes a button for the host UI; `lookup(id)` gives a card, `image(id)` its art.
export function deckSlotsMarkup({
  run,
  pool,
  selected,
  lookup,
  image,
  action,
}) {
  const isExtra = (id) => isExtraDeckCard(lookup(id));
  const save = (label, slotIndex) =>
    action(
      label,
      "deck-slot-save",
      `data-slot="${slotIndex}" ${selected.length ? "" : "disabled"}`,
    );
  const rows = deckSlots(run).map((slot, slotIndex) => {
    const name = `<b>Deck ${slotIndex + 1}</b>`;
    if (!slot)
      return `<div class="deck-slot empty"><span class="deck-slot-text">${name}</span><span class="deck-slot-cards"><span class="muted">Empty slot</span></span><span class="deck-slot-buttons">${save("Save deck", slotIndex)}</span></div>`;
    const ids = deckFromSlot(pool, slot).map((index) => pool[index]),
      main = ids.filter((id) => !isExtra(id)),
      same = sameDeck(pool, slot, selected);
    const cards = keyCards(main.length ? main : ids, lookup, SLOT_CARDS)
      .map(
        (id) =>
          `<img src="${esc(image(id))}" alt="" loading="lazy" draggable="false">`,
      )
      .join("");
    const buttons = same
      ? '<span class="deck-slot-tag">Same as now</span>'
      : action(
          "Load",
          "deck-slot-load",
          `data-slot="${slotIndex}" class="primary"`,
        ) + save("Replace", slotIndex);
    return `<div class="deck-slot${same ? " current" : ""}"><span class="deck-slot-text">${name}</span><span class="deck-slot-cards">${cards}</span><span class="deck-slot-counts"><span>${main.length} main</span> · <span>${ids.length - main.length} Extra</span></span><span class="deck-slot-buttons">${buttons}</span></div>`;
  });
  return `<div class="deck-slots"><p class="deck-slots-help">For this run only. A new run starts with empty slots.</p>${rows.join("")}</div>`;
}

// The "replace this slot?" confirmation shown when saving into a slot that already has a deck.
export function saveOverMarkup(slotIndex, action) {
  return `<p>Deck ${slotIndex + 1} will be replaced by the deck you are editing.</p><div class="deck-slots-confirm">${action("Cancel", "deck-slots")}${action("Save over", "deck-slot-overwrite", `data-slot="${slotIndex}" class="primary"`)}</div>`;
}
