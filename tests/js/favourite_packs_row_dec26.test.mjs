// Favourite packs as pictures in Character settings (user, 2026-12-25, UI ideas 12.3).
import { describe, expect, it } from "vitest";
import { favouritePacksRow } from "../../android/web/src/campaign/favourite-packs-row.js";
import {
  characterPane,
  everyonesFavouritePacks,
  packsFor,
  setPackFavourite,
} from "../../android/web/src/campaign/character-settings.js";
import {
  loadFavouritePacks,
  packStar,
} from "../../android/web/src/packs/pack-favourites.js";
import { relicChoiceMarkup } from "../../android/web/src/relics/feedback-ui.js";

const packName = (id) => ({ LOB: "Legend of <Blue Eyes>" })[id] || id;

describe("favourite packs row", () => {
  it("shows every favourite as a picture that removes it", () => {
    const row = favouritePacksRow(4, ["LOB", "MRD"], packName);
    expect(row.match(/data-do="char-pack-toggle"/g)).toHaveLength(2);
    expect(row).toContain("assets/packs/LOB.jpg");
    expect(row).toContain(
      "Remove from favourites: Legend of &lt;Blue Eyes&gt;",
    );
    expect(row).toContain('data-do="char-packs-clear" data-char-index="4"');
  });

  it("without a favourite shows only the +, and keeps the list closed", () => {
    const row = favouritePacksRow(4, [], packName);
    expect(row).toContain('data-do="char-packs-add" aria-expanded="false"');
    expect(row).not.toContain("char-packs-clear");
    expect(row).not.toContain("char-pack-toggle");
    expect(row).toContain('class="char-pack-picker" hidden');
  });

  it("is part of the settings pane and follows the saved list", () => {
    const settings = {};
    setPackFavourite(settings, 4, "LOB", true);
    expect(packsFor(settings, 4)).toEqual(["LOB"]);
    expect(characterPane(settings, 4, "Yugi", packName)).toContain(
      'data-pack="LOB"',
    );
    setPackFavourite(settings, 4, "LOB", false);
    expect(characterPane(settings, 4, "Yugi", packName)).not.toContain(
      'data-pack="LOB"',
    );
  });
});

// Loyalpeanutbuter, Discord 2026-12-27: "Does general favourite and character favourites have different colours?"
describe("a favourite of every character", () => {
  it("has a star of its own colour, and only while every character has it", () => {
    const settings = {};
    for (const character of [0, 1])
      setPackFavourite(settings, character, "LOB", true);
    setPackFavourite(settings, 0, "MRD", true);
    const everyones = everyonesFavouritePacks(settings, [0, 1]);
    expect(everyones).toEqual(["LOB"]);
    expect(everyonesFavouritePacks(settings, [])).toEqual([]);
    loadFavouritePacks(packsFor(settings, 0), everyones);
    expect(packStar("LOB", "A")).toContain('class="pack-fav everyones ');
    expect(packStar("LOB", "A")).toContain("Favourite pack of every character");
    expect(packStar("MRD", "B")).toContain('class="pack-fav ');
    expect(packStar("MRD", "B")).toContain('title="Favourite pack"');
  });
});

// BarriaKarl, Discord 2026-12-27: "name changer should tell me what i picked".
describe("the choice under a relic", () => {
  const content = { archetypes: [{ setcode: 15, name: "Ojama" }] };
  it("names Name Changer's archetypes and DNA Rewrite's Type", () => {
    const run = {
      artifacts: ["name_changer", "dna_rewrite"],
      name_changes: [15],
      monster_type: "Rock",
    };
    expect(relicChoiceMarkup("name_changer", run, content)).toBe(
      "<small>Your choice: Ojama</small>",
    );
    expect(relicChoiceMarkup("dna_rewrite", run, content)).toContain("Rock");
    expect(relicChoiceMarkup("magic_mirror", run, content)).toBe("");
    expect(relicChoiceMarkup("name_changer", {}, content)).toBe("");
  });
});
