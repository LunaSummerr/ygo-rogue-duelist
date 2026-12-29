// The windows of Settings › Sound that choose music: per screen and per opponent (what gets the music left, the tracks
// right; user, 2026-12-25, UI ideas 86.2), and the track list of one duelist. On a narrow screen the two sides are two
// steps with a Back button. mobile.js opens them and saves the picks.

// Music per Screen: the screens whose music can be chosen, as settings.screenMusic names them.
export const SCREEN_MUSIC = [
  ["title", "Main menu and other menus"],
  ["characters", "Duelist select"],
  ["draft", "Draft and route map"],
  ["shop", "Shop"],
  ["duel", "Duels"],
  ["boss", "Boss route and cursed shop"],
  ["packs", "Opening packs"],
  ["victory", "Run won"],
  ["defeat", "Run lost"],
  ["champion", "World Champion encore and Tag PvP"],
];

// One track: its preview button (none for the default entry, which has no id), title and game, then its own buttons.
const trackRow = ({ id, title, game }, chosen, buttons, esc) =>
  `<div class="music-row${chosen ? " chosen" : ""}">${id ? `<button type="button" class="music-play" data-do="music-play" data-track="${esc(id)}" aria-label="Play" aria-pressed="false">▶</button>` : '<span class="music-play-gap"></span>'}<span class="music-row-text"><b>${esc(title)}</b>${game ? `<small>${esc(game)}</small>` : ""}</span>${buttons}</div>`;
const current = (shown) => (shown ? 'aria-current="true"' : "");
const resetAll = (action, picks) =>
  `<button type="button" data-do="${action}" ${Object.keys(picks).length ? "" : "disabled"}>Reset all to default</button>`;

// The choices for one duelist: the first entry keeps the default. kind: "opponent" (key: name) or "character" (key: index).
export function duelTrackRows({ kind, key, chosen = "", first, tracks }, esc) {
  return [{ id: "", ...first }, ...tracks].map((track) => {
    const on = track.id === chosen;
    return trackRow(
      track,
      on,
      `<button type="button" data-do="music-pick" data-kind="${kind}" data-key="${esc(String(key))}" data-track="${esc(track.id)}" ${on ? "disabled" : ""}>${on ? "Chosen" : "Choose"}</button>${kind === "opponent" && track.id ? `<button type="button" class="music-all" data-do="music-all" data-track="${esc(track.id)}" title="Use this track against every opponent">For all</button>` : ""}`,
      esc,
    );
  });
}

// Music per Screen. picks: settings.screenMusic; shown: the screen whose tracks are listed; picking: a narrow screen
// shows that list instead of the screens.
export function screenMusicView({ tracks, picks, shown, picking }, esc) {
  const mine = new Set(picks[shown] || []),
    titleOf = (id) => tracks.find((track) => track.id === id)?.title || id,
    summary = (ids) =>
      !ids?.length
        ? "Default"
        : ids.length === 1
          ? titleOf(ids[0])
          : `${ids.length} tracks`;
  return {
    kind: "screen",
    title: "Music per Screen",
    intro: "Tap a screen to choose its tracks.",
    back: "screen-music-roster",
    shown,
    picking,
    reset: resetAll("screen-music-reset", picks),
    listClass: "screen-music-list",
    list: SCREEN_MUSIC.map(
      ([key, label]) =>
        `<button type="button" class="screen-music${picks[key]?.length ? " has-pick" : ""}" data-do="screen-music" data-screen="${key}" ${current(key === shown)}><b>${esc(label)}</b><small>${esc(summary(picks[key]))}</small></button>`,
    ),
    head: `<span class="music-row-text"><b>${esc(SCREEN_MUSIC.find(([key]) => key === shown)?.[1] || shown)}</b><small>${mine.size ? "Your tracks take turns here." : "The game's music plays here."}</small></span><button type="button" data-do="screen-music-clear" data-screen="${esc(shown)}" ${mine.size ? "" : "disabled"}>Back to default</button>`,
    tracks: tracks.map((track) => {
      const on = mine.has(track.id);
      return trackRow(
        track,
        on,
        `<button type="button" data-do="screen-music-pick" data-screen="${esc(shown)}" data-track="${esc(track.id)}" aria-pressed="${on}">${on ? "Added" : "Add"}</button>`,
        esc,
      );
    }),
  };
}

