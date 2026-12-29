// Parts of the run end screen (mobile.js renderEnding): the new records of a won run, and the buttons that start the next
// run after a lost one (user, 2026-12-25, UI ideas 49.2 and 50.3). Styles: .run-end-* in _28-deck-filters.scss.
import { modeInfo, runModeName } from "../mods/mod-modes-ui.js";
import { playTime } from "./run-card.js";

const count = (value) => Number(value).toLocaleString();
// Name and number format of each record that run_records.py reports.
const RECORDS = {
  seconds: { name: "Fastest win", format: playTime },
  damage: { name: "Most damage in a run", format: count },
  relics: { name: "Most relics at the end", format: count },
};

/** The fold-out with the records a won run set (run.run_records), closed at first; "" without a new record. */
export function newRecordsMarkup(run) {
  const records = (run.run_records || []).filter(({ id }) => RECORDS[id]);
  if (!records.length) return "";
  const rows = records.map(({ id, value, before }) => {
    const { name, format } = RECORDS[id];
    return `<li><span><span>${name}</span><small>before: ${format(before)}</small></span><b>${format(value)}</b></li>`;
  });
  return `<details class="run-end-records"><summary><span>New records</span><b>${records.length}</b></summary><ul>${rows.join("")}</ul></details>`;
}

/** Whether the run's duelist, level and mode can start again: not after a secret duel or without the mod they came from. */
export const canRunAgain = (run, content) =>
  !run.secret_challenge &&
  !!content.characters[run.character] &&
  (!run.mode || !!modeInfo(content, run.mode));

/** New Run, the largest button: the same duelist and level again, and below it the way to the duelist select. */
export function runAgainMarkup(run, content, { esc, btn }) {
  if (!canRunAgain(run, content))
    return btn("New Run", "characters", "", "primary run-end-again");
  const terms =
    runModeName(run, content) || `Level ${run.challenge_level || 0}`;
  return `<button class="primary run-end-again" data-do="run-again"><span>New Run</span><small>${esc(content.characters[run.character].name)} · ${esc(terms)}</small></button>${btn("Choose another duelist", "characters")}`;
}
