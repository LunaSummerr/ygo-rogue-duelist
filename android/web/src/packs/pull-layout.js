// How large the pulled cards of one pack are drawn (used by pack-opening.js): as large as the stage allows, whatever
// the window's shape and the pack's size (user, 2026-12-25). CSS cannot try every number of columns, so this does,
// once per deal and once per window resize. The stylesheet says what a tile adds around its picture (.pack-pulls:
// --pull-frame, --pull-name, --pull-gap) and gets the result back as --pull-columns and --pull-width.

// Width : height of a card picture.
const CARD_RATIO = 59 / 86;
// Card pictures are 288 px wide; much larger than this they only get blurry (ultrawide screens, packs of 5).
const MAX_CARD_WIDTH_PX = 340;
// A pack too big for the stage scrolls rather than shrink its cards below this; a normal booster always fits.
const MIN_CARD_WIDTH_PX = 96;
const ALWAYS_FITS_COUNT = 12;

// Whole pixels of a card with `columns` in a row that keeps every row on the stage.
function fittedWidth({ width, height, count, gap, frame, name }, columns) {
  const rows = Math.ceil(count / columns);
  const byWidth = (width - gap * (columns - 1)) / columns - frame;
  const byHeight =
    ((height - gap * (rows - 1)) / rows - frame - name) * CARD_RATIO;
  return Math.floor(Math.min(byWidth, byHeight, MAX_CARD_WIDTH_PX));
}

// The largest layout for a stage {width, height, count, gap, frame, name}: {columns, cardWidth}, in CSS pixels.
export function pullLayout(stage) {
  const count = Math.max(1, stage.count);
  let best = { columns: 1, cardWidth: 0 };
  for (let columns = 1; columns <= count; columns++) {
    const cardWidth = fittedWidth({ ...stage, count }, columns);
    if (cardWidth > best.cardWidth) best = { columns, cardWidth };
  }
  if (best.cardWidth >= MIN_CARD_WIDTH_PX || count <= ALWAYS_FITS_COUNT)
    return best;
  // Too many cards: rows of the smallest comfortable size, and the stage scrolls.
  const tile = MIN_CARD_WIDTH_PX + stage.frame + stage.gap;
  const columns = Math.max(1, Math.floor((stage.width + stage.gap) / tile));
  const cardWidth =
    (stage.width - stage.gap * (columns - 1)) / columns - stage.frame;
  return { columns, cardWidth: Math.floor(cardWidth) };
}

// A length of an element's computed style, in pixels.
const pixels = (style, name) => parseFloat(style.getPropertyValue(name)) || 0;

// Sizes the cards of `pulls` for its stage now and whenever the stage changes size. Returns a function that stops it.
export function fitPulls(stage, pulls) {
  const fit = () => {
    const box = getComputedStyle(stage),
      tiles = getComputedStyle(pulls),
      frame = pixels(tiles, "--pull-frame");
    const { columns, cardWidth } = pullLayout({
      width:
        stage.clientWidth -
        pixels(box, "padding-left") -
        pixels(box, "padding-right"),
      height:
        stage.clientHeight -
        pixels(box, "padding-top") -
        pixels(box, "padding-bottom"),
      count: pulls.childElementCount,
      gap: pixels(tiles, "--pull-gap"),
      frame,
      name: pixels(tiles, "--pull-name"),
    });
    pulls.style.setProperty("--pull-columns", columns);
    pulls.style.setProperty("--pull-width", cardWidth + frame + "px");
  };
  fit();
  if (typeof ResizeObserver !== "function") return () => {};
  const watcher = new ResizeObserver(() =>
    pulls.isConnected ? fit() : watcher.disconnect(),
  );
  watcher.observe(stage);
  return () => watcher.disconnect();
}
