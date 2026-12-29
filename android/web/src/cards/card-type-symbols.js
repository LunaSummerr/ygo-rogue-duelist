// The symbols of the Spell and Trap kinds (Quick-Play, Continuous, Equip, Field, Ritual, Counter), as SVG path data in a
// 24x24 box. Used by the deck editor's filters (deck-bar.js).

const CONTINUOUS = {
  path: "M12 12c-1.800-2.700-3.400-4-5.300-4a4 4 0 0 0 0 8c1.900 0 3.500-1.300 5.300-4zm0 0c1.800 2.700 3.400 4 5.300 4a4 4 0 0 0 0-8c-1.900 0-3.500 1.300-5.300 4z",
  stroke: 2.6, // drawn as a line this wide, not filled
};
export const SYMBOL_BOX = 24;
export const CARD_TYPE_SYMBOLS = {
  "quick-play": { path: "M13.500 2 5 13.500h5.500L9.500 22 19 9.500h-5.500z" },
  "continuous-spell": CONTINUOUS,
  "continuous-trap": CONTINUOUS,
  equip: { path: "M9.500 3h5v6.500H21v5h-6.500V21h-5v-6.500H3v-5h6.500z" },
  field: {
    path: "m12 2 2.900 7.100L22 12l-7.100 2.900L12 22l-2.900-7.100L2 12l7.100-2.900z",
  },
  "ritual-spell": {
    path: "M12.500 2c.6 4.200 5.500 6 5.500 11.200A6 6 0 0 1 6 13.200c0-2.100.9-3.600 2.100-4.700.1 2 .9 3 2 3.200C9.900 8.300 9.700 5 12.500 2z",
  },
  counter: {
    path: "M10 4 3.500 10.500 10 17v-4h4.200a2.300 2.300 0 0 1 0 4.600H11V21h3.200a5.700 5.700 0 0 0 0-11.400H10z",
  },
};
// The symbol as inline SVG in the text colour, or "" for a kind without one (Normal Spells and Traps).
export function symbolSvg(kind) {
  const symbol = CARD_TYPE_SYMBOLS[kind];
  if (!symbol) return "";
  const line = symbol.stroke
    ? ` fill="none" stroke="currentColor" stroke-width="${symbol.stroke}"`
    : "";
  return `<svg viewBox="0 0 ${SYMBOL_BOX} ${SYMBOL_BOX}" fill="currentColor"><path${line} d="${symbol.path}"/></svg>`;
}
