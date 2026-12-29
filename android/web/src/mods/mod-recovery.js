// Getting out of a broken mod (Discord Dec 19 #49, BaeR: a mod that worked, then crashed the game, and removing it in
// the Mods window crashed the game too; user, Dec 19: "if just trying to delete a mod it would crash the game ... the
// player can choose to reconstruct the vanilla game with all mods gone").
// Mods never change the game's own files (mod-save-backup.js): the app's bundled files (Android), the downloaded web
// files (Windows and Linux apps) and the webapp's own files stay as they came. Everything a mod brings lives in the
// "ygo-mods" database. So the vanilla game comes back by dropping that database whole, without reading a single mod
// file (deleteDatabase): a mod too large or too broken to read still goes. Saves stay.
//   - Remove in the Mods window marks the mod first (queueRemoval). A mod that is loaded right now is removed at the next
//     start, before anything reads it; any other mod is removed at once. A removal that stopped the game is finished at
//     the next start (finishRemovals), and one that stopped it twice offers to remove every mod instead.
//   - The "Start with mods?" window and the start after a crashed one offer "Remove all mods…" (mod-loader.js).
import { deleteMod, storedKeys } from "./mod-store.js";
import {
  MODS_DB,
  PICTURES_DB,
  dropModDatabase,
  durableMark,
} from "./mod-storage.js";

const REMOVING = "ygo-mods-removing-v1";
// What the mods leave besides their database: update offers, "what's new" notes, the crash mark, the mods folder marks
// that are not "removed" (mod-folder.js keeps those, so the folder's ZIPs stay out).
const LEFTOVERS = [
  "ygo-mod-news-v1",
  "ygo-mod-update-offers-v1",
  "ygo-mod-update-checks-v1",
  "ygo-mods-booting",
  "ygo-mods-folder-again-v1",
];
const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(REMOVING) || "null");
    return v && Array.isArray(v.ids) ? v : null;
  } catch {
    return null;
  }
};
const write = (v) => {
  try {
    v
      ? localStorage.setItem(REMOVING, JSON.stringify(v))
      : localStorage.removeItem(REMOVING);
  } catch {}
};
const late = (ms, value) =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

// Marks a mod for removal (kept until the removal is done).
export function queueRemoval(id, name = "") {
  const mark = read() || { ids: [], names: [], tries: 0 };
  if (!mark.ids.includes(String(id))) {
    mark.ids.push(String(id));
    mark.names.push(String(name || id));
  }
  write(mark);
}
export const removalDone = (id) => {
  const mark = read();
  if (!mark) return;
  const i = mark.ids.indexOf(String(id));
  if (i < 0) return;
  mark.ids.splice(i, 1);
  mark.names.splice(i, 1);
  write(mark.ids.length ? mark : null);
};
export const removalsQueued = () => read()?.ids || [];
// "Continue" after a removal stopped the game twice: the next start tries it once more.
export const retryRemovals = () => {
  const mark = read();
  if (mark) {
    mark.tries = 1;
    write(mark);
    void saveTries(1);
  }
};
// The tries are kept in IndexedDB too (Dec 27): removing the 287 MB All-in-One mod ran the browser out of memory within
// seconds of each start (Windows app crash-log: "BrowserProcessExited ... 0xE0000008" every few seconds), which lost the
// localStorage count with it, so the offer to remove every mod never came (mod-storage.js durableMark).
const TRIES_KEY = "removal-tries";
const storedTries = () =>
  durableMark("readonly", (s) => s.get(TRIES_KEY)).then((n) => Number(n) || 0);
const saveTries = (tries) =>
  durableMark("readwrite", (s) =>
    tries ? s.put(tries, TRIES_KEY) : s.delete(TRIES_KEY),
  );
// Every mod and its downloaded card pictures, dropped whole: nothing is read, however large the mods are. 'ok' or why not.
async function dropEveryMod() {
  const dropped = await dropModDatabase(MODS_DB);
  if (dropped === "ok") await dropModDatabase(PICTURES_DB);
  return dropped;
}
// At a start, before any mod is read: the marked mods are removed. {removed: [names], stuck: [names]}; stuck means the
// removal already stopped two starts, so the player is offered to remove every mod. When the marked mods are all the
// installed ones, the database is dropped whole instead of deleting their records (Dec 27: deleting a large mod's record
// ran the browser out of memory, "even removing the mod crashes the game").
export async function finishRemovals({
  remove = deleteMod,
  installed = storedKeys,
  dropAll = dropEveryMod,
  tries: triesOf = storedTries,
  keepTries = saveTries,
} = {}) {
  const mark = read();
  if (!mark?.ids.length) return { removed: [], stuck: [] };
  mark.tries = Math.max(mark.tries || 0, await triesOf().catch(() => 0));
  if (mark.tries >= 2) return { removed: [], stuck: [...mark.names] };
  mark.tries += 1;
  write(mark);
  await keepTries(mark.tries);
  const keys = await installed().catch(() => null);
  if (
    keys?.every((key) => mark.ids.includes(String(key))) &&
    (await dropAll()) === "ok"
  ) {
    write(null);
    await keepTries(0);
    return { removed: [...mark.names], stuck: [] };
  }
  const removed = [];
  for (const [i, id] of [...mark.ids].entries()) {
    const ok = await Promise.race([
      Promise.resolve()
        .then(() => remove(id))
        .then(
          () => true,
          () => false,
        ),
      late(20000, false),
    ]);
    if (ok) {
      removed.push(mark.names[i]);
      removalDone(id);
    }
  }
  const left = read();
  if (!left) await keepTries(0);
  return { removed, stuck: left && left.tries >= 2 ? [...left.names] : [] };
}

