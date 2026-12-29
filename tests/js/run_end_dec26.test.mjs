// Dec 26 (UI ideas 47.3, 49.2, 50.3): the coin lines after a won duel, the records of a won run and New Run after a lost one.
import { describe, expect, it } from "vitest";
import {
  newRecordsMarkup,
  runAgainMarkup,
} from "../../android/web/src/campaign/run-end.js";
import { playTime, runTime } from "../../android/web/src/campaign/run-card.js";
import { victoryRewardsMarkup } from "../../android/web/src/packs/experience-ui.js";

const btn = (label, action, extra = "", cls = "") =>
  `<button class="${cls}" data-do="${action}" ${extra}>${label}</button>`;
const ui = { esc: (text) => String(text), btn };
const content = { characters: { 35: { name: "Rafael" } } };

describe("coin lines", () => {
  it("every amount stands in a line of its own, bonuses and hidden feats too", () => {
    const html = victoryRewardsMarkup(
      { Victory: 30, "Monsters summoned: 1+": 1, Secret: 9 },
      ["Monsters summoned: 1+"],
      ["Secret"],
    );
    expect(html.match(/class="row reward-line/g).length).toBe(3);
    expect(html).toContain("<b>+30</b></p>");
    expect(html).toContain("<b>+1</b></summary>");
  });
});

describe("new records", () => {
  it("are folded in, with their number, the value and the one before", () => {
    const html = newRecordsMarkup({
      run_records: [
        { id: "seconds", value: 4440, before: 5460 },
        { id: "damage", value: 71350, before: 64900 },
        { id: "from a later version", value: 1, before: 0 },
      ],
    });
    expect(html).toMatch(/^<details class="run-end-records"><summary>/);
    expect(html).toContain("<span>New records</span><b>2</b>");
    expect(html).toContain("<small>before: 1 h 31 min</small>");
    expect(html).toContain("<b>1 h 14 min</b>");
    expect(html).toContain("Most damage in a run");
  });
  it("take no space when there are none", () => {
    expect(newRecordsMarkup({})).toBe("");
    expect(newRecordsMarkup({ run_records: [] })).toBe("");
  });
  it("use the run card's play time", () => {
    expect(playTime(59)).toBe("1 min");
    expect(runTime({ active_seconds: 4440 })).toBe("1 h 14 min");
    expect(runTime({})).toBe("");
  });
});

describe("New Run after a lost run", () => {
  it("starts the same duelist and level, with the duelist select below", () => {
    const html = runAgainMarkup(
      { character: 35, challenge_level: 2 },
      content,
      ui,
    );
    expect(html).toMatch(
      /^<button class="primary run-end-again" data-do="run-again">/,
    );
    expect(html).toContain("<small>Rafael · Level 2</small>");
    expect(html).toContain('data-do="characters"');
    expect(html).toContain("Choose another duelist");
  });
  it("names Easy mode instead of the level", () => {
    expect(
      runAgainMarkup({ character: 35, easy: true }, content, ui),
    ).toContain("Rafael · Easy mode");
  });
  it("goes to the duelist select when the run cannot start again", () => {
    for (const run of [
      { character: 35, secret_challenge: "x" },
      { character: 99 },
      { character: 35, mode: "a mod that is gone" },
    ]) {
      const html = runAgainMarkup(run, content, ui);
      expect(html).toContain('data-do="characters"');
      expect(html).not.toContain('run-again"');
    }
  });
});
