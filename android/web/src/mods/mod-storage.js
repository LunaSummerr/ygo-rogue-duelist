// A full mod storage (GreenZanbato on Discord, 2026-12-25, Linux app: one mod with large pictures used up WebKitGTK's
// 1 GB for the game; then nothing in the Mods window worked, because a full browser cannot even open a database).
// Says so in words, keeps some room free when mods are added, and frees what mods stored. Imported by mod-store.js,
// mod-recovery.js, mod-card-pictures.js, mod-manager.js and mod-loader.js, so it imports none of them.

// Everything mods keep in the browser's own storage. Saves are not in these databases: the profile and the run are the
// device's save (localStorage or the app's save file), the separate saves of mods are "ygo-modded-save", the save copies
// "ygo-save-backups" and the replays "ygo-duel-replays".
export const MODS_DB = "ygo-mods";
export const PICTURES_DB = "ygo-mod-card-pictures";

// Room that stays free for replays and save copies when mods or card pictures are added.
const RESERVE = 32 * 1024 * 1024; // 32 MB
// A database another tab has open, or a disk that does not answer, is not waited for longer than this.
const DROP_LIMIT = 20000;

export const STORAGE_FULL =
  "The game's storage on this device is full, so mods cannot be read or saved. Choose Free mod storage… in the Mods window.";

// Whether an IndexedDB error means the storage is full (WebKit's message when it cannot open a database included).
export const isStorageFull = (error) =>
  error?.name === "QuotaExceededError" ||
  /OpenBackingStore|not enough (?:disk )?space|quota/i.test(
    error?.message || "",
  );
// The error to show for an IndexedDB error: STORAGE_FULL for a full storage, else the error itself.
export const readableError = (error) =>
  isStorageFull(error) ? Error(STORAGE_FULL, { cause: error }) : error;

// Bytes the game can still store, or null when the browser does not say.
export async function freeBytes() {
  try {
    const { quota, usage } = await navigator.storage.estimate();
    return quota ? Math.max(0, quota - usage) : null;
  } catch {
    return null;
  }
}
// Whether `bytes` more fit with the reserve left free (true when the browser does not say).
export async function hasRoom(bytes = 0) {
  const free = await freeBytes();
  return free === null || free >= bytes + RESERVE;
}

// Deletes one of the two databases above whole, without opening it. Resolves 'ok', 'blocked' (another tab has it open),
// 'late' or 'error'; any other database is refused.
export function dropModDatabase(name) {
  if (name !== MODS_DB && name !== PICTURES_DB)
    return Promise.reject(Error(`Not a mod database: ${name}`));
  return new Promise((resolve) => {
    setTimeout(() => resolve("late"), DROP_LIMIT);
    try {
      const request = globalThis.indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve("ok");
      request.onerror = () => resolve("error");
      request.onblocked = () => resolve("blocked");
    } catch {
      resolve("error");
    }
  });
}

// Marks that must outlive a browser that runs out of memory: the crashed-start mark (mod-loader.js, Dec 14) and the count
// of starts a mod removal stopped (mod-recovery.js, Dec 27). The browser writes localStorage to disk a few seconds late,
// so a start that ran it out of memory within those seconds lost the mark, and every start after it crashed the same way
// (Windows app crash-logs: "BrowserProcessExited ... 0xE0000008", out of memory, every few seconds). An IndexedDB write
// with strict durability is on disk once it completes. act(store) gets the "mark" store and returns its request; each
// call resolves that request's result within MARK_LIMIT, or null when it cannot.
const BOOT_DB = "ygo-mods-boot";
const MARK_LIMIT = 3000;
export function durableMark(mode, act) {
  return Promise.race([
    new Promise((resolve) => {
      try {
        const req = globalThis.indexedDB.open(BOOT_DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore("mark");
        req.onerror = req.onblocked = () => resolve(null);
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction(
                "mark",
                mode,
                mode === "readwrite" ? { durability: "strict" } : undefined,
              ),
              r = act(tx.objectStore("mark"));
            tx.oncomplete = () => {
              db.close();
              resolve(r?.result ?? null);
            };
            tx.onerror = tx.onabort = () => {
              db.close();
              resolve(null);
            };
          } catch {
            db.close();
            resolve(null);
          }
        };
      } catch {
        resolve(null);
      }
    }),
    new Promise((resolve) => setTimeout(() => resolve(null), MARK_LIMIT)),
  ]);
}
