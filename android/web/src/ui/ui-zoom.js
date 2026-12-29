// Helpers for placing floating elements correctly when UI Scale zooms the page. Imported by most screens that
// position tooltips, menus and drag ghosts (attack-drag.js, hand-drag.js, mouse-details.js, juice.js and others).
// UI Scale (display-options.js) zooms <html> with CSS zoom. Chromium reports getBoundingClientRect, pointer clientX/Y and
// innerWidth/innerHeight in window pixels, but a px value in an element's style is zoomed again, so a floating element placed
// from those measurements has to divide them by the zoom first (Discord 2026-11-22: at 130-150% the card menu and the
// tooltips sat away from the card). The factor is measured, not read from the setting, so a WebView that reports unzoomed
// rects gets 1; it is measured once per zoom value and cached.
// Last zoom string measured and its measured factor (cache).
let key = "",
  factor = 1;
// Current zoom factor of <html> (1 when no zoom).
export function pageZoom() {
  const z = document.documentElement?.style?.zoom || "";
  if (z === key) return factor;
  if (!z) {
    key = z;
    return (factor = 1);
  }
  // Before <body> exists a probe cannot be measured, so trust the setting (not cached).
  if (!document.body) return parseFloat(z) || 1;
  // A fixed 100px-wide probe: its measured width in window pixels shows the real zoom.
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;left:0;top:0;width:100px;height:1px;visibility:hidden;pointer-events:none;contain:strict";
  document.body.append(probe);
  const w = probe.getBoundingClientRect().width;
  probe.remove();
  key = z;
  return (factor = w > 0 ? w / 100 : 1);
}
// Window pixels to style pixels.
export const unzoom = (n) => n / pageZoom();
// getBoundingClientRect in style pixels, ready for style.left/top/width/height.
export function pageRect(el) {
  const r = el.getBoundingClientRect(),
    z = pageZoom();
  return z === 1
    ? r
    : {
        left: r.left / z,
        top: r.top / z,
        right: r.right / z,
        bottom: r.bottom / z,
        width: r.width / z,
        height: r.height / z,
        x: r.x / z,
        y: r.y / z,
      };
}
// The zoom that shrinks the page's style pixels. innerWidth/innerHeight are always window pixels, also in browsers that
// report unzoomed rects (pageZoom is 1 there), so the window's size has to be divided by the zoom itself. Divided by
// pageZoom, the page looked taller than the window there and the last opponent's relic card hung below the screen.
const windowZoom = () =>
  pageZoom() === 1 && globalThis.CSS?.supports?.("zoom", "2")
    ? parseFloat(document.documentElement?.style?.zoom) || 1
    : pageZoom();
// The window's size in style pixels (the containing block of a position:fixed element).
export const pageWidth = () => innerWidth / windowZoom();
export const pageHeight = () => innerHeight / windowZoom();
