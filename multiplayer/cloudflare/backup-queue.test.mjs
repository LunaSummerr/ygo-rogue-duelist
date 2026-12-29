// Cloud saves of different players must not wait for each other (2026-12-28: one queue for everybody let about 25 a second
// through, so on a busy evening every save took 30 seconds and the game gave up), while two of the same save still do.
import test from "node:test";
import assert from "node:assert/strict";
import { BackupRegistry } from "./backup.mjs";

const STORAGE_MS = 10;
const PLAYERS = 200;
const wait = () => new Promise((done) => setTimeout(done, STORAGE_MS));
const hex = (n) => n.toString(16).padStart(64, "0");
const blob = (letter) => `ygo1g.${"B".repeat(16)}.${letter.repeat(100)}`;

function setup() {
  const rows = new Map();
  const storage = {
    async get(key) {
      await wait();
      return structuredClone(rows.get(key));
    },
    async put(key, value) {
      await wait();
      rows.set(key, structuredClone(value));
    },
    async delete(key) {
      await wait();
      rows.delete(key);
    },
    async list({ prefix, startAfter = "" }) {
      return new Map(
        [...rows].filter(([k]) => k.startsWith(prefix) && k > startAfter),
      );
    },
    transaction(work) {
      return work(storage);
    },
    async setAlarm() {},
    async getAlarm() {
      return 1;
    },
  };
  const registry = new BackupRegistry({ storage }, {});
  let address = 0;
  const call = async (op, body) => {
    const response = await registry.fetch(
      new Request("https://t/backup/" + op, {
        method: "POST",
        headers: { "CF-Connecting-IP": "ip" + address++ },
        body: JSON.stringify(body),
      }),
    );
    return { status: response.status, ...(await response.json()) };
  };
  return { rows, registry, call };
}

test("saves of different players run side by side", async () => {
  const { registry, call } = setup();
  const start = performance.now();
  const answers = await Promise.all(
    Array.from({ length: PLAYERS }, (_, n) =>
      call("save", { id: hex(n + 1), auth: hex(n + 1), blob: blob("A") }),
    ),
  );
  const took = performance.now() - start;
  assert(answers.every(({ status }) => status === 200));
  // One after another they would need at least two storage waits each.
  assert(took < (PLAYERS * STORAGE_MS * 2) / 4, `took ${took} ms`);
  const loaded = await call("load", { id: hex(7), auth: hex(7) });
  assert.equal(loaded.blob, blob("A"));
  await wait();
  assert.equal(registry.turns.size, 0);
});

test("two saves of one player keep their order, and a wrong password never gets in between", async () => {
  const { call } = setup();
  const id = hex(1),
    auth = hex(2);
  const [first, stranger, soon] = await Promise.all([
    call("save", { id, auth, blob: blob("A") }),
    call("save", { id, auth: hex(3), blob: blob("C") }),
    call("save", { id, auth, blob: blob("D") }),
  ]);
  assert.equal(first.status, 200);
  assert.equal(stranger.status, 409);
  assert.equal(soon.status, 429);
  assert.equal((await call("load", { id, auth })).blob, blob("A"));
});

test("the yearly sweep keeps a save that is written while it runs", async () => {
  const { rows, registry, call } = setup();
  const id = hex(1),
    auth = hex(2);
  await call("save", { id, auth, blob: blob("A") });
  const old = rows.get("enc:" + id);
  rows.set("enc:" + id, { ...old, updatedAt: 1 });
  registry.saved.clear();
  const [saved] = await Promise.all([
    call("save", { id, auth, blob: blob("D") }),
    registry.sweep(),
  ]);
  assert.equal(saved.status, 200);
  assert.equal((await call("load", { id, auth })).blob, blob("D"));
});
