// The How to Play page (modes/how-to-play.js, assets/data/tutorial.json): every topic draws, its buttons open real
// actions, and its pictures exist.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { howToPlayMarkup } from "../../android/web/src/modes/how-to-play.js";

const pages = JSON.parse(readFileSync("assets/data/tutorial.json", "utf8"));
const client = readFileSync("android/web/mobile.js", "utf8");
const esc = (text) =>
  String(text ?? "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const btn = (label, action, attrs = "", cls = "") =>
  `<button data-do="${action}" class="${cls}" ${attrs}>${label}</button>`;
const draw = (index, unlocked = new Set(["sandbox"])) =>
  howToPlayMarkup(pages, index, { btn, esc, unlocked });
const count = (markup, pattern) => [...markup.matchAll(pattern)].length;
const playActions = (markup) =>
  [...markup.matchAll(/data-do="([^"]+)" class="tutorial-play[^"]*"/g)].map(
    (found) => found[1],
  );
const stepsOf = (markup) =>
  [
    ...markup.matchAll(
      /class="tutorial-(?:previous|next)" data-index="(\d+)"/g,
    ),
  ].map((found) => Number(found[1]));

describe("How to Play", () => {
  it.each(pages.map((page, i) => [page.title, i]))(
    "draws %s with its sections",
    (title, i) => {
      const markup = draw(i);
      expect(markup).toContain(`<h2>${esc(title)}</h2>`);
      expect(count(markup, /class="tutorial-section"/g)).toBe(
        (pages[i].sections || []).length,
      );
      expect(count(markup, /aria-current="page"/g)).toBe(1);
      expect(markup).not.toContain("undefined");
    },
  );

  it("has a button for every mode a topic names, and each opens an action of the client", () => {
    pages.forEach((page, i) => {
      const actions = playActions(draw(i));
      expect(actions).toHaveLength((page.play || []).length);
      for (const action of actions)
        expect(client, action).toMatch(new RegExp(`"${action}"`));
    });
  });

  it("leaves a locked mode out", () => {
    const topic = pages.findIndex((page) => page.play?.includes("sandbox"));
    expect(playActions(draw(topic))).toContain("sandbox");
    expect(playActions(draw(topic, new Set()))).not.toContain("sandbox");
  });

  it("steps to the topics before and after, and stops at both ends", () => {
    expect(stepsOf(draw(0))).toEqual([1]);
    expect(stepsOf(draw(1))).toEqual([0, 2]);
    expect(stepsOf(draw(pages.length - 1))).toEqual([pages.length - 2]);
  });

  it("only shows pictures that exist", () => {
    for (const page of pages)
      for (const part of page.sections || [])
        for (const src of (part.images || [part.image]).filter(Boolean))
          expect(existsSync(`assets/img/${src}`), src).toBe(true);
  });
});
