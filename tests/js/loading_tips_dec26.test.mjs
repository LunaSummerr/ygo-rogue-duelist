// Dec 26 (UI ideas 3.3): the tip panel of the loading screens (public/loading-tips.js), which must work before mobile.js
// has loaded, and the startup watchdog, which must not take the panel for a Retry button.
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";

const web = new URL("../../android/web/", import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, web), "utf8");

// A stand-in for a DOM element: only what the two classic scripts touch.
const element = (className = "") => ({
  className,
  dataset: {},
  children: [],
  textContent: "",
  replaceChildren(...children) {
    this.children = children;
  },
  append(child) {
    this.children.push(child);
  },
  closest(selector) {
    return selector === `.${className}` ? this : null;
  },
});

// Runs a classic script with its own page and hands back that page's click.
function runScript(path, document) {
  const listeners = {};
  const window = {};
  new Function(
    "window",
    "document",
    "addEventListener",
    "location",
    read(path),
  )(
    window,
    { createElement: () => element(), ...document },
    (name, run) => (listeners[name] = run),
    { reload() {} },
  );
  return { window, click: (target) => listeners.click({ target }) };
}

describe("loading tips", () => {
  it("fills the panel of index.html at once and shows the next tip on a tap", () => {
    const panel = element("loading-tip");
    const page = runScript("public/loading-tips.js", {
      querySelectorAll: () => [panel],
    });
    const { tips, show } = page.window.loadingTips;
    expect(tips).toContain(panel.children[1].textContent);

    show(panel, 0);
    expect(panel.children[0].textContent).toBe("Tap for the next tip");
    page.click(panel);
    expect(panel.children[1].textContent).toBe(tips[1]);
  });

  it("starts again after the last tip", () => {
    const panel = element("loading-tip");
    const page = runScript("public/loading-tips.js", {
      querySelectorAll: () => [],
    });
    const { tips, show } = page.window.loadingTips;
    show(panel, tips.length - 1);
    page.click(panel);
    expect(panel.children[1].textContent).toBe(tips[0]);
  });

  it("is on the page before the game module", () => {
    const html = read("index.html");
    expect(html).toContain('class="loading-tip"');
    expect(html.indexOf('src="loading-tips.js"')).toBeLessThan(
      html.indexOf('src="mobile.js'),
    );
  });
});

describe("startup watchdog", () => {
  afterEach(() => vi.useRealTimers());

  it("still offers Retry although the tip panel is a button", () => {
    vi.useFakeTimers();
    const section = element("loading");
    // Like the browser: the panel only counts for a selector that does not leave it out.
    section.querySelector = (selector) =>
      selector === "button" ? element("loading-tip") : null;
    runScript("public/startup-status.js", { querySelector: () => section });
    vi.runAllTimers();
    expect(section.children[0]?.textContent).toMatch(/Retry/);
  });
});
