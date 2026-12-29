// Collection > Run History rows (src/campaign/run-history.js; UI ideas 70.1 and 70.2): result, numbers and relic pictures.
import { expect, it } from "vitest";
import {
  runRowMarkup,
  toggleRunDetails,
} from "../../android/web/src/campaign/run-history.js";

const content = {
  characters: {
    0: { name: "Yami Yugi", sprite: "yugi.png" },
    2: { name: "Joey <Wheeler>", sprite: "joey.png" },
  },
  artifacts: { halo: ["Halo"], sword: ["Sword"] },
  artifactInfo: { halo: { art: "halo.png" }, sword: { art: "sword.png" } },
};
const won = {
  character: 0,
  result: "complete",
  mode: "solo",
  challenge_level: 3,
  round: 9,
  lp: 5200,
  gold: 1312,
  finished_at: 1766572200,
  artifacts: ["halo", "sword", "halo", "relic_of_a_removed_mod"],
};

it("shows the result, the duelist and the numbers in their own places", () => {
  const markup = runRowMarkup(won, 4, content);
  expect(markup).toContain("run-won");
  expect(markup).toContain('<b class="run-result">Won</b>');
  expect(markup).toContain("<span>Solo</span> · <span>Level 3</span>");
  expect(markup).toContain("<small>Victories</small><b>9 / 9</b>");
  expect(markup).toContain("<small>LP</small><b>5200</b>");
  expect(markup).toMatch(/data-do="run-details" data-index="4"/);
});

it("shows every relic once, with the number of copies", () => {
  const markup = runRowMarkup(won, 0, content);
  expect(markup.match(/data-do="route-relic"/g)).toHaveLength(2);
  expect(markup).toContain('data-relic="halo" aria-label="Halo"');
  expect(markup).toContain("<span>×2</span>");
  expect(markup).not.toContain("removed_mod");
});

it("tells lost, Tag, Easy and looped runs apart", () => {
  const markup = runRowMarkup(
    {
      character: 0,
      result: "lost",
      mode: "tag",
      partner: 2,
      easy: true,
      loop: 1,
      loss: { text: "Lost to a & b" },
    },
    0,
    content,
  );
  expect(markup).toContain('<b class="run-result">Lost</b>');
  expect(markup).toContain(
    "<span>Tag with Joey &lt;Wheeler&gt;</span> · <span>Easy</span> · <span>Loop 2</span>",
  );
  expect(markup).toContain("Lost to a &amp; b");
  expect(markup).toContain("Date not recorded");
  expect(markup).not.toContain("run-relics");
});

it("builds the details only when they are opened", () => {
  const box = { innerHTML: "", hidden: true },
    attributes = {},
    button = {
      closest: () => ({ querySelector: () => box }),
      setAttribute: (name, value) => (attributes[name] = value),
    };
  let built = 0;
  const markup = () => `details ${++built}`;
  toggleRunDetails(button, markup);
  expect([box.hidden, attributes["aria-expanded"]]).toEqual([false, "true"]);
  toggleRunDetails(button, markup);
  toggleRunDetails(button, markup);
  expect(box).toEqual({ innerHTML: "details 1", hidden: false });
});
