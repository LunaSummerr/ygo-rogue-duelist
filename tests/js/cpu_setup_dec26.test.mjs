// The setup screen of Free Duels and Watch CPU duel (cpu-viewer.js, sandbox-setup.js, cpu-setup-view.js): the search field
// above the duelists and Watch CPU duel's match-up poster (UI ideas 61.1 and 62.1).
import { expect, it, vi } from "vitest";
import { nameMatches } from "../../android/web/src/replays/cpu-setup-view.js";

// No duel is played here, so the engine stays out (its compiled core is not in every checkout).
vi.mock("../../android/web/src/engine/engine.js", () => ({
  loadDuelResources: vi.fn(),
}));
vi.mock("../../android/web/src/engine/duel.js", () => ({
  MobileDuel: class {},
  L: {},
}));
vi.mock("../../android/web/src/engine/tag-duel.js", () => ({
  TagDuel: class {},
}));
// The sound code wants a page and audio elements.
vi.stubGlobal("document", { addEventListener: vi.fn() });
vi.stubGlobal("Audio", class {});
const { CPUViewer } =
    await import("../../android/web/src/replays/cpu-viewer.js"),
  { SandboxSetup } =
    await import("../../android/web/src/modes/sandbox-setup.js");

const deck = { main: [1, 2, 3], extra: [] },
  duelist = (name, extra) => ({ name, sprite: `${name}.png`, ...extra }),
  content = {
    cards: [],
    artifacts: {},
    characters: {
      1: duelist("Yami Yugi"),
      2: duelist("Seto Kaiba"),
      3: duelist("Élan"),
      4: duelist("Kaiba fan", { ultimate_collector: true }),
    },
    cpuDecks: { 1: [deck, deck], 2: [deck, deck], 3: [deck], 4: [deck] },
  };
// A page element that only keeps its markup; the roster inside it is a second one.
function openSetup(Setup) {
  const roster = { innerHTML: "", scrollTop: 9 },
    root = {
      innerHTML: "",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      querySelector: (selector) =>
        selector.endsWith(".roster") ? roster : null,
    };
  const viewer = new Setup({
    root,
    content,
    inspect: vi.fn(),
    dialog: vi.fn(),
    onExit: vi.fn(),
  });
  return { viewer, root, roster };
}
const ids = (markup) =>
  [...markup.matchAll(/data-cpu="character" data-id="(\d+)"/g)].map((hit) =>
    Number(hit[1]),
  );

it("matches every word of the search, without case or accents", () => {
  expect(nameMatches("Seto Kaiba", "kaiba se")).toBe(true);
  expect(nameMatches("Élan", "elan")).toBe(true);
  expect(nameMatches("Seto Kaiba", "seto wheeler")).toBe(false);
  expect(nameMatches("Seto Kaiba", "")).toBe(true);
});

it("narrows the duelists of both tabs while typing and keeps the search on a redraw", () => {
  for (const Setup of [CPUViewer, SandboxSetup]) {
    const { viewer, root, roster } = openSetup(Setup);
    expect(ids(root.innerHTML)).toEqual([1, 2, 3]);
    viewer.searchRoster("KAI");
    expect(ids(roster.innerHTML)).toEqual([2, 4]);
    expect(roster.innerHTML).toMatch(
      /class="portrait +named" [^>]*data-id="4"/,
    );
    expect(roster.scrollTop).toBe(0);
    viewer.setup();
    expect(root.innerHTML).toContain('value="KAI"');
    expect(ids(root.innerHTML)).toEqual([2, 4]);
    viewer.searchRoster("nobody");
    expect(roster.innerHTML).toContain("Nothing matches this search.");
  }
});

it("shows both duelists of a watched duel, each with their own deck buttons", async () => {
  const { viewer, root } = openSetup(CPUViewer);
  expect(root.innerHTML.match(/class="cpu-poster-side /g)).toHaveLength(2);
  expect(root.innerHTML).not.toContain("cpu-side-tabs");
  await viewer.action("tier", { dataset: { side: "1", tier: "1" } });
  expect(viewer.tiers).toEqual([0, 1]);
  expect(viewer.editSide).toBe(1);
  // Looking at a deck does not change the side the duelists are chosen for.
  await viewer.action("deck", { dataset: { side: "0" } });
  expect(viewer.dialog).toHaveBeenCalledWith(
    "CPU 1 · Deck 1",
    expect.any(String),
  );
  expect(viewer.editSide).toBe(1);
  await viewer.action("character", { dataset: { id: "3" } });
  expect(viewer.characters).toEqual([1, 3]);
});

it("keeps the seat tabs and the relic button of Free Duels", () => {
  const { root } = openSetup(SandboxSetup);
  expect(root.innerHTML).toContain("cpu-side-tabs");
  expect(root.innerHTML).toContain('data-cpu="relics"');
  expect(root.innerHTML).not.toContain("cpu-poster");
});
