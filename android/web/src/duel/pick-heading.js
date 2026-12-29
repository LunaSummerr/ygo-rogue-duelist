// The one heading of the window that lists cards to choose from: what happens to them ("Add 1 card to your hand"), the
// card that asks, and how many are picked (user, 2026-12-25, UI idea 36.1). promptMarkup in mobile.js uses it; the look
// is in _13-duel-choices.scss.

// The core's selection hints (its system strings 501-551, sent before the prompt) as headings: for one card, for more.
const HEADINGS = {
  501: ["Discard 1 card", "Discard {0} cards"],
  503: ["Banish 1 card", "Banish {0} cards"],
  504: ["Send 1 card to the GY", "Send {0} cards to the GY"],
  505: ["Return 1 card to the hand", "Return {0} cards to the hand"],
  506: ["Add 1 card to your hand", "Add {0} cards to your hand"],
  507: ["Return 1 card to the Deck", "Return {0} cards to the Deck"],
  509: ["Special Summon 1 card", "Special Summon {0} cards"],
  510: ["Set 1 card", "Set {0} cards"],
  511: ["Choose 1 Fusion Material", "Choose {0} Fusion Materials"],
  518: ["Equip 1 card", "Equip {0} cards"],
  526: ["Reveal 1 card", "Reveal {0} cards"],
  527: ["Place 1 card on the field", "Place {0} cards on the field"],
  551: ["Choose 1 target", "Choose {0} targets"],
};
const ANY_CARDS = ["Choose 1 card", "Choose {0} cards"];

/** The heading of a card pick. text is the prompt's own wording, used when the hint has no heading here. */
export function pickTitle({ hint, text = "", min, max }) {
  const forms = HEADINGS[hint] || (text ? null : ANY_CARDS);
  if (!forms) return text;
  const amount = min === max ? String(max) : `${min}–${max}`;
  return amount === "1" ? forms[0] : forms[1].replace("{0}", amount);
}

/** The heading's markup. title and source.name are already escaped; source is the card that asks, count [picked, most]. */
export function pickHeadingMarkup({ title, source, count }) {
  const art = source
      ? `<img class="pick-source" data-preview="${source.code}" src="${source.image}" alt="">`
      : "",
    name = source ? `<small>${source.name}</small>` : "",
    picked = count
      ? `<b class="pick-count" role="status" aria-label="${count[0]} of ${count[1]} cards">${count[0]} / ${count[1]}</b>`
      : "";
  return `<div class="pick-heading">${art}<div><h3>${title}</h3>${name}</div>${picked}</div>`;
}
