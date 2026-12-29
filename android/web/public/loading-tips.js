// Classic script loaded from index.html (not a module) before the game scripts: the tips of the loading screens. It runs
// before mobile.js has downloaded, so a tip can be read, and tapped for the next one, during the whole start.
// Exposes window.loadingTips; the game's modules reach it through src/core/loading-tips.js.
(() => {
  // One short tip for the loading screens. Keep these true: they repeat for every player.
  const tips = [
    "Winning with exact lethal damage pays bonus coins.",
    "Summoning or activating your signature cards earns coins.",
    "Tribute Summoning high-Level monsters earns coins.",
    "Burn damage and healing both earn coins.",
    "Winning in fewer turns pays a bigger bonus.",
    "Character packs are usually better value than other packs.",
    "If you have the coins, reroll the shop for better relics.",
    "Reveal an opponent before you pick them, and prepare for their deck.",
    "Deck Spyglass shows every opponent's decklist.",
    "Keep some backrow removal in your deck.",
    "Hold a card in the deck editor to inspect it.",
    "Tap a monster in a duel to see which relics and cards are changing it.",
    "Clear a run to unlock the next Challenge Level for that character.",
    "Clear Challenge Level 2 with a character to unlock their second loadout.",
    "Change how big deck cards are under Settings, Display.",
  ];

  const randomIndex = (random = Math.random) =>
    Math.floor(random() * tips.length);

  // Fills a tip panel (an empty button.loading-tip) with one tip; the panel remembers which one it shows.
  function show(panel, index = randomIndex()) {
    panel.dataset.tip = index;
    const label = document.createElement("small"),
      text = document.createElement("b");
    label.textContent = "Tap for the next tip";
    text.textContent = tips[index];
    panel.replaceChildren(label, text);
  }

  addEventListener("click", (event) => {
    const panel = event.target.closest?.(".loading-tip");
    if (panel) show(panel, (Number(panel.dataset.tip) + 1) % tips.length);
  });

  window.loadingTips = { tips, show };
  document.querySelectorAll(".loading-tip").forEach((panel) => show(panel));
})();
