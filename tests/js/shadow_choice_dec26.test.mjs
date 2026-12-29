// Dec 26 (UI idea 29.1): the shadow relic choice shows the run's timeline small, in the tools at its top right.
import { describe, expect, it, vi } from "vitest";
vi.stubGlobal("document", { addEventListener() {}, querySelector: () => null });
const { mountRunProgress } =
  await import("../../android/web/src/campaign/run-progress.js");

const slot = () => ({
  html: "",
  insertAdjacentHTML(place, html) {
    this.html += html;
  },
});
const page = (parts) => ({
  querySelector: (selector) =>
    parts[Object.keys(parts).find((key) => selector.includes(key))] || null,
  querySelectorAll: () => [],
});
const run = { round: 2, loop: 0, history: [] };

describe("run timeline placement", () => {
  it("goes into the shadow relic choice's tools, in small", () => {
    const tools = slot(),
      header = slot();
    mountRunProgress(page({ "cursed-reward-topbar": tools, header }), run, {
      content: { characters: [] },
    });
    expect(tools.html).toContain('class="run-strip compact"');
    expect(header.html).toBe("");
  });

  it("stays a full band under the header elsewhere", () => {
    const header = slot();
    mountRunProgress(page({ header }), run, { content: { characters: [] } });
    expect(header.html).toContain('class="run-strip"');
  });
});
