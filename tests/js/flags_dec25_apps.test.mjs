// Review Dec 25 (apps).
//  A1. Tag Duel: both players may change their deck before the final duel against each other (tag-finale.js).
//  A2. The desktop apps' automatic updates can be turned off in Settings (desktop-auto-update.js).
//  A5. A full mod storage says so and can be freed without touching saves (mod-storage.js, mod-recovery.js).
//  B8. Shadow Betting is not cut off with Simple Backgrounds or Performance Mode (idle-bets.scss).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sass from "sass";
import {
  FinaleClock,
  READY_SECONDS,
  deckDraftKey,
  deckLocked,
  finaleDecksMarkup,
  finaleDecksOpen,
  finaleInSetup,
  tagDeckEditable,
} from "../../android/web/src/multiplayer/tag-finale.js";
import {
  autoUpdateSetting,
  changeAutoUpdate,
  fillAutoUpdate,
} from "../../android/web/src/platform/desktop-auto-update.js";
import {
  MODS_DB,
  PICTURES_DB,
  STORAGE_FULL,
  dropModDatabase,
  isStorageFull,
} from "../../android/web/src/mods/mod-storage.js";
import { removeAllMods } from "../../android/web/src/mods/mod-recovery.js";
import { listMods, putMod } from "../../android/web/src/mods/mod-store.js";
import { downloadPictures } from "../../android/web/src/mods/mod-card-pictures.js";

afterEach(() => vi.unstubAllGlobals());

const button = (text, action, extra = "") =>
  `<button data-tag="${action}" ${extra}>${text}</button>`;
const view = (extra = {}, finale = {}) => ({
  phase: "complete",
  seat: 1,
  loop: 0,
  run: { round: 9, pool: [1, 2] },
  ready: [false, false],
  finale: { status: "decks", mode: "none", ready: [false, false], ...finale },
  ...extra,
});
const deck = { count: 40, minimum: 40, legal: true, fixed: false };
const markup = (roomView, size = deck, disabled = false) =>
  finaleDecksMarkup(roomView, size, { button, disabled });

describe("A1. deck step before the final duel", () => {
  it("is the only step of the ended run where the deck can change", () => {
    expect(tagDeckEditable(view())).toBe(true);
    for (const status of ["available", "choosing", "drafting", "finished"])
      expect(tagDeckEditable(view({}, { status }))).toBe(false);
    expect(tagDeckEditable({ phase: "draft" })).toBe(true);
    expect(tagDeckEditable({ phase: "duel" })).toBe(false);
    expect(finaleDecksOpen(view({ phase: "duel" }))).toBe(false);
    expect(finaleInSetup(view({}, { status: "drafting" }))).toBe(true);
    expect(finaleInSetup(view({}, { status: "available" }))).toBe(false);
  });
  it("reads each player's readiness from its own phase", () => {
    expect(deckLocked(view({}, { ready: [true, false] }))).toBe(false);
    expect(deckLocked(view({}, { ready: [false, true] }))).toBe(true);
    expect(deckLocked({ phase: "draft", seat: 0, ready: [true, false] })).toBe(
      true,
    );
  });
  it("keeps the draft's saved edits apart from the final duel's", () => {
    const draft = deckDraftKey(view({ phase: "draft" }), "ABCDE");
    expect(draft).toBe("tag-draft:ABCDE:1:9:[1,2]");
    expect(deckDraftKey(view(), "ABCDE")).not.toBe(draft);
    expect(deckDraftKey(view({ loop: 1 }), "ABCDE")).not.toBe(
      deckDraftKey(view(), "ABCDE"),
    );
  });
  it("offers Ready only with a legal deck and a live connection", () => {
    const ready = /data-tag="finale-ready" class="primary" (disabled)?/;
    expect(markup(view()).match(ready)[1]).toBeUndefined();
    expect(markup(view(), { ...deck, legal: false }).match(ready)[1]).toBe(
      "disabled",
    );
    expect(markup(view(), deck, true).match(ready)[1]).toBe("disabled");
    expect(markup(view({}, { ready: [false, true] }))).toContain(
      'data-tag="finale-unready"',
    );
    // A fixed deck (Copycat) presses Ready too, so the time limit never starts by itself.
    expect(
      markup(view(), { ...deck, fixed: true }).match(ready)[1],
    ).toBeUndefined();
  });
});

describe("A1: time to get ready once the other player is", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const TIME = READY_SECONDS * 1000;
  const clock = () =>
    new FinaleClock({
      show: vi.fn(),
      timeUp: vi.fn(),
      partnerLate: vi.fn(),
    });
  const firstReady = view({ seat: 1 }, { ready: [true, false] });
  it("starts with the first Ready, not before, and stops when both are", () => {
    const time = clock();
    time.update(view(), true);
    expect(time.left).toBeNull();
    time.update(firstReady, true);
    expect(time.left).toBe(60);
    vi.advanceTimersByTime(20000);
    time.update(firstReady, true); // a new view does not start it over
    expect(time.left).toBe(40);
    time.update(view({ phase: "duel" }), true);
    vi.advanceTimersByTime(TIME);
    expect(time.timeUp).not.toHaveBeenCalled();
  });
  it("sends the late player's deck when the time is up, again if it failed", () => {
    const time = clock();
    time.update(firstReady, true);
    vi.advanceTimersByTime(TIME - 1000);
    expect(time.timeUp).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(time.show).toHaveBeenLastCalledWith(0);
    expect(time.timeUp).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(time.timeUp).toHaveBeenCalledTimes(2);
    time.stop();
  });
  it("lets only the host answer for a partner whose game stays silent", () => {
    const host = clock(),
      guest = clock();
    host.update(view({ seat: 0 }, { ready: [true, false] }), true);
    guest.update(view({ seat: 1 }, { ready: [false, true] }), true);
    vi.advanceTimersByTime(TIME + 4000);
    expect(host.partnerLate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(host.partnerLate).toHaveBeenCalledTimes(1);
    expect(guest.partnerLate).not.toHaveBeenCalled();
    expect(host.timeUp).not.toHaveBeenCalled();
    host.stop();
    guest.stop();
  });
  it("starts over after a cancelled Ready or a lost connection", () => {
    const time = clock();
    for (const [stopped, connected] of [
      [view(), true],
      [firstReady, false],
    ]) {
      time.update(firstReady, true);
      vi.advanceTimersByTime(30000);
      time.update(stopped, connected);
      expect(time.left).toBeNull();
      time.update(firstReady, true);
      expect(time.left).toBe(60);
    }
    time.stop();
  });
});

