// Back to normal size after a pinch zoom (Discord Dec 26, the user: "automatically reset the zoom amount when returning to
// the main menu"). A page left zoomed in measures a smaller window, so the layout looked broken after the patch notes.
const ZOOMED_FROM = 1.01; // a visual viewport scale below this is not a zoom
const RESTORE_MS = 300; // the browser needs a moment to apply the locked scale

// Browsers have no call that sets the pinch zoom: the viewport tag's maximum-scale is set to 1 for a moment, which zooms
// the page out, then the player can zoom again. Does nothing on a page that is not zoomed.
export function resetPageZoom() {
  if (!(window.visualViewport?.scale > ZOOMED_FROM)) return;
  const tag = document.querySelector('meta[name="viewport"]');
  if (!tag || tag.dataset.resetting) return;
  const content = tag.getAttribute("content");
  tag.dataset.resetting = "1";
  tag.setAttribute("content", content + ",maximum-scale=1");
  setTimeout(() => {
    tag.setAttribute("content", content);
    delete tag.dataset.resetting;
  }, RESTORE_MS);
}
