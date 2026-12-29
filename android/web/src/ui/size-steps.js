// Settings › Display: Text Size as five buttons, UI Scale as a slider, and the example that shows what they do (user,
// 2026-12-25 and 26, UI ideas 80.1 and 80.2). Also in the duel's settings window (mobile.js).
import {
  UI_SCALE_MAX,
  UI_SCALE_MIN,
  UI_SCALE_STEP,
  autoUiScale,
  uiScaleValue,
} from "./display-options.js";

// The five text sizes, in percent.
export const TEXT_SIZES = [80, 90, 100, 110, 125];
// Sizes between two steps, set with the old slider: shown as a sixth button, and kept there until the game is closed,
// so trying another size does not lose the old one.
const extraSizes = new Set();

// The text sizes to draw while the setting is at `value`, smallest first.
export function textSizesFor(value) {
  if (!TEXT_SIZES.includes(value)) extraSizes.add(value);
  return [...TEXT_SIZES, ...extraSizes].sort((a, b) => a - b);
}

// The settings row of Text Size.
export const textSizeMarkup = (value) =>
  `<div class="set-row set-steps"><span class="set-text"><b>Text Size</b></span><div class="set-control size-steps" id="text-size" role="group" aria-label="Text Size" data-value="${value}">${textSizesFor(
    value,
  )
    .map(
      (size) =>
        `<button type="button" data-do="text-size" data-step="${size}" aria-pressed="${size === value}">${size}%</button>`,
    )
    .join("")}</div></div>`;

// Shows the chosen size in every Text Size row (Settings, and the duel's settings window over it).
export function drawTextSize(root, value) {
  for (const row of root.querySelectorAll("#text-size")) {
    row.dataset.value = value;
    for (const button of row.children)
      button.setAttribute(
        "aria-pressed",
        String(Number(button.dataset.step) === value),
      );
  }
}

// The slider's left end, one step below the smallest scale, is Auto (saved as 0): the game picks the scale from the
// window (display-options.js autoUiScale). Under Auto the knob sits at the scale picked now.
const AUTO_POSITION = UI_SCALE_MIN - UI_SCALE_STEP;
const uiScaleLabel = (scale) =>
  scale ? `${scale}%` : `Auto (${autoUiScale()}%)`;

// The settings row of UI Scale. data-value: the saved scale, which the knob does not tell under Auto.
export function uiScaleMarkup(setting) {
  const scale = uiScaleValue(setting);
  return `<div class="set-row set-slider"><span class="set-text"><label for="ui-scale"><b>UI Scale</b></label></span><span class="set-control"><input id="ui-scale" type="range" min="${AUTO_POSITION}" max="${UI_SCALE_MAX}" step="${UI_SCALE_STEP}" value="${scale || autoUiScale()}" data-value="${scale}"><output>${uiScaleLabel(scale)}</output></span></div>`;
}

// Reads the moved slider and shows its scale beside it. Returns the scale to save (0 for Auto).
export function slideUiScale(slider) {
  const scale = uiScaleValue(slider.value);
  slider.dataset.value = scale;
  slider.nextElementSibling.textContent = uiScaleLabel(scale);
  return scale;
}

// What the two sizes do, drawn with real cards: Text Size and UI Scale already apply to the whole page, so the example
// needs no scaling of its own. cards: picture addresses; name and text: a card's, in the player's language.
export const sizeExampleMarkup = ({ cards, name, text }) =>
  `<section class="size-example" aria-label="Example"><span class="size-example-cards">${cards
    .map((src) => `<img src="${src}" alt="">`)
    .join(
      "",
    )}</span><div class="size-example-text"><small class="size-example-tag">Example</small><b>${name}</b><p>${text}</p><span class="size-example-button">Activate</span></div></section>`;
