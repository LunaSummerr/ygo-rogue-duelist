// Dragging a mod's .zip from the computer into the Mods window (user, 2026-12-25, UI ideas 6.2). Imported by
// mod-manager.js. A phone has nothing to drag, so CSS shows the drop area only where there is a mouse.

// Whether the drag carries files (a dragged link or text is left to the browser).
const hasFiles = (event) =>
  [...(event.dataTransfer?.types || [])].includes("Files");

// The empty mod list: the drop area on a computer, which also opens the file picker, and a plain line on a phone.
export const emptyModsMarkup = () =>
  `<button class="mod-drop" data-mod-do="import"><b>Drop a mod's .zip file here</b><span>No mods installed yet.</span></button><p class="muted mod-none">No mods installed yet.</p>`;
// Covers the whole window while a file is dragged over it.
export const dropCoverMarkup = () =>
  `<div class="mod-drop-cover" aria-hidden="true"><b>Drop a mod's .zip file here</b></div>`;

// Listens on `page` (the document). area(): the open Mods window's content, or null while it is closed; then the browser
// handles the drag as always. onFile(file) gets the first dropped file.
export function installModDrop({ area, onFile, page = globalThis.document }) {
  const mark = (on) => area()?.classList.toggle("dropping", on);
  page.addEventListener("dragover", (event) => {
    if (!hasFiles(event) || !area()) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    mark(true);
  });
  // relatedTarget is empty only when the drag leaves the page, not when it moves between elements.
  page.addEventListener("dragleave", (event) => {
    if (!event.relatedTarget) mark(false);
  });
  page.addEventListener("drop", (event) => {
    if (!hasFiles(event) || !area()) return;
    event.preventDefault();
    mark(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onFile(file);
  });
}
