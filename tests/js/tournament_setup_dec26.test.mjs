// The Tournament page before the start (tournament-setup.js, cpu-tournament.js, cpu-viewer.js; UI idea 63.3): every
// setting, the line-up and Start on one page, and what the rows do to the line-up.
import { expect, it, vi } from "vitest";
import {
  cleanSettings,
  deckLabel,
  fillRandom,
  filled,
  newTournament,
  readSettingsForm,
} from "../../android/web/src/replays/cpu-tournament.js";
import { tournamentSetupMarkup } from "../../android/web/src/replays/tournament-setup.js";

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
vi.stubGlobal("document", { addEventListener: vi.fn() });
vi.stubGlobal("Audio", class {});
const { CPUViewer } =
    await import("../../android/web/src/replays/cpu-viewer.js"),
  { SandboxSetup } =
    await import("../../android/web/src/modes/sandbox-setup.js");

const TIERS = ["Tier 1", "Tier 2", "Tier 3", "Endless"],
  DUELISTS = 12,
  ids = Array.from({ length: DUELISTS }, (_, i) => i + 1),
  byId = (value) => Object.fromEntries(ids.map((id) => [id, value(id)])),
  content = {
    cards: [],
    artifacts: {},
    characters: byId((id) => ({ name: `Duelist ${id}`, sprite: `${id}.png` })),
    cpuDecks: byId(() =>
      TIERS.map((label) => ({ label, main: [1, 2, 3], extra: [] })),
    ),
  };
function openTournament(Setup) {
  const root = {
      innerHTML: "",
      addEventListener: vi.fn(),
      querySelector: () => null,
    },
    viewer = new Setup({ root, content, dialog: vi.fn(), options: {} });
  viewer.action("tournament", { dataset: {} });
  const set = (name, value) =>
    viewer.action("t-set", { dataset: { set: name, value: String(value) } });
  return { viewer, root, set };
}
const tierOf = (slot) => deckLabel(content.cpuDecks[slot.id][slot.tier]);

it("keeps the page's rows with the device's settings", () => {
  expect(cleanSettings()).toMatchObject({
    size: 8,
    lineup: "random",
    deckTier: "",
  });
  const chosen = { size: 16, lineup: "choose", deckTier: "Tier 2", tag: true };
  expect(cleanSettings(chosen)).toMatchObject(chosen);
  expect(cleanSettings({ size: 5, deckTier: "Tier 9" })).toEqual(
    cleanSettings(),
  );
  // The gear's window does not show the rows, so it may not reset them.
  expect(readSettingsForm({ lp: "4000" }, chosen)).toMatchObject({
    ...chosen,
    lp: 4000,
  });
});

it("draws only decks of the chosen tier", () => {
  const tournament = newTournament(8, { deckTier: "Tier 3" });
  fillRandom(tournament, content, ids);
  expect(tournament.slots.map(tierOf)).toEqual(Array(8).fill("Tier 3"));
});

it("opens ready to start, and every row redraws a random line-up", () => {
  const { viewer, root, set } = openTournament(CPUViewer);
  expect(viewer.tournament.size).toBe(8);
  expect(filled(viewer.tournament)).toBe(true);
  expect(root.innerHTML).toContain('data-cpu="t-start"');
  expect(root.innerHTML).toContain('data-set="deckTier"');
  set("size", 16);
  expect(viewer.tournament.slots).toHaveLength(16);
  expect(filled(viewer.tournament)).toBe(true);
  set("tag", true);
  expect(viewer.tournament.slots.every((slot) => slot.mate)).toBe(true);
  set("deckTier", "Tier 1");
  expect(new Set(viewer.tournament.slots.map(tierOf))).toEqual(
    new Set(["Tier 1"]),
  );
});

it("keeps duelists chosen by hand and draws the rest at the start", async () => {
  const { viewer, set } = openTournament(CPUViewer);
  viewer.playMatch = vi.fn();
  set("lineup", "choose");
  expect(viewer.tournament.slots).toEqual(Array(8).fill(null));
  await viewer.action("t-slot", { dataset: { slot: "1" } });
  await viewer.action("t-pick", { dataset: { id: "4", tier: "2" } });
  set("size", 4);
  expect(viewer.tournament.slots).toEqual([
    null,
    { id: 4, tier: 2 },
    null,
    null,
  ]);
  await viewer.action("t-start", { dataset: {} });
  expect(viewer.playMatch).toHaveBeenCalled();
  expect(filled(viewer.tournament)).toBe(true);
  expect(viewer.tournament.slots[1]).toMatchObject({ id: 4, tier: 2 });
});

it("changes one duelist of a random line-up without drawing the others again", async () => {
  const { viewer } = openTournament(CPUViewer),
    before = [...viewer.tournament.slots];
  await viewer.action("t-slot", { dataset: { slot: "0" } });
  await viewer.action("t-pick", { dataset: { id: "7", tier: "0" } });
  expect(viewer.tournament.slots.slice(1)).toEqual(before.slice(1));
  expect(viewer.tournament.settings.lineup).toBe("choose");
  // The next tournament is drawn at random again.
  expect(viewer.tournamentSettings().lineup).toBe("random");
});

it("gives Free Duels the player's slot and no line-up or tier row", () => {
  const { viewer, root, set } = openTournament(SandboxSetup);
  const mine = () => viewer.tournament.slots.filter((slot) => slot.you);
  expect(mine()).toHaveLength(1);
  expect(filled(viewer.tournament)).toBe(true);
  expect(root.innerHTML).not.toContain('data-set="lineup"');
  expect(root.innerHTML).not.toContain('data-set="deckTier"');
  expect(root.innerHTML).not.toContain('data-value="32"');
  set("size", 16);
  expect(viewer.tournament.slots).toHaveLength(16);
  expect(mine()).toHaveLength(1);
  expect(filled(viewer.tournament)).toBe(true);
});

it("shows the first round match by match", () => {
  const tournament = newTournament(8, { lineup: "choose" }),
    markup = tournamentSetupMarkup(tournament, content);
  expect(markup.match(/class="t-pair"/g)).toHaveLength(4);
  expect(markup.match(/data-cpu="t-slot"/g)).toHaveLength(8);
  expect(markup).toContain("Fill empty slots");
});
