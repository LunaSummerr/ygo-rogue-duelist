// Spin to Win (shadow relic, game/relics/relics_dec25.py; user, 2026-12-25): the 3-reel slot machine on the victory
// window. Python has already rolled and applied the spin (run.slot_spin); this only shows it. Imported by mobile.js.
// Each reel is drawn like the artwork of the card "7" (user, 2026-12-27): a white drum with sun rays between dark rails,
// red pointer arrows, red Matrix-font numbers with a yellow outline. Reel 1 shows the coins, Reel 2 the multiplier,
// Reel 3 the effect. The reels stop one after the other with a bump and a flash; a label appears under each, then the
// sum. Strips move with a transform transition and the rest is opacity/transform keyframes (cheap on low-end phones).

const STRIP_FACES = 9; // decoy faces above each result (_48-spin-to-win.scss $spin-decoys)
const SEVEN_EVERY = 4; // every 4th decoy face is a "7", like the card
const REEL_STOP_MS = [1000, 1600, 2300]; // when each reel stops
const REEL_SLOWS_MS = 280; // the blur ends this long before a reel stops
const COIN_FACES = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const MULTIPLIER_FACES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const SMALL_COINS = 100; // three-figure numbers use a smaller size to fit the drum
const SMALL_MULTIPLIER = 10;
const COIN_ICON = "assets/ui/coins.png";
const RELIC_ICON = "assets/ui/relics.png";

// Reel 3's label for each effect ("{0}" is the effect's value), its icon kind and its tone: good results keep the
// gold rays, bad ones turn them grey-blue, the two ultra-bad ones dark red (user, 2026-12-27).
const EFFECTS = {
  nothing: ["Nothing", "blank", "none"],
  bonus: ["+{0}% coins", "coin", "good"],
  heal: ["Heal {0} LP", "heal", "good"],
  hurt: ["Lose {0} LP", "hurt", "bad"],
  shiny: ["A Deck card turns shiny", "shiny", "good"],
  curse: ["A random curse on you in your next Duel", "curse", "bad"],
  reroll: ["1 free shop reroll", "reroll", "good"],
  copy: ["+1 copy of a Deck card", "copy", "good"],
  staple: ["Gain a random staple", "staple", "good"],
  lose_coins: ["Lose {0} coins", "coin-lost", "bad"],
  lose_share: ["Lose {0}% of your coins", "coin-share-lost", "bad"],
  hand: ["+1 card in your next opening hand", "hand", "good"],
  enemy_hand: [
    "+1 card in your next opponent's opening hand",
    "foe-hand",
    "bad",
  ],
  relic: ["Gain a random relic", "relic", "good"],
  lose_relic: ["Lose a random relic", "relic-lost", "bad"],
  lose_all: ["Lose all your coins", "coin-all-lost", "ultra"],
  one_lp: ["Start your next Duel with 1 LP", "one-lp", "ultra"],
};
const SHOP_LABELS = {
  cheaper: ["Shop {0}% cheaper", "shop-cheaper", "good"],
  dearer: ["Shop {0}% more expensive", "shop-dearer", "bad"],
};
const DECOY_EFFECTS = [
  ["bonus", 10],
  ["heal", 500],
  ["nothing", 0],
  ["relic", 0],
  ["reroll", 0],
  ["hurt", 500],
  ["copy", 0],
  ["shiny", 0],
  ["hand", 1],
];
// Symbol glyphs drawn in the reel's number style.
const GLYPHS = {
  blank: "–",
  heal: "♥",
  hurt: "♥",
  shiny: "✦",
  reroll: "↻",
  "shop-cheaper": "%",
  "shop-dearer": "%",
};

// [label, icon kind, tone] of a Reel 3 result.
function effectFace(effect, value) {
  if (effect === "shop") {
    const [label, icon, tone] = SHOP_LABELS[value < 0 ? "cheaper" : "dearer"];
    return [label.replace("{0}", Math.abs(value)), icon, tone];
  }
  const [label, icon, tone] = EFFECTS[effect] || EFFECTS.nothing;
  return [label.replace("{0}", value), icon, tone];
}

// A number or glyph in the "7"'s style; `tone` bad/ultra draws it navy, none grey.
function symbol(text, { small = false, tone = "good" } = {}) {
  return `<span class="spin-sym spin-${tone}${small ? " spin-small" : ""}">${text}</span>`;
}

// Small cards for the card results: two stacked (+1 copy), a fan of three (+1 in a hand), one with a star (staple).
function cards(kind, foe = false) {
  const tone = foe ? " spin-foe" : "";
  if (kind === "copy")
    return `<span class="spin-cards spin-copy${tone}"><b></b><b>+</b></span>`;
  if (kind === "staple")
    return `<span class="spin-cards spin-staple${tone}"><b>★</b></span>`;
  return `<span class="spin-cards spin-fan${tone}"><b></b><b></b><b></b><span class="spin-badge">+1</span></span>`;
}

// A picture of the game's (coins, relic, curse), greyed and crossed out when lost, with an optional caption under it.
function picture(src, { lost = false, caption = "" } = {}) {
  const image = `<img class="spin-pic" src="${src}" alt="">`;
  return `${lost ? `<span class="spin-lost">${image}</span>` : image}${caption}`;
}

function caption(text, big = false) {
  return `<span class="spin-caption${big ? " spin-caption-big" : ""}">${text}</span>`;
}

