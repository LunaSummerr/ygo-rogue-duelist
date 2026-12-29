// The Gallery's player bar (user, 2026-12-25, UI idea 76.1): name, play/pause, previous, next, a progress bar to drag and
// the time of the soundtrack song that plays. mobile.js owns the song (galleryTrack) and the buttons' actions; the bar
// follows the music element's own events, about four a second, and does nothing while no bar is on screen.
import { seekMedia } from "./audio-balance.js";

const SECONDS_PER_MINUTE = 60;
const icon = (path) =>
  `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
const ICONS = {
  previous: icon("M5 5h3v14H5zM19 5v14L9 12z"),
  next: icon("M16 5h3v14h-3zM5 5v14l10-7z"),
  play: icon("M7 4v16l13-8z"),
  pause: icon("M6 4h4v16H6zM14 4h4v16h-4z"),
};
const button = (action, label, picture, attributes = "") =>
  `<button type="button" data-do="${action}" ${attributes} aria-label="${label}" title="${label}">${picture}</button>`;

export const playerBarMarkup = `<div class="gallery-player" role="group" aria-label="Player" hidden>${button("gallery-step", "Previous", ICONS.previous, 'data-step="-1"')}${button("gallery-play", "Play", ICONS.play, 'class="gallery-player-play"')}${button("gallery-step", "Next", ICONS.next, 'data-step="1"')}<span class="gallery-track-text"><b></b><small></small></span><input type="range" min="0" max="0" step="1" value="0" aria-label="Playback position"><time data-no-i18n></time></div>`;

// "2:07"; 0:00 while the length is not known yet.
export function trackTime(seconds) {
  const whole = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
  return `${Math.floor(whole / SECONDS_PER_MINUTE)}:${String(whole % SECONDS_PER_MINUTE).padStart(2, "0")}`;
}
// The id of the song `step` places from `id`; after the last one comes the first.
export function trackBeside(tracks, id, step) {
  const place = tracks.findIndex((track) => track.id === id) + step;
  return tracks[(place + tracks.length) % tracks.length].id;
}
// Writes only what changed, so the translator and the layout stay idle between seconds. Compared with the text written
// last, since the translator replaces what is on the page.
function setText(element, text) {
  if (element.dataset.shown === text) return;
  element.dataset.shown = element.textContent = text;
}
function showTime(bar, seconds, length) {
  setText(
    bar.querySelector("time"),
    `${trackTime(seconds)} / ${trackTime(length)}`,
  );
}
// current(): { bar, track, playing } on the Gallery, else null. Returns the function that redraws the bar.
export function installGalleryPlayer(music, current) {
  let dragging = false;
  const sync = () => {
    const now = current();
    if (!now?.bar) return;
    const { bar, track, playing } = now;
    bar.hidden = !track;
    if (!track) return;
    setText(bar.querySelector("b"), track.title);
    setText(bar.querySelector("small"), track.game);
    const play = bar.querySelector(".gallery-player-play"),
      label = playing ? "Pause" : "Play";
    if (play.dataset.shown !== label) {
      play.dataset.shown = play.title = label;
      play.setAttribute("aria-label", label);
      play.innerHTML = playing ? ICONS.pause : ICONS.play;
    }
    const slider = bar.querySelector("input");
    slider.disabled = !(music.duration > 0);
    if (dragging) return;
    slider.max = Math.floor(music.duration) || 0;
    slider.value = music.currentTime;
    showTime(bar, music.currentTime, music.duration);
  };
  for (const event of ["timeupdate", "durationchange"])
    music.addEventListener(event, sync);
  // Dragging moves only the shown time; the song jumps when the slider is let go.
  const slider = (e) => e.target.matches?.(".gallery-player input");
  document.addEventListener("input", (e) => {
    if (!slider(e)) return;
    dragging = true;
    showTime(e.target.parentElement, +e.target.value, music.duration);
  });
  document.addEventListener("change", (e) => {
    if (!slider(e)) return;
    dragging = false;
    seekMedia(music, +e.target.value).catch(() => sync());
  });
  return sync;
}