describe("A2: Automatic Updates in the desktop apps", () => {
  const toggle = (title, text, attribute, on) =>
    `${title}|${attribute}|${on ? "on" : "off"}`;
  const input = (checked) => ({ checked, matches: () => true });
  it("shows the switch only with a launcher that has it, on by default", () => {
    vi.stubGlobal("ShadowDesktop", { checkForUpdates() {} });
    expect(autoUpdateSetting(toggle)).toBe("");
    vi.stubGlobal("ShadowDesktop", { autoUpdate() {}, setAutoUpdate() {} });
    expect(autoUpdateSetting(toggle)).toBe(
      "Automatic Updates|data-auto-update|on",
    );
  });
  it("shows and saves the launcher's choice", async () => {
    let saved = false;
    vi.stubGlobal("ShadowDesktop", {
      autoUpdate: async () => saved,
      setAutoUpdate: async (on) => (saved = on),
    });
    const drawn = input(true);
    await fillAutoUpdate({ querySelector: () => drawn });
    expect(drawn.checked).toBe(false);
    await changeAutoUpdate(input(true));
    expect(saved).toBe(true);
  });
  it("puts the switch back when the choice could not be saved", async () => {
    vi.stubGlobal("ShadowDesktop", {
      autoUpdate: async () => true,
      setAutoUpdate: async () => {
        throw Error("disk");
      },
    });
    const drawn = input(false),
      failed = vi.fn();
    await changeAutoUpdate(drawn, failed);
    expect(drawn.checked).toBe(true);
    expect(failed).toHaveBeenCalledOnce();
  });
});

describe("A5: a full mod storage", () => {
  const FULL = Object.assign(
    Error(
      "Failed to OpenBackingStore in database because not enough space for domain",
    ),
    { name: "QuotaExceededError" },
  );
  // A browser whose storage is full: nothing opens, but whole databases can be deleted.
  function fullBrowser() {
    const deleted = [],
      answer = (event, error) => {
        const request = { error };
        queueMicrotask(() => request[event]?.({ target: request }));
        return request;
      };
    vi.stubGlobal("indexedDB", {
      open: () => answer("onerror", FULL),
      deleteDatabase: (name) => {
        deleted.push(name);
        return answer("onsuccess");
      },
    });
    return deleted;
  }
  it("is told in words, not as a database error", async () => {
    fullBrowser();
    expect(isStorageFull(FULL)).toBe(true);
    expect(isStorageFull(Error("The mod is damaged."))).toBe(false);
    await expect(listMods()).rejects.toThrow(STORAGE_FULL);
  });
  it("is freed without deleting a save", async () => {
    const deleted = fullBrowser(),
      saves = {
        "shadow-run-web-save-v1": "{}",
        "ygo-duel-bets-v1": "{}",
        "ygo-mods-folder-removed-v1": "[]",
      },
      stored = new Map(Object.entries({ ...saves, "ygo-mod-news-v1": "{}" }));
    vi.stubGlobal("localStorage", {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: (key) => stored.delete(key),
    });
    expect(await removeAllMods()).toEqual({ ok: true });
    expect(deleted.sort()).toEqual([PICTURES_DB, MODS_DB].sort());
    expect(Object.fromEntries(stored)).toEqual(saves);
  });
  it("refuses to delete any other database", async () => {
    const deleted = fullBrowser();
    for (const name of [
      "ygo-modded-save",
      "ygo-save-backups",
      "ygo-duel-replays",
    ])
      await expect(dropModDatabase(name)).rejects.toThrow("Not a mod database");
    expect(deleted).toEqual([]);
  });
  it("keeps room free: a mod or a card picture that would fill it is not stored", async () => {
    const MB = 1048576;
    fullBrowser();
    vi.stubGlobal("navigator", {
      storage: {
        estimate: async () => ({ quota: 1024 * MB, usage: 1000 * MB }),
      },
    });
    await expect(putMod({ id: "big", size: 10 * MB })).rejects.toThrow(
      "not enough space on this device for this mod (about 24 MB free for the game)",
    );
    const fetchImpl = vi.fn();
    expect(await downloadPictures([1, 2], () => {}, { fetchImpl })).toEqual({
      got: 0,
      missing: 0,
      left: 2,
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("B8: Shadow Betting with Simple Backgrounds", () => {
  it("stays fixed to the screen when it hosts the backdrop", () => {
    const { css } = sass.compile("android/web/styles/idle-bets.scss");
    expect(css).toMatch(
      /section\.duel-bets\.game-vector-host \{\s*position: fixed;/,
    );
  });
});
