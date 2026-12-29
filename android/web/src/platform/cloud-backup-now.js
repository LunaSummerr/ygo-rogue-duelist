// Settings › Devices & App › Back up now: sends this device's save to the cloud save at once and says how it went (user,
// 2026-12-25, UI ideas 83.2). Imported by mobile.js; the box it fills is cloudStatusMarkup (cloud-save-ui.js).

const OFFLINE = "You are offline. Connect to the internet and try again.";
const PAUSED =
  "Cloud save is paused: the online servers are at today's limit. Your progress is saved on this device only for now.";
const NOTHING_YET = "There is no progress to back up yet. Start a run first.";
const DIFFERENT = "Your cloud save and this device's save are different.";
const FAILED =
  "Cloud save could not upload. Your progress is saved on this device; it will retry.";

const failed = (reason) => ({ step: "failed", reason });

// client: the cloud save client (device-backup.js). readSave(): this device's save files as text. online and paused: no
// internet, or the servers' daily limit. Resolves to the step and reason cloudStatusMarkup shows.
export async function backUpNow({ client, readSave, online, paused }) {
  if (!online) return failed(OFFLINE);
  if (paused) return failed(PAUSED);
  try {
    client.queue(await readSave());
    const { ok } = await client.uploadNow();
    // The two saves differ: the game asks which one to keep in a window of its own.
    if (client.syncPending()) return failed(DIFFERENT);
    if (!ok) return failed(FAILED);
    return client.status().updatedAt ? { step: "done" } : failed(NOTHING_YET);
  } catch {
    return failed(FAILED);
  }
}
