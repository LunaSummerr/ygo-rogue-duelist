// Dec 26 (UI ideas 6.2 and 6.3): the Mods window takes a dropped .zip (mod-drop.js), and offers a restart only while a
// change waits for one (mod-restart.js).
import { describe, expect, it } from "vitest";
import { installModDrop } from "../../android/web/src/mods/mod-drop.js";
import {
  restartWatch,
  startSet,
} from "../../android/web/src/mods/mod-restart.js";

const mod = (id, extra = {}) => ({
  id,
  manifest: { name: id, version: "1.0.0" },
  hash: id + "-hash",
  code: [],
  enabled: true,
  ...extra,
});

describe("restart bar", () => {
  it("is there after a change, and gone again when the change is undone", () => {
    const watch = restartWatch();
    const on = [mod("a"), mod("b")];
    expect(watch.needed(on)).toBe(false);
    expect(watch.needed([mod("a", { enabled: false }), mod("b")])).toBe(true);
    expect(watch.needed(on)).toBe(false);
  });

  it("counts what changes the next start: order, version, save, options, removal", () => {
    const watch = restartWatch();
    const options = [
      { id: "hard", type: "bool", label: "Hard", default: false },
    ];
    const first = mod("a", {
      manifest: { name: "a", version: "1.0.0", options },
    });
    watch.needed([first, mod("b")]);
    expect(watch.needed([mod("b"), first])).toBe(true);
    expect(watch.needed([{ ...first, hash: "new" }, mod("b")])).toBe(true);
    expect(watch.needed([{ ...first, saveChoice: "own" }, mod("b")])).toBe(
      true,
    );
    expect(
      watch.needed([{ ...first, options: { hard: true } }, mod("b")]),
    ).toBe(true);
    expect(watch.needed([first])).toBe(true);
  });

  it("leaves out mods that do not load: off, or with code that is not trusted", () => {
    const code = ["code/main.js"];
    expect(startSet([mod("a", { enabled: false }), mod("b", { code })])).toBe(
      startSet([]),
    );
    expect(startSet([mod("b", { code, trusted: true })])).not.toBe(
      startSet([]),
    );
  });

  it("also covers an update that installed itself before the window opened", () => {
    const loaded = [{ id: "a", version: "0.9.0" }];
    expect(restartWatch().needed([mod("a")], loaded)).toBe(true);
    expect(
      restartWatch().needed([mod("a")], [{ id: "a", version: "1.0.0" }]),
    ).toBe(false);
  });
});

describe("dropping a mod file", () => {
  // A page with the Mods window open or closed; send() returns whether the page took the event from the browser.
  function page(open) {
    const listeners = {};
    const classes = new Set();
    const files = [];
    const area = {
      classList: {
        toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
      },
    };
    installModDrop({
      page: { addEventListener: (name, run) => (listeners[name] = run) },
      area: () => (open ? area : null),
      onFile: (file) => files.push(file),
    });
    const send = (name, types, extra = {}) => {
      let taken = false;
      listeners[name]({
        dataTransfer: { types, files: extra.files || [] },
        preventDefault: () => (taken = true),
        ...extra,
      });
      return taken;
    };
    return { send, files, dropping: () => classes.has("dropping") };
  }

  it("shows the drop area while a file is over the window and installs the dropped file", () => {
    const p = page(true);
    expect(p.send("dragover", ["Files"])).toBe(true);
    expect(p.dropping()).toBe(true);
    p.send("dragleave", ["Files"], { relatedTarget: {} });
    expect(p.dropping()).toBe(true);
    const zip = { name: "mod.zip" };
    expect(p.send("drop", ["Files"], { files: [zip] })).toBe(true);
    expect(p.dropping()).toBe(false);
    expect(p.files).toEqual([zip]);
  });

  it("goes away when the drag leaves the page", () => {
    const p = page(true);
    p.send("dragover", ["Files"]);
    p.send("dragleave", ["Files"], { relatedTarget: null });
    expect(p.dropping()).toBe(false);
  });

  it("leaves other drags, and every drag while the window is closed, to the browser", () => {
    expect(page(true).send("dragover", ["text/plain"])).toBe(false);
    expect(page(false).send("dragover", ["Files"])).toBe(false);
    expect(page(false).send("drop", ["Files"])).toBe(false);
  });
});
