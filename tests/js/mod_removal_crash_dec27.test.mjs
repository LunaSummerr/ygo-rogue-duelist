// Removing a large mod that runs the browser out of memory (Windows app crash-log, Dec 27: "BrowserProcessExited ...
// 0xE0000008" every few seconds with the 287 MB All-in-One mod). mod-recovery.js finishRemovals keeps its count of tries
// where a crashed browser cannot lose it, and drops the database whole when every installed mod is being removed.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  finishRemovals,
  queueRemoval,
} from "../../android/web/src/mods/mod-recovery.js";

const REMOVING = "ygo-mods-removing-v1"; // mod-recovery.js REMOVING

// localStorage as a Map; lose() forgets everything, as a browser that died before writing it to disk.
function memoryStorage() {
  const stored = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, String(value)),
    removeItem: (key) => stored.delete(key),
  });
  return { stored, lose: () => stored.clear() };
}

// The IndexedDB count of tries, kept apart from localStorage.
function durableTries() {
  let tries = 0;
  return {
    tries: async () => tries,
    keepTries: async (n) => {
      tries = n;
    },
    now: () => tries,
  };
}

describe("removing a mod that crashes the browser", () => {
  let storage;
  beforeEach(() => {
    storage = memoryStorage();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("offers to remove every mod after two crashed starts, even when localStorage was lost each time", async () => {
    const count = durableTries(),
      crash = () => new Promise(() => {}); // the browser dies during the delete
    const start = (remove) =>
      finishRemovals({
        remove,
        installed: async () => ["all-in-one", "other"],
        dropAll: async () => "ok",
        tries: count.tries,
        keepTries: count.keepTries,
      });
    for (let i = 0; i < 2; i++) {
      queueRemoval("all-in-one", "All-in-One");
      const ended = await Promise.race([
        start(crash),
        new Promise((resolve) => setTimeout(() => resolve("crashed"), 50)),
      ]);
      expect(ended).toBe("crashed");
      storage.lose();
    }
    queueRemoval("all-in-one", "All-in-One");
    expect(await start(crash)).toEqual({ removed: [], stuck: ["All-in-One"] });
  });

  it("drops the database whole when every installed mod is being removed", async () => {
    const count = durableTries(),
      remove = vi.fn(),
      dropAll = vi.fn(async () => "ok");
    queueRemoval("all-in-one", "All-in-One");
    const result = await finishRemovals({
      remove,
      installed: async () => ["all-in-one"],
      dropAll,
      tries: count.tries,
      keepTries: count.keepTries,
    });
    expect(result).toEqual({ removed: ["All-in-One"], stuck: [] });
    expect(dropAll).toHaveBeenCalledOnce();
    expect(remove).not.toHaveBeenCalled();
    expect(storage.stored.has(REMOVING)).toBe(false);
    expect(count.now()).toBe(0);
  });

  it("deletes only the marked mod when others stay", async () => {
    const count = durableTries(),
      remove = vi.fn(async () => {}),
      dropAll = vi.fn(async () => "ok");
    queueRemoval("all-in-one", "All-in-One");
    const result = await finishRemovals({
      remove,
      installed: async () => ["all-in-one", "other"],
      dropAll,
      tries: count.tries,
      keepTries: count.keepTries,
    });
    expect(result).toEqual({ removed: ["All-in-One"], stuck: [] });
    expect(remove).toHaveBeenCalledWith("all-in-one");
    expect(dropAll).not.toHaveBeenCalled();
    expect(count.now()).toBe(0);
  });
});
