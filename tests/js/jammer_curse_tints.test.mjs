// Pending input Dec 27, item 20: the Jammer curses wear their card type's colour (Trap Jammer magenta, Monster Jammer
// orange). The duel and shop icons (styles .scss $curse-tints) and the run card (run-card.js CURSE_TINTS) must agree.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const SCSS = read("android/web/styles/mobile/_22-shop-screen.scss");
const RUN_CARD = read("android/web/src/campaign/run-card.js");
const JAMMERS = ["spell_jammer", "trap_jammer", "monster_jammer"];

const scssTint = (key) => SCSS.match(new RegExp(`"${key}": "([^"]+)"`))?.[1];
const runCardTint = (key) =>
  RUN_CARD.match(new RegExp(`\\b${key}: "([^"]+)"`))?.[1];

describe("item 20: Jammer curse colours", () => {
  it.each(JAMMERS)("%s has the same tint on icons and the run card", (key) => {
    expect(scssTint(key)).toBeTruthy();
    expect(runCardTint(key)).toBe(scssTint(key));
  });
  it("Trap and Monster Jammer are made one colour first, so no pink is left on the Monster Jammer", () => {
    expect(scssTint("trap_jammer")).toMatch(/^sepia\(1\)/);
    expect(scssTint("monster_jammer")).toMatch(/^sepia\(1\)/);
    expect(scssTint("trap_jammer")).not.toBe(scssTint("monster_jammer"));
  });
});