// The symbol of a Reel 3 effect. `spin` is the real result (its curse picks the curse icon), null for decoys.
function effectSymbol(effect, value, spin, helpers) {
  const [, icon, tone] = effectFace(effect, value);
  switch (icon) {
    case "coin":
      return picture(COIN_ICON, { caption: caption(`+${value}%`) });
    case "coin-lost":
      return picture(COIN_ICON, { lost: true });
    case "coin-share-lost":
      return picture(COIN_ICON, { lost: true, caption: caption(`${value}%`) });
    case "coin-all-lost":
      return picture(COIN_ICON, { lost: true, caption: caption("ALL", true) });
    case "relic":
      return picture(RELIC_ICON);
    case "relic-lost":
      return picture(RELIC_ICON, { lost: true });
    case "curse":
      return picture(
        helpers.esc(helpers.curseIconFile(spin?.curse || "frailty")),
      );
    case "copy":
    case "staple":
    case "hand":
      return cards(icon);
    case "foe-hand":
      return cards("hand", true);
    case "one-lp":
      return `${symbol("1", { tone: "bad" })}${caption("LP", true)}`;
    case "shop-cheaper":
    case "shop-dearer":
      return `${symbol("%", { small: true, tone })}${caption(icon === "shop-cheaper" ? "−" : "+")}`;
    default:
      return symbol(GLYPHS[icon] || "–", { tone });
  }
}

// A strip: decoy faces (every SEVEN_EVERY-th a "7"), then the result last (the reel scrolls down to it).
function strip(faces, result, face) {
  const decoys = Array.from({ length: STRIP_FACES }, (_, i) =>
    i % SEVEN_EVERY === 1
      ? symbol("7")
      : face(faces[(i * 7 + 3) % faces.length]),
  );
  return [...decoys, face(result)]
    .map(
      (html, i) =>
        `<div class="spin-face${i === STRIP_FACES ? " spin-result" : ""}">${html}</div>`,
    )
    .join("");
}

// What the spin changed, named under the sum: the card, relic or curse Reel 3 picked, the coins it took.
function detail(spin, { content, esc, cardName }) {
  if (spin.relic)
    return `<p class="spin-detail"><b>${esc(content.artifacts[spin.relic]?.[0] || spin.relic)}</b></p>`;
  if (spin.card)
    return `<p class="spin-detail"><b>${esc(cardName(spin.card))}</b></p>`;
  if (spin.curse)
    return `<p class="spin-detail"><b>${esc(content.curses[spin.curse]?.[0] || "")}</b></p>`;
  if (spin.lost)
    return `<p class="spin-detail">−${Number(spin.lost).toLocaleString()}</p>`;
  return "";
}

// Markup of the slot machine for the victory window ('' when the run has no spin). helpers: {content, esc,
// curseIconFile, cardName(id)}.
export function spinToWinMarkup(run, helpers) {
  const spin = run?.slot_spin;
  if (!spin) return "";
  const { esc } = helpers;
  const [effectLabel, , tone] = effectFace(spin.effect, spin.value);
  const reels = [
    strip(COIN_FACES, spin.coins, (n) =>
      symbol(n, { small: n >= SMALL_COINS }),
    ),
    strip(MULTIPLIER_FACES, spin.multiplier, (n) =>
      symbol(`×${n}`, { small: n >= SMALL_MULTIPLIER }),
    ),
    strip(DECOY_EFFECTS, [spin.effect, spin.value], ([effect, value]) =>
      effectSymbol(
        effect,
        value,
        effect === spin.effect ? spin : null,
        helpers,
      ),
    ),
  ];
  const labels = [
    `${spin.coins} coins`,
    `Multiply by ${spin.multiplier}`,
    effectLabel,
  ];
  const tones = ["good", "good", tone];
  return `<section class="spin-to-win" aria-label="Spin to Win"><h3>Spin to Win</h3><div class="spin-slots">${reels
    .map(
      (faces, i) =>
        `<div class="spin-slot spin-slot-${tones[i]}"><i></i><div class="spin-drum"><div class="spin-strip">${faces}</div></div></div>`,
    )
    .join(
      "",
    )}</div><div class="spin-labels">${labels.map((label) => `<span>${esc(label)}</span>`).join("")}</div><p class="spin-sum">${spin.coins} × ${spin.multiplier} = <b>${(spin.coins * spin.multiplier).toLocaleString()}</b> <img src="${COIN_ICON}" alt=""></p>${detail(spin, helpers)}</section>`;
}

// Starts the reels (call once the markup is in the window). Reduced motion shows the results at once.
export function playSpinToWin(section) {
  if (!section) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    section.classList.add("spin-done");
    return;
  }
  const slots = [...section.querySelectorAll(".spin-slot")];
  const labels = [...section.querySelectorAll(".spin-labels span")];
  requestAnimationFrame(() =>
    slots.forEach((slot, i) => {
      slot.style.setProperty("--spin-ms", `${REEL_STOP_MS[i]}ms`);
      slot.classList.add("spin-go");
      setTimeout(
        () => slot.classList.add("spin-slowing"),
        REEL_STOP_MS[i] - REEL_SLOWS_MS,
      );
      setTimeout(() => {
        slot.classList.add("spin-landed");
        labels[i]?.classList.add("spin-on");
      }, REEL_STOP_MS[i]);
    }),
  );
  setTimeout(() => section.classList.add("spin-done"), REEL_STOP_MS.at(-1));
}
