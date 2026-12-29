// The volume lines of Settings › Sound and their speaker buttons (user, 2026-12-25, UI ideas 78.3): tapping a speaker
// silences only its line, tapping it again brings the volume back. Imported by mobile.js, which draws the sliders.
//
// A silent line is saved as volume 0, as if its slider had been pulled down, so everything that plays a sound already
// knows. The volume to bring back is saved beside it. "master" is the Mute all sounds switch as well.

// Volume setting -> the setting that remembers its level while the line is silent.
const REMEMBERED = {
  master: "unmuteMaster",
  music: "unmuteMusic",
  sound: "unmuteSound",
  voice: "unmuteVoice",
  menu: "unmuteMenu",
};
// Brought back when nothing was remembered and the game's own default is unknown.
const FALLBACK_LEVEL = 30;

const icon = (paths) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 5 6.5 9H3v6h3.5l4.5 4z" fill="currentColor"/>${paths}</svg>`;
const SPEAKER_ON = icon(
  '<path d="M15 9.2a4 4 0 0 1 0 5.6"/><path d="M17.8 6.4a8 8 0 0 1 0 11.2"/>',
);
const SPEAKER_OFF = icon('<path d="m16 9.5 5 5"/><path d="m21 9.5-5 5"/>');

// True for the five volume settings.
export const isSoundLine = (line) => Object.hasOwn(REMEMBERED, line);
// True while a line is silent.
export const lineMuted = (settings, line) => !Number(settings[line]);
// The level a line's slider shows: its volume, or while it is silent the one that comes back.
export const shownLevel = (settings, line, defaults) =>
  Number(settings[line]) ||
  Number(settings[REMEMBERED[line]]) ||
  Number(defaults?.[line]) ||
  FALLBACK_LEVEL;

// Silences a line, or brings its volume back; changes the settings object it is given.
export function muteLine(settings, line, muted, defaults) {
  const level = shownLevel(settings, line, defaults);
  if (muted) {
    settings[REMEMBERED[line]] = level;
    settings[line] = 0;
  } else settings[line] = level;
}

const speaker = (muted) => (muted ? SPEAKER_OFF : SPEAKER_ON);
const speakerLabel = (muted) => (muted ? "Unmute" : "Mute");

// One volume line: its speaker button before the slider row (slider: the row's markup, drawn at shownLevel).
export function soundLineMarkup(settings, line, title, slider, defaults) {
  const muted = lineMuted(settings, line),
    label = speakerLabel(muted);
  return `<div class="sound-line${muted ? " line-muted" : ""}" data-sound-line="${line}" data-level="${shownLevel(settings, line, defaults)}" role="group" aria-label="${title}"><button type="button" class="line-mute" data-do="mute-line" data-line="${line}" aria-pressed="${muted}" aria-label="${label}" title="${label}">${speaker(muted)}</button>${slider}</div>`;
}

// Shows whether a line is silent on its speaker button and row; the slider stays where it is.
function markLine(row, muted) {
  row.classList.toggle("line-muted", muted);
  const button = row.querySelector(".line-mute");
  button.innerHTML = speaker(muted);
  button.setAttribute("aria-pressed", String(muted));
  button.setAttribute("aria-label", speakerLabel(muted));
  button.title = speakerLabel(muted);
}

// Redraws every volume line inside root, and the Mute all sounds switch, from the settings.
export function drawSoundLines(root, settings, defaults) {
  for (const row of root.querySelectorAll("[data-sound-line]")) {
    const line = row.dataset.soundLine,
      level = shownLevel(settings, line, defaults),
      slider = row.querySelector('input[type="range"]');
    markLine(row, lineMuted(settings, line));
    row.dataset.level = level;
    slider.value = level;
    slider.nextElementSibling.textContent = `${level}%`;
  }
  for (const all of root.querySelectorAll("[data-mute-all]"))
    all.checked = lineMuted(settings, "master");
}

// A slider is being moved: its line is silent only at 0.
export function slideLine(slider, settings) {
  const row = slider.closest("[data-sound-line]");
  if (row) markLine(row, lineMuted(settings, row.dataset.soundLine));
}

// A slider was let go: remembers its level, or at 0 the level it had before, for the speaker button.
export function settleLine(slider, settings) {
  const row = slider.closest("[data-sound-line]");
  if (!row) return;
  const line = row.dataset.soundLine;
  if (lineMuted(settings, line))
    settings[REMEMBERED[line]] = Number(row.dataset.level);
  else row.dataset.level = settings[line];
}
