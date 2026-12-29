// Reprint Order and Corrupted Ink (relics_dec27, user 2026-12-27). Used by mobile.js.
// Reprint Order's two windows follow the approved mockup (Codex Exports/Relic ideas/reprint-order-window-2026-12-27): the
// card choice laid out like the Card Picker (the cards beside the chosen card's text, Reprint and Skip under it), then the
// card's old effect struck through above its new one. The new effect is final, so the result has only Continue. The
// choice uses the shared relic card choice (pendingCardChoice, data-do relic-card-select / relic-card).

// The choice's kind (relics_dec27.REPRINT_KIND) and what its window asks.
export const REPRINT_KIND = "reprint_order";
const REPRINT_ASK =
  "Choose 1 randomized card in your card pool. Its effect is printed again; it keeps its name, Level, Type, Attribute, ATK and DEF.";

// The choice window's body. btn(label, action, attrs, cls) and cardButton(id, attrs) are mobile.js's.
export function reprintChoiceMarkup(cards, { btn, cardButton, esc }) {
  const choices = cards
    .map((id) =>
      cardButton(id, `data-do="relic-card-select" data-code="${id}"`).replace(
        /data-preview="[^"]*"/,
        "",
      ),
    )
    .join("");
  return `<div class="name-pick card-pick reprint-pick"><p>${esc(REPRINT_ASK)}</p><div class="card-pick-results"><div class="cardgrid relic-card-choices">${choices}</div></div><aside class="card-pick-side"><div class="card-pick-text" aria-live="polite"></div><div class="pick-confirm reprint-actions">${btn("Reprint", "relic-card", `data-kind="${REPRINT_KIND}" data-label="Reprint" disabled`, "main-action")}${btn("Skip", "relic-card", `data-kind="${REPRINT_KIND}" data-code="0"`)}</div></aside></div>`;
}

// The result window's body: result is relics_dec27.reprint's {id, old, new} (new null when nothing could be printed).
export function reprintResultMarkup(
  result,
  cardInfo,
  { btn, esc, image, facts },
) {
  const art = `<span class="card-pick-art"><img src="${image(result.id)}" alt="" draggable="false"></span>`;
  const texts = result.new
    ? `<div class="reprint-old"><small>Old effect</small><p>${esc(result.old)}</p></div><div class="reprint-new"><small>New effect</small><p>${esc(result.new)}</p></div>`
    : `<p class="reprint-none">${esc("No new effect could be printed for this card. It keeps its effect.")}</p>`;
  return `<div class="reprint-result">${art}<div class="reprint-texts">${cardInfo ? facts(cardInfo) : ""}${texts}<div class="pick-confirm">${btn("Continue", "close", "", "main-action")}</div></div></div>`;
}

// Corrupted Ink's line in the purchase window: run.last_inked lists the singles that came out as randomized cards.
export function inkNoticeMarkup(run, cardName, esc) {
  const inked = run?.last_inked || [];
  if (!inked.length) return "";
  const lines = inked
    .map(
      (entry) =>
        `<div>${esc(`"${cardName(entry.id)}" was replaced by a randomized card.`)}</div>`,
    )
    .join("");
  return `<div class="misprints"><b>${esc("Corrupted Ink:")}</b>${lines}</div>`;
}
