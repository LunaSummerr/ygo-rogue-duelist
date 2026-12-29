// The "Send a Flag" window: the player says what kind of problem it was (user, 2026-12-25, UI idea 44) and describes
// what happened; mobile.js sends it with the replay (replays.js uploadBehaviour).
// The kind travels as "[Bug] ..." at the start of the description, not as a field of its own: the replays Worker, a Tag
// host on an older version and every tool that lists flags read the description already.
import { MAX_DESCRIPTION_CHARS } from "./replays.js";

// The kinds, as the buttons and the reports name them. English in the reports whatever the player's language is.
export const FLAG_KINDS = ["Bug", "CPU misplay", "Other"];

const kindPrefix = (kind) => (FLAG_KINDS.includes(kind) ? `[${kind}] ` : "");
// Room for the text itself, so a full box and the longest kind still fit the report.
const TEXT_CHARS =
  MAX_DESCRIPTION_CHARS -
  Math.max(...FLAG_KINDS.map((kind) => kindPrefix(kind).length));

// The description as it is sent. No kind chosen: the text alone, so nobody has to choose one to report a problem.
export const flagDescription = (kind, text) => kindPrefix(kind) + text.trim();

// Body of the window. status: the line under the box; kind: the one chosen at the start; buttons: Send report and
// Send unsent flags.
export const flagWindowMarkup = ({ status, kind = "", text = "", buttons }) =>
  `<div class="flag-kinds" role="group" aria-label="Kind of flag">${FLAG_KINDS.map((name) => `<button type="button" data-do="flag-kind" data-kind="${name}" aria-pressed="${name === kind}">${name}</button>`).join("")}</div><label for="behaviour-description">Describe what happened</label><textarea id="behaviour-description" maxlength="${TEXT_CHARS}" rows="5">${text}</textarea><p id="behaviour-status" role="status">${status}</p><div class="flag-actions">${buttons}</div>`;

// The kind chosen in the open window, or "".
export const chosenFlagKind = (root = document) =>
  root.querySelector('.flag-kinds [aria-pressed="true"]')?.dataset.kind || "";

// A tap on a kind chooses it; a tap on the chosen one takes it back.
export function toggleFlagKind(button) {
  const chosen = button.getAttribute("aria-pressed") !== "true";
  for (const other of button.parentElement.children)
    other.setAttribute("aria-pressed", String(other === button && chosen));
}