// Music per Opponent. opponents: [{name, sprite}]; first: the default entry of the opponent shown.
export function opponentMusicView(
  { tracks, picks, shown, picking, opponents, first },
  esc,
) {
  const chosen = tracks.find((track) => track.id === picks[shown]);
  return {
    kind: "opponent",
    title: "Duel Music",
    intro:
      "Tap an opponent to choose the track you hear against them. Boss duels keep the boss's music.",
    back: "music-roster",
    shown,
    picking,
    reset: resetAll("music-reset", picks),
    listClass: "music-roster",
    list: opponents.map(
      ({ name, sprite }) =>
        `<button type="button" class="music-opponent${picks[name] ? " has-pick" : ""}" data-do="music-opponent" data-name="${esc(name)}" ${current(name === shown)}>${sprite ? `<img loading="lazy" src="assets/${esc(sprite)}" alt="">` : ""}<span>${esc(name)}</span>${picks[name] ? '<b class="music-pick-mark" aria-label="Custom track">♪</b>' : ""}</button>`,
    ),
    head: `<span class="music-row-text"><b>${esc(shown)}</b><small>${esc(chosen?.title || first.title)}</small></span>`,
    tracks: duelTrackRows(
      { kind: "opponent", key: shown, chosen: picks[shown], first, tracks },
      esc,
    ),
  };
}

const windowMarkup = (view) =>
  `<p class="muted music-intro">${view.intro}</p><div class="music-panes" data-music-window="${view.kind}"><section class="music-side"><div class="music-menu-actions">${view.reset}</div><div class="${view.listClass}">${view.list.join("")}</div></section><section class="music-tracks"><div class="music-tracks-head">${view.head}</div><div class="music-list">${view.tracks.join("")}</div></section></div>`;

// The view on screen, so that a pick changes only the rows that differ: the pictures do not flash and the lists keep
// their place.
let drawn = null;
function changeRows(host, before, after) {
  after.forEach((row, i) => {
    if (row !== before[i]) host.children[i].outerHTML = row;
  });
}
// Puts the focus back on the button at `index` after its row was replaced, or beside it. A button of the step that was
// left is hidden: then the focus goes to what the new step begins with.
function keepFocus(root, index, picking) {
  const buttons = root.querySelectorAll("button"),
    start = picking ? ".music-back" : '.music-side [aria-current="true"]',
    near = buttons[index]?.offsetParent
      ? [buttons[index], buttons[index - 1]]
      : [];
  [...near, root.querySelector(start)]
    .find((button) => button && !button.disabled)
    ?.focus({ preventScroll: true });
}

// Shows a view of the two functions above in the dialog `root`; dialog(title, body) opens a new window there.
export function showMusicWindow(view, { root, dialog, btn }) {
  let panes = root.querySelector(`[data-music-window="${view.kind}"]`);
  if (root.open && panes && drawn) {
    const focused = [...root.querySelectorAll("button")].indexOf(
      document.activeElement,
    );
    panes.querySelector(".music-side .music-menu-actions").innerHTML =
      view.reset;
    panes.querySelector(".music-tracks-head").innerHTML = view.head;
    changeRows(
      panes.querySelector(`.${view.listClass}`),
      drawn.list,
      view.list,
    );
    const list = panes.querySelector(".music-list");
    changeRows(list, drawn.tracks, view.tracks);
    if (view.shown !== drawn.shown) list.scrollTop = 0;
    panes.classList.toggle("picking", view.picking);
    if (focused >= 0) keepFocus(root, focused, view.picking);
  } else {
    dialog(view.title, windowMarkup(view));
    panes = root.querySelector(".music-panes");
    panes.classList.toggle("picking", view.picking);
    root
      .querySelector(".modal-head")
      .insertAdjacentHTML(
        "beforeend",
        btn("Back", view.back, "", "music-back"),
      );
    panes
      .querySelector('.music-side [aria-current="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }
  drawn = view;
}

// Marks the preview button of the track that is playing (null: none).
export function markPlaying(root, playing) {
  for (const button of root.querySelectorAll('[data-do="music-play"]')) {
    const on = button.dataset.track === playing;
    button.classList.toggle("playing", on);
    button.setAttribute("aria-pressed", String(on));
    button.textContent = on ? "■" : "▶";
  }
}
