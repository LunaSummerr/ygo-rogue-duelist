// Loading-screen tips for the game's modules. The list and the tap that shows the next tip live in public/loading-tips.js,
// which index.html loads before this code has downloaded. Imported by campaign/duel-loading.js.
const shared = globalThis.loadingTips;

// The tip panel of a loading screen the game draws itself: a tap shows the next tip.
export function loadingTipPanel() {
  const panel = document.createElement("button");
  panel.type = "button";
  panel.className = "loading-tip";
  shared?.show(panel);
  return panel;
}
