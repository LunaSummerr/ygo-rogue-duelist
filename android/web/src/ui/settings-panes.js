// Pieces of the Settings screen's tabs that need no game state: the head of a tab with its reset icon, the box that leads
// to the saved replays, and the picture tiles of About and Tutorial (user, 2026-12-25, UI ideas 79.3, 84.1 and 85.1).
// Imported by mobile.js.
import { RESET_ICON } from "./settings-reset.js";

// A tab's title with "Reset to default" at the top right; setting-defaults.js switches the icon on once something on the
// tab differs from its default.
export const settingsPaneHead = (title, tab) =>
  `<div class="settings-pane-head"><h2>${title}</h2><button type="button" class="settings-reset-icon" data-do="settings-reset" data-tab="${tab}" aria-label="Reset to default" title="Reset to default" disabled>${RESET_ICON}</button></div>`;

// The saved replays of Replays & Stats and the way to them. kept: replays.js replayCount(), or null while it is read;
// most: how many are kept at most; date: when the oldest one was played.
export function replayBox(kept, most, date, btn) {
  const text = !kept
    ? ""
    : kept.count
      ? `The oldest one is from ${date}`
      : "Your next duels are saved here.";
  return `<div class="replay-box" data-replay-box><strong>${kept ? kept.count : "–"}</strong><span class="set-text"><b>of ${most} replays saved</b><small>${text}</small></span>${btn("Watch replays", "replays-open", "", "main-action")}</div>`;
}

// One help tile: a card picture, a title and one sentence. action: the data-do it runs.
export const helpTile = ({ title, text, picture, action }) =>
  `<button type="button" class="help-tile" data-do="${action}"><img src="${picture}" alt=""><span><b>${title}</b><small>${text}</small></span></button>`;
