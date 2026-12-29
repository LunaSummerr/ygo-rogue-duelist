// The How to Play page (Settings › About and Tutorial › How to Play; user, 2026-12-25: "generally update the entire
// tutorial page"): topics on the left, the topic's short texts with a picture beside each one, and a button that opens
// what the topic is about. The texts and pictures come from assets/data/tutorial.json; mobile.js draws the page.
//
// A topic: {title, play: [names of PLAY], video: link, sections: [{title, text, image, images}]}. A section without a
// picture is text alone.

// What a topic can start: the button's text, its data-do action, and whether it is open to the player yet.
const PLAY = {
  lesson: { label: "Play the Tutorial Duel", action: "lesson-start" },
  run: { label: "Start a run", action: "characters" },
  tag: { label: "Open Tag Duels", action: "tag" },
  draft: { label: "Open Draft Duels", action: "draft-pvp" },
  collector: { label: "Open Ultimate Collector", action: "collector" },
  sandbox: { label: "Open Free Duels", action: "sandbox", needs: "sandbox" },
  cpu: { label: "Watch a CPU duel", action: "cpu" },
  collection: { label: "Open Collection", action: "collection" },
  cosmetics: { label: "Open Cosmetics", action: "cosmetics" },
};

// The buttons under a topic's title. The first is the main one; a mode the player has not unlocked is left out.
function playButtons(page, { btn, unlocked }) {
  const names = (page.play || []).filter(
    (name) =>
      PLAY[name] && (!PLAY[name].needs || unlocked.has(PLAY[name].needs)),
  );
  return names
    .map((name, i) =>
      btn(
        PLAY[name].label,
        PLAY[name].action,
        "",
        i ? "tutorial-play" : "tutorial-play main-action",
      ),
    )
    .join("");
}

const videoLink = (page, esc) =>
  page.video
    ? `<a class="tutorial-video" href="${esc(page.video)}" target="_blank" rel="noopener noreferrer">▶ Watch the Yu-Gi-Oh! beginner video</a>`
    : "";

// One picture; a tap enlarges it.
const shot = (src, title, esc) =>
  `<button class="tutorial-shot" data-do="tutorial-image" data-src="${esc(src)}" data-label="${esc(title)}" aria-label="Enlarge screenshot: ${esc(title)}"><img loading="lazy" decoding="async" src="assets/${esc(src)}" alt="${esc(title)} — example game screen"></button>`;

function section(part, esc) {
  const pictures = (part.images || [part.image]).filter(Boolean);
  return `<section class="tutorial-section"><div class="tutorial-words"><h3>${esc(part.title)}</h3><p>${esc(part.text)}</p></div>${pictures.length ? `<figure>${pictures.map((src) => shot(src, part.title, esc)).join("")}</figure>` : ""}</section>`;
}

// The page's body. index: the topic on show; tools: {btn, esc} of mobile.js and unlocked, a Set of the modes open so far.
export function howToPlayMarkup(pages, index, { btn, esc, unlocked }) {
  const page = pages[index] || pages[0];
  const topics = pages
    .map((topic, i) =>
      btn(
        `<span class="tutorial-number">${i + 1}</span><span>${esc(topic.title)}</span>`,
        "tutorial-page",
        `data-index="${i}" aria-current="${i === index ? "page" : "false"}"`,
        i === index ? "primary" : "",
      ),
    )
    .join("");
  const start = playButtons(page, { btn, unlocked }) + videoLink(page, esc);
  const step = (label, to, cls) =>
    pages[to]
      ? btn(
          `<small>${label}</small><span>${esc(pages[to].title)}</span>`,
          "tutorial-page",
          `data-index="${to}"`,
          cls,
        )
      : "<span></span>";
  return `<div class="tutorial-layout"><nav aria-label="Tutorial categories">${topics}</nav><article class="panel"><h2>${esc(page.title)}</h2>${start ? `<div class="tutorial-start">${start}</div>` : ""}${(page.sections || []).map((part) => section(part, esc)).join("")}<div class="tutorial-steps">${step("Previous", index - 1, "tutorial-previous")}${step("Next", index + 1, "tutorial-next")}</div></article></div><footer class="settings-footer">${btn("Back", "tutorial-back")}</footer>`;
}

// On a phone the topics are one row that scrolls sideways: brings the topic on show into it.
export function showCurrentTopic(root) {
  root
    .querySelector('.tutorial-page nav [aria-current="page"]')
    ?.scrollIntoView({ block: "nearest", inline: "center" });
}
