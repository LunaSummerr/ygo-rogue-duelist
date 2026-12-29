// The card every duel opens with, "IT'S TIME TO DUEL": both duelists and their LP, with a bar under them while the duel
// loads behind it (user, 2026-12-25, UI ideas 31: one screen where a Time Wizard loading screen and this card followed
// each other). Opened by mobile.js for campaign duels, Tag Duels, Free Duels and the tutorial.
import { collectorTag, escapeEncounter as esc } from "./encounter-reveal.js";
import { loadingTipPanel } from "../core/loading-tips.js";

// How long the card of a new duel stays at least, its fade included (ms); shorter with reduced motion.
const MINIMUM_MS = 2800,
  REDUCED_MINIMUM_MS = 1500;
// When the opponent appears, after the player, and how long they are seen at least.
const OPPONENT_AT_MS = 850,
  REDUCED_OPPONENT_AT_MS = 350,
  OPPONENT_SEEN_MS = 1500;
const PLAYER_ENTRANCE_MS = 450,
  OPPONENT_ENTRANCE_MS = 550,
  FADE_IN_MS = 300,
  FADE_OUT_MS = 300;
// A duel that takes longer than this says what it is waiting for.
const SLOW_MS = 6000;
// How often the waits look whether the player left (ms).
const WATCH_MS = 50;

// The card on the page now; a new one replaces it.
let shown = null;

const portrait = ({ sprite, name, collector }) =>
  `<div class="versus-portrait"><img src="assets/${esc(sprite)}" alt=""><strong>${esc(name)}</strong>${collector ? collectorTag : ""}</div>`;

// One team: portraits and LP. The LP keep their place while they are not known yet.
const side = (team, people) =>
  `<div class="versus-side versus-${team}"><div class="versus-portraits">${people.map(portrait).join("")}</div><div class="versus-lp" hidden><small>LP</small><strong>0</strong></div></div>`;

// The card's markup. `players` and `opponents` are characters ({ name, sprite, collector }), `label` says which duel it is.
export const duelCardMarkup = ({ players, opponents, label = "" }) =>
  `<div class="encounter-aura"></div><div class="cinematic-copy"><h1>IT’S TIME TO DUEL</h1>${label ? `<p>${esc(label)}</p>` : ""}</div><div class="versus-stage">${side("player", players)}<strong class="versus-mark">VS</strong>${side("opponent", opponents)}</div><div class="duel-loading"><i class="duel-loading-bar"></i><small>Loading the offline EDOPro core…</small></div>`;

// Both entrances use transforms and opacity only: they keep running while the duel's engine keeps the page busy.
function playerEnters(card) {
  card.animate([{ opacity: 0 }, { opacity: 1 }], FADE_IN_MS);
  card
    .querySelector(".versus-player")
    .animate([{ opacity: 0, transform: "translateX(-90px)" }, { opacity: 1 }], {
      duration: PLAYER_ENTRANCE_MS,
      easing: "ease-out",
    });
}
const opponentEnters = (side) =>
  side.animate(
    [{ opacity: 0, transform: "translateX(110px) scale(.85)" }, { opacity: 1 }],
    {
      duration: OPPONENT_ENTRANCE_MS,
      easing: "cubic-bezier(.16,1,.3,1)",
    },
  );

// Shows the card and returns its controls:
//   showLP([yours, theirs])   fills in the LP once the duel is set up; a new duel's opponent comes in then, never
//                             before (a deck that is not allowed must not reveal who was picked)
//   entered()                 resolves when both sides stand still; work that blocks the page waits for it
//   ready()                   resolves when the card was up long enough to be taken away
//   close()                   fades it out over the duel drawn behind it
//   remove()                  takes it away at once (the duel could not start)
// `entrance` is for a new duel: the opponent comes in after the player and the card stays its full time. Without it (a
// resumed or free duel) both stand there and the card leaves as soon as the duel is loaded. The waits end early when
// `active()` turns false or the page is hidden.
export function openDuelCard({
  players,
  opponents,
  lp = null,
  label = "",
  entrance = false,
  tip = true,
  sound = () => {},
  active = () => true,
  reduced = matchMedia("(prefers-reduced-motion: reduce)").matches,
}) {
  shown?.remove();
  const card = document.createElement("section"),
    openedAt = performance.now(),
    age = () => performance.now() - openedAt,
    leavesAt = entrance
      ? (reduced ? REDUCED_MINIMUM_MS : MINIMUM_MS) - FADE_OUT_MS
      : 0;
  // The card's age when the opponent came in.
  let opponentAt = entrance ? Infinity : -Infinity;
  // .encounter-cinematic also keeps hotkeys, right-clicks and the first-visit tours waiting.
  card.className = "encounter-cinematic duel-intro";
  card.setAttribute("role", "status");
  card.innerHTML = duelCardMarkup({ players, opponents, label });
  if (tip) card.append(loadingTipPanel());
  document.body.append(card);

  const timers = [setTimeout(() => card.classList.add("slow"), SLOW_MS)];
  if (entrance) {
    card.querySelector(".versus-opponent").style.visibility = "hidden";
    sound("nextturn", 0.25);
    if (!reduced) playerEnters(card);
  }
  function meetOpponent() {
    const side = card.querySelector(".versus-opponent");
    opponentAt = age();
    side.style.visibility = "";
    if (!reduced) opponentEnters(side);
    sound("specialsummon", 0.3);
  }
  // Resolves once the card is as old as `after()` says, or when nobody is watching any more.
  const until = (after) =>
    new Promise((resolve) => {
      const look = () => {
        if (
          age() >= after() ||
          !active() ||
          document.hidden ||
          !card.isConnected
        )
          resolve();
        else setTimeout(look, WATCH_MS);
      };
      look();
    });

  shown = {
    showLP(points) {
      card.querySelectorAll(".versus-lp").forEach((element, team) => {
        element.querySelector("strong").textContent = Number(
          points[team],
        ).toLocaleString();
        element.hidden = false;
      });
      if (entrance)
        timers.push(
          setTimeout(
            meetOpponent,
            (reduced ? REDUCED_OPPONENT_AT_MS : OPPONENT_AT_MS) - age(),
          ),
        );
    },
    entered: () => until(() => opponentAt + OPPONENT_ENTRANCE_MS),
    ready: () =>
      until(() =>
        reduced ? leavesAt : Math.max(leavesAt, opponentAt + OPPONENT_SEEN_MS),
      ),
    async close() {
      if (!card.isConnected) return;
      card.style.pointerEvents = "none";
      if (!reduced)
        await card
          .animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: FADE_OUT_MS,
            fill: "forwards",
          })
          .finished.catch(() => {});
      this.remove();
    },
    remove() {
      timers.forEach(clearTimeout);
      card.remove();
      if (shown === this) shown = null;
    },
  };
  if (lp) shown.showLP(lp);
  return shown;
}
