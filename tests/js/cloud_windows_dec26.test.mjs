// Dec 26: the cloud save and Link devices windows (UI ideas 83.2, 87.1, 88.1 and 89).
import { beforeAll, describe, expect, it, vi } from "vitest";

function memoryStorage(entries = {}) {
  const items = new Map(Object.entries(entries));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  };
}
let cloud, linkDevicesMarkup, backUpNow, createBackupClient, newCloudCode;
beforeAll(async () => {
  // Modules that look at the page while they load.
  vi.stubGlobal("localStorage", memoryStorage());
  vi.stubGlobal("location", { hostname: "localhost" });
  vi.stubGlobal("window", { addEventListener() {} });
  vi.stubGlobal("document", { hidden: false, addEventListener() {} });
  cloud = await import("../../android/web/src/platform/cloud-save-ui.js");
  ({ createBackupClient, newCloudCode } =
    await import("../../android/web/src/platform/device-backup.js"));
  ({ linkDevicesMarkup } =
    await import("../../android/web/src/platform/device-sync-ui.js"));
  ({ backUpNow } =
    await import("../../android/web/src/platform/cloud-backup-now.js"));
});

const esc = (text) => String(text).replaceAll("<", "&lt;"),
  btn = (label, action, extra = "", cls = "") =>
    `<button class="${cls}" data-do="${action}" ${extra}>${label}</button>`;

