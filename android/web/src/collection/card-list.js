// The endless list of Collection › Cards (user, 2026-12-25: "scroll on instead of 60 pages"), the Card Picker and the
// custom deck editor (user, 2026-12-28). Only the cards near the
// ones on show are drawn: more are added at either end as the player scrolls, and a letter or the End key starts the
// list somewhere else without drawing what lies between.
//
// Cheap on purpose (low-end Android WebViews): two marks at the ends of the grid are watched by one
// IntersectionObserver, there is no scroll listener, and pictures load lazily.

// Cards drawn at once, and how close to an end (px) the next ones are added.
const CHUNK = 48;
const EDGE_MARGIN_PX = 700;
// Once this many are drawn, the ones farthest from the cards on show are taken away again, down to KEEP.
const MOST_DRAWN = 600,
  KEEP = 300;
// A page step leaves this part of the last page on screen.
const PAGE_OVERLAP = 0.15;
// The letter on show is the last one that starts above this line of the list.
const LETTER_LINE = "-70%";
const FAR_ABOVE = "100000px";

// Markup of the empty list; startCardList fills it.
export const cardListMarkup = (empty) =>
  `<div class="scroll card-list" data-page-list><i data-list-end="start"></i><div class="cardgrid"></div><i data-list-end="end"></i>${empty}</div>`;

// Fills the list. count: how many cards there are; tile(index): one card's markup; letterAt(index): the letter it is
// filed under, or null when the list is not in name order; onLetter(letter): the letter now on show;
// grid: the selector of the cards' grid in the box;
// place: what a former list's place() returned, to come back to the same spot.
export function startCardList(
  box,
  {
    count,
    tile,
    letterAt = () => null,
    onLetter = () => {},
    grid: gridSelector = ".cardgrid",
    place = null,
  },
) {
  const grid = box.querySelector(gridSelector),
    ends = [...box.querySelectorAll("[data-list-end]")];
  // The cards drawn now: from up to (not including) to.
  let from = 0,
    to = 0;
  const tiles = (first, last) =>
    Array.from({ length: last - first }, (_, i) => tile(first + i)).join("");
  const columns = () =>
    getComputedStyle(grid).gridTemplateColumns.split(" ").length || 1;
  // Whole rows are drawn before a card, so the cards after it keep their columns when earlier ones are added.
  const rowStart = (index) => Math.max(0, index - (index % columns()));

  // ---- The letter on show: watches the first card of each letter. ----
  const above = new Set();
  // The letter just jumped to stays the one on show until the list scrolls: its first card can share a row with others.
  let asked = null;
  const reportLetter = () => {
    if (!count) return;
    if (asked?.scrollTop === box.scrollTop) return onLetter(asked.letter);
    onLetter(letterAt(above.size ? Math.max(...above) : from));
  };
  const letterObserver =
    typeof IntersectionObserver === "function" && count && letterAt(0) !== null
      ? new IntersectionObserver(
          (entries) => {
            for (const { target, isIntersecting } of entries) {
              const index = Number(target.dataset.letterStart);
              if (isIntersecting) above.add(index);
              else above.delete(index);
            }
            reportLetter();
          },
          { root: box, rootMargin: `${FAR_ABOVE} 0px ${LETTER_LINE} 0px` },
        )
      : null;
  function watchLetters(first, last) {
    if (!letterObserver) return;
    for (let index = first; index < last; index++) {
      if (index && letterAt(index) === letterAt(index - 1)) continue;
      const card = grid.children[index - from];
      card.dataset.letterStart = index;
      letterObserver.observe(card);
    }
  }

  // ---- Drawing. ----
  // Runs a change above the cards on show and scrolls along with it, so they stay where they are.
  function changeAbove(change) {
    const height = box.scrollHeight;
    change();
    box.scrollTop += box.scrollHeight - height;
  }
  // Takes away the cards from first up to (not including) last.
  function remove(first, last) {
    for (const card of [...grid.children].slice(first - from, last - from)) {
      if (card.dataset.letterStart) {
        letterObserver?.unobserve(card);
        above.delete(Number(card.dataset.letterStart));
      }
      card.remove();
    }
  }
  function addAfter() {
    const first = to;
    to = Math.min(count, to + CHUNK);
    grid.insertAdjacentHTML("beforeend", tiles(first, to));
    watchLetters(first, to);
    if (to - from <= MOST_DRAWN) return;
    const start = rowStart(to - KEEP);
    changeAbove(() => remove(from, start));
    from = start;
  }
  function addBefore() {
    const last = from;
    from = rowStart(Math.max(0, from - CHUNK));
    changeAbove(() => grid.insertAdjacentHTML("afterbegin", tiles(from, last)));
    watchLetters(from, last);
    if (to - from <= MOST_DRAWN) return;
    remove(from + KEEP, to);
    to = from + KEEP;
  }
  function draw(first, last) {
    letterObserver?.disconnect();
    above.clear();
    from = rowStart(Math.min(first, Math.max(0, count - 1)));
    to = Math.min(count, last);
    grid.innerHTML = tiles(from, to);
    watchLetters(from, to);
  }

  const endObserver =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          (entries) => {
            if (!box.isConnected) return stop();
            const near = new Set(
              entries
                .filter((entry) => entry.isIntersecting)
                .map((entry) => entry.target.dataset.listEnd),
            );
            if (near.has("end") && to < count) addAfter();
            else if (near.has("start") && from > 0) addBefore();
            else return;
            watchEnds();
          },
          { root: box, rootMargin: `${EDGE_MARGIN_PX}px 0px` },
        )
      : null;
  // Watching afresh makes the observer answer once for the new layout, so a short addition is followed by the next.
  function watchEnds() {
    endObserver?.disconnect();
    for (const end of ends) endObserver?.observe(end);
  }
  function stop() {
    endObserver?.disconnect();
    letterObserver?.disconnect();
  }

  // Shows the list from one card on, with the rows before it ready above.
  function showAt(index, letter = null) {
    if (!count) return;
    draw(Math.max(0, index - CHUNK), index + CHUNK);
    box.scrollTop = grid.children[index - from]?.offsetTop - grid.offsetTop;
    asked = letter && { letter, scrollTop: box.scrollTop };
    reportLetter();
    watchEnds();
  }

  draw(place?.from || 0, place?.to || (endObserver ? CHUNK : count));
  if (place) box.scrollTop = place.scrollTop;
  reportLetter();
  watchEnds();

  return {
    showAt,
    showLetter(letter) {
      for (let index = 0; index < count; index++)
        if (letterAt(index) === letter) return showAt(index, letter);
    },
    showStart: () => showAt(0),
    showEnd: () => showAt(count - 1),
    place: () => ({ from, to, scrollTop: box.scrollTop }),
    stop,
  };
}

// Scrolls a list by one screen (page keys, a controller's triggers) and returns the first tile now fully on show.
export function turnPage(box, direction) {
  box.scrollTop += direction * box.clientHeight * (1 - PAGE_OVERLAP);
  const top = box.getBoundingClientRect().top;
  return [...box.querySelectorAll("button.cardbtn")].find(
    (tile) => tile.getBoundingClientRect().top >= top,
  );
}