// Every mod gone: the databases are dropped whole (no mod is read, so this also works when the storage is full), the mods
// folder's ZIPs are kept out, the leftovers go.
// Resolves {ok, problem}. The game's files and the saves are not touched.
export async function removeAllMods({ clearMark = null } = {}) {
  try {
    const folder = await import("./mod-folder.js");
    await Promise.race([folder.keepFolderRemoved(), late(10000)]);
  } catch (error) {
    console.warn("Mods folder", error);
  }
  // "blocked": another tab still has the game open. The downloaded card pictures belong to the mods, so they go too.
  const dropped = await dropEveryMod();
  await saveTries(0);
  for (const key of [...LEFTOVERS, REMOVING])
    try {
      localStorage.removeItem(key);
    } catch {}
  try {
    await clearMark?.();
  } catch {}
  if (dropped === "ok") return { ok: true };
  return {
    ok: false,
    problem:
      dropped === "blocked"
        ? "Close the game's other tabs or windows, then choose Remove all mods again."
        : "The mods could not be removed. Restart the game and try again.",
  };
}

// The window that offers it, in plain DOM (the game's screens are not up yet at a start). reason: 'crash' (the last start
// with mods stopped), 'removal' (removing a mod stopped the game), 'menu' (asked from the Mods window).
// Resolves 'continue' or 'rebuild'. Without a page (tests) it continues.
export function askRecovery(reason, names = []) {
  const doc = globalThis.document;
  if (!doc?.body || typeof doc.createElement !== "function")
    return Promise.resolve("continue");
  const list =
    names.slice(0, 5).join(", ") +
    (names.length > 5 ? ` and ${names.length - 5} more` : "");
  const why =
    reason === "removal"
      ? `Removing ${list || "a mod"} stopped the game before.`
      : reason === "crash"
        ? `The last start with mods on did not finish${list ? ` (${list})` : ""}, so they are off for this start.`
        : "";
  return new Promise((resolve) => {
    let box = null;
    const done = (value) => {
      box?.remove();
      box = null;
      doc.removeEventListener("keydown", onKey, true);
      resolve(value);
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        done("continue");
      }
    };
    const button =
      "min-width:150px;padding:11px 18px;border-radius:9px;border:1px solid #bcdff6;font:600 16px system-ui,sans-serif;cursor:pointer";
    const show = (confirming) => {
      box.querySelector("[data-body]").innerHTML = confirming
        ? `<h2 style="margin:0 0 8px;font-size:21px;color:#bcdff6">Remove all mods?</h2><p style="margin:0 0 18px;line-height:1.45;color:#dfeaf3">Every installed mod is removed from this device. The game starts as it came, from its own files. Your saves stay. This cannot be undone: to play a mod again, install it again.</p>
<div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap"><button type="button" data-do="rebuild" style="${button};background:#bcdff6;color:#0f2133">Remove all mods</button>
<button type="button" data-do="back" style="${button};background:transparent;color:#bcdff6">Back</button></div>`
        : `<h2 style="margin:0 0 8px;font-size:21px;color:#bcdff6">Mods</h2><p style="margin:0 0 18px;line-height:1.45;color:#dfeaf3"></p>
<div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap"><button type="button" data-do="continue" style="${button};background:#bcdff6;color:#0f2133">${reason === "menu" ? "Back" : "Continue"}</button>
<button type="button" data-do="ask" style="${button};background:transparent;color:#bcdff6">Remove all mods…</button></div>`;
      const p = !confirming && box.querySelector("[data-body] p");
      if (p)
        p.textContent = `${why ? why + " " : ""}Remove all mods gives you the game without any mod, even if a mod is broken.`;
      box.querySelector("[data-do]")?.focus();
    };
    try {
      box = doc.createElement("div");
      box.className = "mod-start-choice";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.style.cssText =
        "position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(3,10,18,.86);font:16px system-ui,sans-serif;color:#fff";
      box.innerHTML =
        '<div data-body style="width:min(92vw,440px);padding:22px 24px;border:1px solid #bcdff6;border-radius:12px;background:#0f2133;text-align:center;box-sizing:border-box"></div>';
      box.addEventListener("click", (event) => {
        const act = event.target.closest?.("[data-do]")?.dataset.do;
        if (act === "ask") show(true);
        else if (act === "back")
          reason === "menu" ? done("continue") : show(false);
        else if (act) done(act);
      });
      doc.addEventListener("keydown", onKey, true);
      doc.body.append(box);
      show(reason === "menu");
    } catch (error) {
      console.warn("Mods", error);
      box?.remove();
      box = null;
      resolve("continue");
    }
  });
}