describe("Back up now", () => {
  // A cloud save client that answers uploadNow with `sent`.
  const client = ({ ok = true, updatedAt = 1, pending = null } = {}) => ({
    queued: [],
    queue(text) {
      this.queued.push(text);
    },
    uploadNow: async () => ({ ok }),
    syncPending: () => pending,
    status: () => ({ updatedAt }),
  });
  const press = (options, extra) =>
    backUpNow({
      client: client(options),
      readSave: async () => "{}",
      online: true,
      paused: 0,
      ...extra,
    });

  it("sends this device's save and says it is done", async () => {
    const cloudClient = client();
    expect(await press({}, { client: cloudClient })).toEqual({ step: "done" });
    expect(cloudClient.queued).toEqual(["{}"]);
  });
  it("says why it did not work", async () => {
    const reason = async (...args) => {
      const result = await press(...args);
      expect(result.step).toBe("failed");
      return result.reason;
    };
    expect(await reason({}, { online: false })).toMatch(/offline/);
    expect(await reason({}, { paused: 5 })).toMatch(/today's limit/);
    expect(await reason({ ok: false })).toMatch(/could not upload/);
    expect(await reason({ updatedAt: 0 })).toMatch(/no progress/);
    expect(await reason({ ok: false, pending: {} })).toMatch(/are different/);
    const readSave = () => Promise.reject(Error("broken"));
    expect(await reason({}, { readSave })).toMatch(/could not upload/);
  });
  it("uploads through the game's own cloud save client", async () => {
    let time = 1_000_000;
    const saves = [],
      cloudClient = createBackupClient({
        storage: memoryStorage({
          "ygo-cloud-saves-enabled": "true",
          "ygo-cloud-save-code-v1": newCloudCode(),
        }),
        online: () => true,
        visible: () => true,
        enabled: true,
        version: "test",
        platform: () => "Web",
        now: () => time,
        setTimer: () => 0,
        clearTimer: () => {},
        request: async (url, options = {}) => {
          if (url === "multiplayer-config.json")
            return Response.json({ signalingUrl: "https://rooms.test" });
          if (url.endsWith("/load")) return new Response("{}", { status: 404 });
          saves.push(options.body);
          return Response.json({ updatedAt: 77 });
        },
      }),
      save = (wins) =>
        JSON.stringify({
          "profile.json": JSON.stringify({ wins, unlocked: [0, 1, 2] }),
        });
    const send = (wins) =>
      press({}, { client: cloudClient, readSave: async () => save(wins) });
    expect(await send(1)).toEqual({ step: "done" });
    expect(saves).toHaveLength(1);
    expect(cloudClient.status().updatedAt).toBe(77);
    // The same save again, past the server's 20 seconds: nothing to send, and it is still backed up.
    time += 30_000;
    expect(await send(1)).toEqual({ step: "done" });
    expect(saves).toHaveLength(1);
  });
  it("shows how it is getting on", () => {
    const status = { updatedAt: Date.now(), error: "" },
      box = (view) => cloud.cloudStatusMarkup(status, btn, esc, view);
    expect(box()).toContain("Last backup:");
    expect(box({ step: "busy" })).toMatch(/Backing up…[\s\S]*disabled/);
    expect(box({ step: "done" })).toContain("Backed up just now");
    expect(box({ step: "failed", reason: "Why" })).toContain("Why");
  });
  it("is offered only while cloud save is on", () => {
    const settings = (enabled) =>
      cloud.cloudSettingsMarkup({ enabled, code: "K7QXM-4TB9R" }, btn, esc);
    expect(settings(true)).toContain("cloud-backup-now");
    expect(settings(false)).not.toContain("cloud-backup-now");
  });
});

describe("the cloud save code window", () => {
  const code = (options) =>
    cloud.cloudCodeMarkup("K7QXM-4TB9R", "Your code:", btn, esc, options);
  it("locks Done only for a new code", () => {
    expect(code({ fresh: true })).toContain("data-cloud-done disabled");
    expect(code()).not.toContain("disabled");
  });
  it("makes Copy and Save the main buttons", () => {
    expect(code().match(/main-action/g)).toHaveLength(2);
  });
});

describe("Restore from code", () => {
  const summary = { wins: 14, runs: 64, characters: 26, achievements: 9 },
    device = { wins: 1, runs: 3, characters: 2, achievements: 0 };
  it("puts both saves side by side", () => {
    const html = cloud.cloudFoundMarkup({ summary }, device, btn, esc);
    expect(html).toMatch(/This device[\s\S]*Runs: 3[\s\S]*Save found/);
    expect(html).toMatch(/Save found[\s\S]*Runs: 64[\s\S]*Wins: 14/);
    expect(html).toContain("Use the save I found");
  });
  it("reads what this device's save holds from its save files", () => {
    const storage = memoryStorage({ "ygo-save-changed-at": "1234" }),
      profile = { wins: 2, runs: 5, unlocked: [0, 1, 7] };
    expect(
      createBackupClient({ storage, platform: () => "Web" }).deviceSummary(
        JSON.stringify({ "profile.json": JSON.stringify(profile) }),
      ),
    ).toMatchObject({
      wins: 2,
      runs: 5,
      characters: 3,
      inRun: false,
      savedAt: 1234,
    });
  });
  it("still shows the found save when this device's cannot be read", () => {
    const html = cloud.cloudFoundMarkup({ summary }, null, btn, esc);
    expect(html).not.toContain("This device<");
    expect(html).toContain("Runs: 64");
  });
  it("names a replaced save as such", () => {
    const found = { summary, replaced: true };
    expect(cloud.cloudFoundMarkup(found, device, btn, esc)).toMatch(
      /Replaced save[\s\S]*Restore this save/,
    );
  });
});

describe("Link devices", () => {
  const draw = (view) => linkDevicesMarkup({ link: null, ...view }, btn, esc);
  it("has a box for each of the two devices", () => {
    const html = draw();
    expect(html).toMatch(/This is my first device[\s\S]*device-sync-create/);
    expect(html).toMatch(/I have a code[\s\S]*id="device-link-code"/);
    expect(html).not.toContain("device-sync-now");
  });
  it("lists Shadow Betting only once it is unlocked", () => {
    expect(draw()).not.toContain("Shadow Betting");
    expect(draw({ betting: true })).toContain("Shadow Betting");
  });
  it("shows a new code in place of its button", () => {
    const html = draw({ code: "AB12CD34" });
    expect(html).toContain("AB12CD34");
    expect(html).not.toContain("device-sync-create");
  });
  it("a linked device can sync and disconnect", () => {
    const html = draw({ link: { id: "4F2A", when: "today", error: "" } });
    expect(html).toContain("device-sync-now");
    expect(html).toContain("device-sync-unlink");
  });
});
