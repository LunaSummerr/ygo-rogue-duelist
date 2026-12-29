// Review Dec 25 (rules).
//  33. Flag c11888ed: the duel stood still and Surrender did nothing. The likely cause (not reproduced): the browser left
//      the web save without any answer, and every campaign command waits for the one before it (tools/pwa/pwa-storage.js).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const PAST_THE_DEADLINE_MS = 21000;
const SAVE = '{"run.json":"{}"}';

// A fake IndexedDB. The first `silent` connections never answer: `silentAt` "open" (the connection itself) or "write".
function fakeDatabase(silent, silentAt) {
  const seen = { stored: null, opened: 0, aborted: 0 };
  const transaction = (quiet) => () => {
    const tx = {
      objectStore: () => ({
        put(value) {
          if (!quiet)
            setTimeout(() => {
              seen.stored = value;
              tx.oncomplete();
            });
          return {};
        },
      }),
      abort() {
        seen.aborted++;
        tx.onabort();
      },
    };
    return tx;
  };
  globalThis.indexedDB = {
    open() {
      const quiet = seen.opened++ < silent,
        request = {
          result: {
            transaction: transaction(quiet && silentAt === "write"),
            close() {},
          },
        };
      if (!quiet || silentAt !== "open") setTimeout(() => request.onsuccess());
      return request;
    },
  };
  return seen;
}

describe("a web save the browser never answers", () => {
  let webStorage;
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    ({ webStorage } = await import("../../tools/pwa/pwa-storage.js"));
  });
  afterEach(() => {
    vi.useRealTimers();
    delete globalThis.indexedDB;
  });

  for (const silentAt of ["write", "open"])
    it(`is written on a fresh connection when the ${silentAt} hangs`, async () => {
      const seen = fakeDatabase(1, silentAt);
      let saved = false;
      webStorage.store(SAVE).then(() => {
        saved = true;
      });
      await vi.advanceTimersByTimeAsync(PAST_THE_DEADLINE_MS);
      expect(saved).toBe(true);
      expect(seen.stored).toBe(SAVE);
      expect(seen.opened).toBe(2);
      expect(seen.aborted).toBe(silentAt === "write" ? 1 : 0);
    });

  it("is refused with the storage message when the second try hangs too", async () => {
    fakeDatabase(Infinity, "write");
    let message = "";
    webStorage.store(SAVE).catch((error) => {
      message = error.message;
    });
    await vi.advanceTimersByTimeAsync(2 * PAST_THE_DEADLINE_MS);
    expect(message).toMatch(/^Browser storage is unavailable/);
  });
});
