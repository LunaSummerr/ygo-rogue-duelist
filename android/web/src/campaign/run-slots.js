// The solo save slots as wide rows (user, 2026-12-25, UI ideas 7.1): the Continue window and New Run's slot window show how
// far each run is. Imported by mobile.js. Tag and Ultimate Collector draw their own slots.
import { lastPlayed } from "../packs/experience-ui.js";
import { escapeEncounter as esc } from "./encounter-reveal.js";
import { levelBadge } from "./challenge-level.js";
import { runProgressMarkup } from "./run-progress.js";
import { runLength } from "./run-shape.js";

// The portrait's corner: the run's Challenge Level, or "Easy" for a run without one.
const difficultyBadge = (run) =>
  run.easy
    ? '<span class="level-badge easy-badge">Easy</span>'
    : levelBadge(run.challenge_level ?? 0);

function savedRunMarkup(slot, action, content) {
  const run = slot.run,
    duelist = content.characters[run.character],
    duels = runLength(run),
    name = esc(duelist?.name || "Unknown duelist");
  return `<span class="slot-portrait">${duelist ? `<img src="assets/${esc(duelist.sprite)}" alt="">` : ""}${difficultyBadge(run)}</span>
  <span class="slot-detail"><span class="slot-title"><b class="slot-name">${name}</b> <span class="slot-number">Slot ${slot.slot}</span></span>
  <span class="slot-duel">Loop ${(run.loop || 0) + 1} · Duel ${Math.min(duels, (run.round || 0) + 1)}/${duels}</span>${runProgressMarkup(run, { content }, { compact: true })}
  <span class="slot-means">${Number(run.lp || 0).toLocaleString()} LP · ${Number(run.gold || 0).toLocaleString()} coins</span>
  <small>Last played: ${esc(lastPlayed(run.last_played_at))}</small></span><b class="slot-action">${action}</b>`;
}

// The rows. newRun: every slot can be picked, to start a run in it; else only saved runs, to resume them.
export function runSlotsMarkup(slots, { content, newRun = false }) {
  const row = (slot) => {
    const inside = slot.run
      ? savedRunMarkup(slot, newRun ? "Replace this run" : "Resume", content)
      : `<span class="slot-number">Slot ${slot.slot}</span><span class="slot-detail">Empty</span>${newRun ? '<b class="slot-action">Start here</b>' : ""}`;
    return `<button class="save-slot run-slot${slot.run ? "" : " empty"}" data-do="${newRun ? "new-slot" : "load-slot"}" data-slot="${slot.slot}" ${!newRun && !slot.run ? "disabled" : ""}>${inside}</button>`;
  };
  return `<div class="save-slot-grid run-slots${newRun ? " new-run" : ""}">${slots.map(row).join("")}</div>`;
}
